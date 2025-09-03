/**
 * 任务缓存服务
 * 统一管理任务相关的缓存，使用LRU算法和精确的过期机制
 */

import { Task } from '../types/Task';
import { createComponentLogger } from '../lib/logging';
import { performanceMonitor } from '../lib/performance/PerformanceMonitor';

/**
 * 缓存统计信息接口
 */
export interface CacheStats {
  totalItems: number;
  memoryUsage: number;
  hitRate: number;
  missRate: number;
  totalHits: number;
  totalMisses: number;
}

const logger = createComponentLogger('TaskCacheService');

interface CacheItem<T> {
  data: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
}

export class TaskCacheService {
  private static instance: TaskCacheService;
  
  // 缓存配置
  private readonly config = {
    maxItems: 100,
    defaultTTL: 5 * 60 * 1000, // 5分钟
    cleanupInterval: 2 * 60 * 1000, // 2分钟清理一次
    maxMemoryMB: 10, // 最大内存使用10MB
  };

  // 缓存存储
  private taskListCache = new Map<string, CacheItem<Task[]>>();
  private searchCache = new Map<string, CacheItem<Task[]>>();
  private filterCache = new Map<string, CacheItem<Task[]>>();
  private singleTaskCache = new Map<number, CacheItem<Task>>();

  // 统计信息
  private stats = {
    totalHits: 0,
    totalMisses: 0,
  };

  // 清理定时器
  private cleanupTimer: NodeJS.Timeout | null = null;

  private constructor() {
    this.startPeriodicCleanup();
  }

  public static getInstance(): TaskCacheService {
    if (!TaskCacheService.instance) {
      TaskCacheService.instance = new TaskCacheService();
    }
    return TaskCacheService.instance;
  }

  /**
   * 缓存任务列表
   */
  cacheTaskList(key: string, tasks: Task[], ttl?: number): void {
    try {
      const item: CacheItem<Task[]> = {
        data: tasks,
        timestamp: Date.now(),
        accessCount: 0,
        lastAccessed: Date.now(),
      };

      // 检查内存使用
      if (this.shouldEvictForMemory()) {
        this.evictLRUItems(this.taskListCache);
      }

      // 检查缓存大小限制
      if (this.taskListCache.size >= this.config.maxItems) {
        this.evictLRUItems(this.taskListCache, 1);
      }

      this.taskListCache.set(key, item);
      logger.debug(`缓存任务列表: ${key}, 任务数: ${tasks.length}`);
    } catch (error) {
      logger.error('缓存任务列表失败', error, { action: 'cacheTasks' });
    }
  }

  /**
   * 获取缓存的任务列表
   */
  getCachedTaskList(key: string): Task[] | null {
    try {
      const item = this.taskListCache.get(key);
      if (!item) {
        this.stats.totalMisses++;
        return null;
      }

      // 检查是否过期
      if (this.isExpired(item)) {
        this.taskListCache.delete(key);
        this.stats.totalMisses++;
        return null;
      }

      // 更新访问统计
      item.accessCount++;
      item.lastAccessed = Date.now();
      this.stats.totalHits++;

      logger.debug(`命中任务列表缓存: ${key}`);
      return item.data;
    } catch (error) {
      logger.error('获取缓存任务列表失败', error, { action: 'getCachedTasks' });
      this.stats.totalMisses++;
      return null;
    }
  }

  /**
   * 缓存搜索结果
   */
  cacheSearchResults(query: string, results: Task[], ttl?: number): void {
    try {
      const item: CacheItem<Task[]> = {
        data: results,
        timestamp: Date.now(),
        accessCount: 0,
        lastAccessed: Date.now(),
      };

      if (this.searchCache.size >= this.config.maxItems / 2) {
        this.evictLRUItems(this.searchCache, 1);
      }

      this.searchCache.set(query, item);
      logger.debug(`缓存搜索结果: ${query}, 结果数: ${results.length}`);
    } catch (error) {
      logger.error('缓存搜索结果失败', error, { action: 'cacheSearchResults' });
    }
  }

  /**
   * 获取缓存的搜索结果
   */
  getCachedSearchResults(query: string): Task[] | null {
    try {
      const item = this.searchCache.get(query);
      if (!item) {
        this.stats.totalMisses++;
        return null;
      }

      if (this.isExpired(item)) {
        this.searchCache.delete(query);
        this.stats.totalMisses++;
        return null;
      }

      item.accessCount++;
      item.lastAccessed = Date.now();
      this.stats.totalHits++;

      logger.debug(`命中搜索缓存: ${query}`);
      return item.data;
    } catch (error) {
      logger.error('获取缓存搜索结果失败', error, { action: 'getCachedSearchResults' });
      this.stats.totalMisses++;
      return null;
    }
  }

  /**
   * 缓存过滤结果
   */
  cacheFilterResults(filterKey: string, results: Task[], ttl?: number): void {
    try {
      const item: CacheItem<Task[]> = {
        data: results,
        timestamp: Date.now(),
        accessCount: 0,
        lastAccessed: Date.now(),
      };

      if (this.filterCache.size >= this.config.maxItems / 2) {
        this.evictLRUItems(this.filterCache, 1);
      }

      this.filterCache.set(filterKey, item);
      logger.debug(`缓存过滤结果: ${filterKey}, 结果数: ${results.length}`);
    } catch (error) {
      logger.error('缓存过滤结果失败', error, { action: 'cacheFilterResults' });
    }
  }

  /**
   * 获取缓存的过滤结果
   */
  getCachedFilterResults(filterKey: string): Task[] | null {
    try {
      const item = this.filterCache.get(filterKey);
      if (!item) {
        this.stats.totalMisses++;
        return null;
      }

      if (this.isExpired(item)) {
        this.filterCache.delete(filterKey);
        this.stats.totalMisses++;
        return null;
      }

      item.accessCount++;
      item.lastAccessed = Date.now();
      this.stats.totalHits++;

      logger.debug(`命中过滤缓存: ${filterKey}`);
      return item.data;
    } catch (error) {
      logger.error('获取缓存过滤结果失败', error, { action: 'getCachedFilterResults' });
      this.stats.totalMisses++;
      return null;
    }
  }

  /**
   * 缓存单个任务
   */
  cacheSingleTask(task: Task, ttl?: number): void {
    try {
      const item: CacheItem<Task> = {
        data: task,
        timestamp: Date.now(),
        accessCount: 0,
        lastAccessed: Date.now(),
      };

      if (this.singleTaskCache.size >= this.config.maxItems) {
        this.evictLRUItems(this.singleTaskCache, 1);
      }

      this.singleTaskCache.set(task.id, item);
      logger.debug(`缓存单个任务: ${task.id}`);
    } catch (error) {
      logger.error('缓存单个任务失败', error, { action: 'cacheTask' });
    }
  }

  /**
   * 获取缓存的单个任务
   */
  getCachedTask(taskId: number): Task | null {
    try {
      const item = this.singleTaskCache.get(taskId);
      if (!item) {
        this.stats.totalMisses++;
        return null;
      }

      if (this.isExpired(item)) {
        this.singleTaskCache.delete(taskId);
        this.stats.totalMisses++;
        return null;
      }

      item.accessCount++;
      item.lastAccessed = Date.now();
      this.stats.totalHits++;

      logger.debug(`命中单个任务缓存: ${taskId}`);
      return item.data;
    } catch (error) {
      logger.error('获取缓存单个任务失败', error, { action: 'getCachedTask' });
      this.stats.totalMisses++;
      return null;
    }
  }

  /**
   * 使缓存失效
   */
  invalidateCache(pattern?: string): void {
    try {
      if (!pattern) {
        // 清空所有缓存
        this.taskListCache.clear();
        this.searchCache.clear();
        this.filterCache.clear();
        this.singleTaskCache.clear();
        logger.info('清空所有缓存');
        return;
      }

      // 根据模式清理缓存
      const regex = new RegExp(pattern);
      
      // 清理任务列表缓存
      for (const [key] of this.taskListCache) {
        if (regex.test(key)) {
          this.taskListCache.delete(key);
        }
      }

      // 清理搜索缓存
      for (const [key] of this.searchCache) {
        if (regex.test(key)) {
          this.searchCache.delete(key);
        }
      }

      // 清理过滤缓存
      for (const [key] of this.filterCache) {
        if (regex.test(key)) {
          this.filterCache.delete(key);
        }
      }

      logger.info(`根据模式清理缓存: ${pattern}`);
    } catch (error) {
      logger.error('使缓存失效失败', error, { action: 'invalidateCache' });
    }
  }

  /**
   * 使特定任务的缓存失效
   */
  invalidateTaskCache(taskId: number): void {
    try {
      this.singleTaskCache.delete(taskId);
      
      // 清理可能包含该任务的列表缓存
      this.taskListCache.clear();
      this.searchCache.clear();
      this.filterCache.clear();
      
      logger.debug(`使任务缓存失效: ${taskId}`);
    } catch (error) {
      logger.error('使任务缓存失效失败', error, { action: 'invalidateTaskCache' });
    }
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.totalHits + this.stats.totalMisses;
    const hitRate = totalRequests > 0 ? this.stats.totalHits / totalRequests : 0;
    const missRate = totalRequests > 0 ? this.stats.totalMisses / totalRequests : 0;

    return {
      totalItems: this.taskListCache.size + this.searchCache.size + 
                 this.filterCache.size + this.singleTaskCache.size,
      memoryUsage: this.estimateMemoryUsage(),
      hitRate: Math.round(hitRate * 100) / 100,
      missRate: Math.round(missRate * 100) / 100,
      totalHits: this.stats.totalHits,
      totalMisses: this.stats.totalMisses,
    };
  }

  /**
   * 清空所有缓存（useTaskStore使用的方法）
   */
  clearCache(): void {
    this.invalidateCache();
  }

  /**
   * 获取缓存统计信息（useTaskStore使用的方法）
   */
  getCacheStats(): CacheStats {
    return this.getStats();
  }

  /**
   * 检查缓存项是否过期
   */
  private isExpired<T>(item: CacheItem<T>, ttl?: number): boolean {
    const maxAge = ttl || this.config.defaultTTL;
    return Date.now() - item.timestamp > maxAge;
  }

  /**
   * 使用LRU算法驱逐缓存项
   */
  private evictLRUItems<T>(cache: Map<any, CacheItem<T>>, count: number = 1): void {
    const entries = Array.from(cache.entries());
    
    // 按最后访问时间排序，最久未访问的在前
    entries.sort((a, b) => a[1].lastAccessed - b[1].lastAccessed);
    
    for (let i = 0; i < Math.min(count, entries.length); i++) {
      cache.delete(entries[i][0]);
    }
  }

  /**
   * 检查是否应该为内存使用进行驱逐
   */
  private shouldEvictForMemory(): boolean {
    const memoryUsageMB = this.estimateMemoryUsage();
    return memoryUsageMB > this.config.maxMemoryMB;
  }

  /**
   * 估算内存使用量（MB）
   */
  private estimateMemoryUsage(): number {
    let totalSize = 0;
    
    // 估算每个缓存的大小
    for (const [key, item] of this.taskListCache) {
      totalSize += JSON.stringify({ key, item }).length;
    }
    
    for (const [key, item] of this.searchCache) {
      totalSize += JSON.stringify({ key, item }).length;
    }
    
    for (const [key, item] of this.filterCache) {
      totalSize += JSON.stringify({ key, item }).length;
    }
    
    for (const [key, item] of this.singleTaskCache) {
      totalSize += JSON.stringify({ key, item }).length;
    }
    
    // 转换为MB
    return totalSize / (1024 * 1024);
  }

  /**
   * 开始定期清理
   */
  private startPeriodicCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.performCleanup();
    }, this.config.cleanupInterval);
  }

  /**
   * 执行清理操作
   */
  private performCleanup(): void {
    try {
      let cleanedCount = 0;
      const now = Date.now();

      // 清理过期的任务列表缓存
      for (const [key, item] of this.taskListCache) {
        if (this.isExpired(item)) {
          this.taskListCache.delete(key);
          cleanedCount++;
        }
      }

      // 清理过期的搜索缓存
      for (const [key, item] of this.searchCache) {
        if (this.isExpired(item)) {
          this.searchCache.delete(key);
          cleanedCount++;
        }
      }

      // 清理过期的过滤缓存
      for (const [key, item] of this.filterCache) {
        if (this.isExpired(item)) {
          this.filterCache.delete(key);
          cleanedCount++;
        }
      }

      // 清理过期的单个任务缓存
      for (const [key, item] of this.singleTaskCache) {
        if (this.isExpired(item)) {
          this.singleTaskCache.delete(key);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        logger.info(`定期清理完成，清理了 ${cleanedCount} 个过期缓存项`);
      }

      // 如果内存使用过高，进行额外的LRU清理
      if (this.shouldEvictForMemory()) {
        this.evictLRUItems(this.taskListCache, 5);
        this.evictLRUItems(this.searchCache, 3);
        this.evictLRUItems(this.filterCache, 3);
        this.evictLRUItems(this.singleTaskCache, 10);
        logger.info('执行内存压力下的LRU清理');
      }
    } catch (error) {
      logger.error('定期清理失败', error);
    }
  }

  /**
   * 停止定期清理
   */
  private stopPeriodicCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * 销毁缓存服务
   */
  destroy(): void {
    this.stopPeriodicCleanup();
    this.invalidateCache();
    logger.info('TaskCacheService 已销毁');
  }
}

// 导出单例实例
export const taskCacheService = TaskCacheService.getInstance();