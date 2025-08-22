/**
 * 任务缓存系统
 * 提供高效的任务数据缓存和内存管理
 */

import { Task } from '../../types/Task';
import { performanceMonitor } from '../performance/PerformanceMonitor';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
}

interface CacheConfig {
  maxSize: number;
  ttl: number; // 生存时间 (毫秒)
  cleanupInterval: number; // 清理间隔 (毫秒)
}

class TaskCache {
  private cache = new Map<string, CacheEntry<any>>();
  private config: CacheConfig = {
    maxSize: 1000,
    ttl: 5 * 60 * 1000, // 5分钟
    cleanupInterval: 60 * 1000 // 1分钟
  };
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(config?: Partial<CacheConfig>) {
    if (config) {
      this.config = { ...this.config, ...config };
    }
    this.startCleanup();
  }

  /**
   * 设置缓存项
   */
  set<T>(key: string, data: T): void {
    const now = Date.now();
    
    // 如果缓存已满，清理最少使用的项
    if (this.cache.size >= this.config.maxSize) {
      this.evictLRU();
    }

    this.cache.set(key, {
      data,
      timestamp: now,
      accessCount: 0,
      lastAccessed: now
    });

    performanceMonitor.recordCacheHit(false); // 设置操作记录为缓存未命中
  }

  /**
   * 获取缓存项
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      performanceMonitor.recordCacheHit(false);
      return null;
    }

    const now = Date.now();
    
    // 检查是否过期
    if (now - entry.timestamp > this.config.ttl) {
      this.cache.delete(key);
      performanceMonitor.recordCacheHit(false);
      return null;
    }

    // 更新访问信息
    entry.accessCount++;
    entry.lastAccessed = now;
    
    performanceMonitor.recordCacheHit(true);
    return entry.data as T;
  }

  /**
   * 检查缓存项是否存在且有效
   */
  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    const now = Date.now();
    if (now - entry.timestamp > this.config.ttl) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  /**
   * 删除缓存项
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): {
    size: number;
    maxSize: number;
    hitRate: number;
    memoryUsage: number;
  } {
    const size = this.cache.size;
    const memoryUsage = this.estimateMemoryUsage();
    
    return {
      size,
      maxSize: this.config.maxSize,
      hitRate: 0, // 这个值由 PerformanceMonitor 提供
      memoryUsage
    };
  }

  /**
   * 手动清理过期项
   */
  cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.config.ttl) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.cache.delete(key));
    
    if (keysToDelete.length > 0) {
      console.log(`🧹 清理了 ${keysToDelete.length} 个过期缓存项`);
    }
  }

  /**
   * 优化内存使用
   */
  optimizeMemory(): void {
    // 清理过期项
    this.cleanup();
    
    // 如果仍然超过限制，清理最少使用的项
    while (this.cache.size > this.config.maxSize * 0.8) {
      this.evictLRU();
    }
  }

  /**
   * 销毁缓存
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.clear();
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private evictLRU(): void {
    let lruKey: string | null = null;
    let lruTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < lruTime) {
        lruTime = entry.lastAccessed;
        lruKey = key;
      }
    }

    if (lruKey) {
      this.cache.delete(lruKey);
    }
  }

  private estimateMemoryUsage(): number {
    // 粗略估算内存使用量 (字节)
    let totalSize = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      totalSize += key.length * 2; // 字符串大小 (UTF-16)
      totalSize += JSON.stringify(entry.data).length * 2;
      totalSize += 32; // 元数据大小估算
    }
    
    return totalSize;
  }
}

// 任务专用缓存实例
export const taskCache = new TaskCache({
  maxSize: 500,
  ttl: 10 * 60 * 1000, // 10分钟
  cleanupInterval: 2 * 60 * 1000 // 2分钟
});

// 搜索结果缓存实例
export const searchCache = new TaskCache({
  maxSize: 100,
  ttl: 5 * 60 * 1000, // 5分钟
  cleanupInterval: 60 * 1000 // 1分钟
});

// 统计数据缓存实例
export const statsCache = new TaskCache({
  maxSize: 50,
  ttl: 30 * 1000, // 30秒
  cleanupInterval: 30 * 1000 // 30秒
});

/**
 * 缓存键生成器
 */
export class CacheKeyGenerator {
  static taskList(filters?: any): string {
    return `tasks:list:${JSON.stringify(filters || {})}`;
  }

  static taskDetail(id: number): string {
    return `tasks:detail:${id}`;
  }

  static taskSearch(query: string, filters?: any): string {
    return `tasks:search:${query}:${JSON.stringify(filters || {})}`;
  }

  static taskStats(dateRange?: any): string {
    return `tasks:stats:${JSON.stringify(dateRange || {})}`;
  }

  static userPreferences(): string {
    return 'user:preferences';
  }
}