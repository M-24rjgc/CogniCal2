/**
 * 优化的任务缓存系统
 * 简化缓存逻辑，提供更好的错误恢复机制
 */

import { Task } from "../../types/Task";
import { unifiedErrorHandler } from "../error/UnifiedErrorHandler";
import { ErrorType, ErrorSeverity } from "../error/ErrorTypes";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
  ttl?: number; // 自定义过期时间
}

interface CacheConfig {
  maxSize: number;
  defaultTTL: number;
  cleanupInterval: number;
  enableMetrics: boolean;
}

interface CacheMetrics {
  hits: number;
  misses: number;
  evictions: number;
  errors: number;
  totalRequests: number;
}

/**
 * 优化的缓存管理器
 * 使用简单的对象存储替代Map，避免序列化问题
 */
export class OptimizedTaskCache {
  private cache: Record<string, CacheEntry<any>> = {};
  private config: CacheConfig;
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    evictions: 0,
    errors: 0,
    totalRequests: 0,
  };
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = {
      maxSize: 100,
      defaultTTL: 5 * 60 * 1000, // 5分钟
      cleanupInterval: 60 * 1000, // 1分钟清理一次
      enableMetrics: true,
      ...config,
    };

    this.startCleanupTimer();
  }

  /**
   * 获取缓存项
   */
  get<T>(key: string): T | null {
    try {
      this.metrics.totalRequests++;

      const entry = this.cache[key];
      if (!entry) {
        this.metrics.misses++;
        return null;
      }

      const now = Date.now();
      const ttl = entry.ttl || this.config.defaultTTL;

      // 检查是否过期
      if (now - entry.timestamp > ttl) {
        delete this.cache[key];
        this.metrics.misses++;
        return null;
      }

      // 更新访问信息
      entry.accessCount++;
      entry.lastAccessed = now;

      this.metrics.hits++;
      return entry.data;
    } catch (error) {
      this.metrics.errors++;
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "get",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.LOW,
          key,
          operation: "cache_get",
        },
      });
      return null;
    }
  }

  /**
   * 设置缓存项
   */
  set<T>(key: string, data: T, ttl?: number): boolean {
    try {
      // 检查缓存大小限制
      if (
        Object.keys(this.cache).length >= this.config.maxSize &&
        !this.cache[key]
      ) {
        this.evictLeastRecentlyUsed();
      }

      const now = Date.now();
      this.cache[key] = {
        data: this.deepClone(data), // 创建深拷贝避免引用问题
        timestamp: now,
        accessCount: 1,
        lastAccessed: now,
        ttl,
      };

      return true;
    } catch (error) {
      this.metrics.errors++;
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "set",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.LOW,
          key,
          operation: "cache_set",
        },
      });
      return false;
    }
  }

  /**
   * 删除缓存项
   */
  delete(key: string): boolean {
    try {
      const existed = key in this.cache;
      delete this.cache[key];
      return existed;
    } catch (error) {
      this.metrics.errors++;
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "delete",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.LOW,
          key,
          operation: "cache_delete",
        },
      });
      return false;
    }
  }

  /**
   * 清空所有缓存
   */
  clear(): void {
    try {
      this.cache = {};
      this.resetMetrics();
    } catch (error) {
      this.metrics.errors++;
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "clear",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.MEDIUM,
          operation: "cache_clear",
        },
      });
    }
  }

  /**
   * 检查缓存项是否存在且未过期
   */
  has(key: string): boolean {
    const entry = this.cache[key];
    if (!entry) return false;

    const now = Date.now();
    const ttl = entry.ttl || this.config.defaultTTL;

    if (now - entry.timestamp > ttl) {
      delete this.cache[key];
      return false;
    }

    return true;
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return Object.keys(this.cache).length;
  }

  /**
   * 获取缓存键列表
   */
  keys(): string[] {
    return Object.keys(this.cache);
  }

  /**
   * 清理过期项
   */
  cleanup(): number {
    try {
      const now = Date.now();
      let cleanedCount = 0;

      for (const [key, entry] of Object.entries(this.cache)) {
        const ttl = entry.ttl || this.config.defaultTTL;
        if (now - entry.timestamp > ttl) {
          delete this.cache[key];
          cleanedCount++;
        }
      }

      return cleanedCount;
    } catch (error) {
      this.metrics.errors++;
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "cleanup",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.LOW,
          operation: "cache_cleanup",
        },
      });
      return 0;
    }
  }

  /**
   * 获取缓存统计信息
   */
  getMetrics(): CacheMetrics & { hitRate: number; size: number } {
    const hitRate =
      this.metrics.totalRequests > 0
        ? this.metrics.hits / this.metrics.totalRequests
        : 0;

    return {
      ...this.metrics,
      hitRate: Math.round(hitRate * 100) / 100,
      size: this.size(),
    };
  }

  /**
   * 重置统计信息
   */
  resetMetrics(): void {
    this.metrics = {
      hits: 0,
      misses: 0,
      evictions: 0,
      errors: 0,
      totalRequests: 0,
    };
  }

  /**
   * 销毁缓存实例
   */
  destroy(): void {
    this.stopCleanupTimer();
    this.clear();
  }

  /**
   * 驱逐最少使用的缓存项
   */
  private evictLeastRecentlyUsed(): void {
    try {
      let oldestKey = "";
      let oldestTime = Date.now();

      for (const [key, entry] of Object.entries(this.cache)) {
        if (entry.lastAccessed < oldestTime) {
          oldestTime = entry.lastAccessed;
          oldestKey = key;
        }
      }

      if (oldestKey) {
        delete this.cache[oldestKey];
        this.metrics.evictions++;
      }
    } catch (error) {
      // 使用统一错误处理系统
      unifiedErrorHandler.handleError(error as Error, {
        component: "OptimizedTaskCache",
        action: "evictLeastRecentlyUsed",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.LOW,
          operation: "cache_evict",
        },
      });
    }
  }

  /**
   * 深拷贝对象
   */
  private deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== "object") {
      return obj;
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime()) as unknown as T;
    }

    if (Array.isArray(obj)) {
      return obj.map((item) => this.deepClone(item)) as unknown as T;
    }

    const cloned = {} as T;
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = this.deepClone(obj[key]);
      }
    }

    return cloned;
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  /**
   * 停止清理定时器
   */
  private stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }
}

/**
 * 任务专用缓存管理器
 */
export class TaskCacheManager {
  private cache: OptimizedTaskCache;
  private static instance: TaskCacheManager;

  private constructor() {
    this.cache = new OptimizedTaskCache({
      maxSize: 200,
      defaultTTL: 5 * 60 * 1000, // 5分钟
      cleanupInterval: 2 * 60 * 1000, // 2分钟清理一次
      enableMetrics: true,
    });
  }

  static getInstance(): TaskCacheManager {
    if (!TaskCacheManager.instance) {
      TaskCacheManager.instance = new TaskCacheManager();
    }
    return TaskCacheManager.instance;
  }

  /**
   * 缓存任务列表
   */
  cacheTaskList(key: string, tasks: Task[], ttl?: number): void {
    this.cache.set(`tasks:list:${key}`, tasks, ttl);
  }

  /**
   * 获取缓存的任务列表
   */
  getCachedTaskList(key: string): Task[] | null {
    return this.cache.get(`tasks:list:${key}`);
  }

  /**
   * 缓存搜索结果
   */
  cacheSearchResults(query: string, tasks: Task[], ttl?: number): void {
    const key = `search:${query.toLowerCase()}`;
    this.cache.set(key, tasks, ttl);
  }

  /**
   * 获取缓存的搜索结果
   */
  getCachedSearchResults(query: string): Task[] | null {
    const key = `search:${query.toLowerCase()}`;
    return this.cache.get(key);
  }

  /**
   * 缓存单个任务
   */
  cacheTask(task: Task, ttl?: number): void {
    this.cache.set(`task:${task.id}`, task, ttl);
  }

  /**
   * 获取缓存的任务
   */
  getCachedTask(id: number): Task | null {
    return this.cache.get(`task:${id}`);
  }

  /**
   * 清除任务相关缓存
   */
  invalidateTaskCache(taskId?: number): void {
    if (taskId) {
      // 清除特定任务的缓存
      this.cache.delete(`task:${taskId}`);
    }

    // 清除所有任务列表和搜索缓存
    const keys = this.cache.keys();
    keys.forEach((key) => {
      if (key.startsWith("tasks:list:") || key.startsWith("search:")) {
        this.cache.delete(key);
      }
    });
  }

  /**
   * 获取缓存统计信息
   */
  getStats() {
    return this.cache.getMetrics();
  }

  /**
   * 清空所有缓存
   */
  clearAll(): void {
    this.cache.clear();
  }

  /**
   * 销毁缓存管理器
   */
  destroy(): void {
    this.cache.destroy();
  }
}

// 导出单例实例
export const taskCacheManager = TaskCacheManager.getInstance();
