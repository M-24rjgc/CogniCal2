import { createComponentLogger } from "../logging";

/**
 * 缓存项接口
 */
interface CacheItem<T> {
  data: T;
  timestamp: number;
  accessCount: number;
  lastAccessed: number;
}

/**
 * 缓存统计信息
 */
interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
  hitRate: number;
}

/**
 * LRU缓存管理器 - 提供高效的缓存管理功能
 */
export class CacheManager<T = any> {
  private cache = new Map<string, CacheItem<T>>();
  private accessOrder = new Map<string, number>(); // 用于LRU排序
  private logger = createComponentLogger('CacheManager');
  
  private readonly maxSize: number;
  private readonly ttl: number; // 生存时间（毫秒）
  private accessCounter = 0;
  
  // 统计信息
  private stats = {
    hits: 0,
    misses: 0,
    evictions: 0
  };

  constructor(maxSize: number = 1000, ttl: number = 300000) { // 默认5分钟TTL
    this.maxSize = maxSize;
    this.ttl = ttl;
    
    // 定期清理过期缓存
    setInterval(() => this.cleanupExpired(), ttl / 2);
  }

  /**
   * 获取缓存数据
   * @param key 缓存键
   * @returns 缓存的数据或null
   */
  get(key: string): T | null {
    const item = this.cache.get(key);
    
    if (!item) {
      this.stats.misses++;
      return null;
    }

    // 检查是否过期
    if (this.isExpired(item)) {
      this.cache.delete(key);
      this.accessOrder.delete(key);
      this.stats.misses++;
      return null;
    }

    // 更新访问信息
    item.accessCount++;
    item.lastAccessed = Date.now();
    this.accessOrder.set(key, ++this.accessCounter);
    
    this.stats.hits++;
    return item.data;
  }

  /**
   * 设置缓存数据
   * @param key 缓存键
   * @param data 要缓存的数据
   */
  set(key: string, data: T): void {
    // 检查是否需要清理空间
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }

    const now = Date.now();
    const item: CacheItem<T> = {
      data,
      timestamp: now,
      accessCount: 1,
      lastAccessed: now
    };

    this.cache.set(key, item);
    this.accessOrder.set(key, ++this.accessCounter);

    this.logger.debug(`缓存已设置`, { 
      action: 'set', 
      key: this.sanitizeKey(key), 
      size: this.cache.size 
    });
  }

  /**
   * 删除缓存项
   * @param key 缓存键
   */
  delete(key: string): boolean {
    const deleted = this.cache.delete(key);
    this.accessOrder.delete(key);
    
    if (deleted) {
      this.logger.debug(`缓存已删除`, { 
        action: 'delete', 
        key: this.sanitizeKey(key) 
      });
    }
    
    return deleted;
  }

  /**
   * 清除匹配模式的缓存项
   * @param pattern 匹配模式（支持通配符*）
   */
  deleteByPattern(pattern: string): number {
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    const keysToDelete: string[] = [];
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => {
      this.cache.delete(key);
      this.accessOrder.delete(key);
    });
    
    this.logger.debug(`按模式清除缓存`, { 
      action: 'deleteByPattern', 
      pattern, 
      deletedCount: keysToDelete.length 
    });
    
    return keysToDelete.length;
  }

  /**
   * 清除所有缓存
   */
  clear(): void {
    const size = this.cache.size;
    this.cache.clear();
    this.accessOrder.clear();
    this.accessCounter = 0;
    
    this.logger.info(`缓存已清空`, { 
      action: 'clear', 
      clearedCount: size 
    });
  }

  /**
   * 检查缓存项是否存在
   * @param key 缓存键
   */
  has(key: string): boolean {
    const item = this.cache.get(key);
    return item !== undefined && !this.isExpired(item);
  }

  /**
   * 获取缓存统计信息
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    return {
      ...this.stats,
      size: this.cache.size,
      hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0
    };
  }

  /**
   * 重置统计信息
   */
  resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0
    };
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 预热缓存
   * @param entries 要预加载的缓存项
   */
  warmup(entries: Array<{ key: string; data: T }>): void {
    entries.forEach(({ key, data }) => {
      this.set(key, data);
    });
    
    this.logger.info(`缓存预热完成`, { 
      action: 'warmup', 
      count: entries.length 
    });
  }

  /**
   * 检查缓存项是否过期
   * @param item 缓存项
   */
  private isExpired(item: CacheItem<T>): boolean {
    return Date.now() - item.timestamp > this.ttl;
  }

  /**
   * 清理过期的缓存项
   */
  private cleanupExpired(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];
    
    for (const [key, item] of this.cache.entries()) {
      if (now - item.timestamp > this.ttl) {
        expiredKeys.push(key);
      }
    }
    
    expiredKeys.forEach(key => {
      this.cache.delete(key);
      this.accessOrder.delete(key);
    });
    
    if (expiredKeys.length > 0) {
      this.logger.debug(`清理过期缓存`, { 
        action: 'cleanupExpired', 
        expiredCount: expiredKeys.length 
      });
    }
  }

  /**
   * 驱逐最少使用的缓存项
   */
  private evictLRU(): void {
    let lruKey: string | null = null;
    let lruOrder = Infinity;
    
    for (const [key, order] of this.accessOrder.entries()) {
      if (order < lruOrder) {
        lruOrder = order;
        lruKey = key;
      }
    }
    
    if (lruKey) {
      this.cache.delete(lruKey);
      this.accessOrder.delete(lruKey);
      this.stats.evictions++;
      
      this.logger.debug(`LRU驱逐缓存项`, { 
        action: 'evictLRU', 
        key: this.sanitizeKey(lruKey) 
      });
    }
  }

  /**
   * 清理缓存键用于日志输出
   * @param key 原始键
   */
  private sanitizeKey(key: string): string {
    return key.length > 50 ? key.substring(0, 47) + '...' : key;
  }

  /**
   * 获取缓存键列表（用于调试）
   */
  getKeys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * 获取热点数据（访问次数最多的缓存项）
   * @param limit 返回数量限制
   */
  getHotData(limit: number = 10): Array<{ key: string; accessCount: number }> {
    const items = Array.from(this.cache.entries())
      .map(([key, item]) => ({ key, accessCount: item.accessCount }))
      .sort((a, b) => b.accessCount - a.accessCount)
      .slice(0, limit);
    
    return items;
  }
}