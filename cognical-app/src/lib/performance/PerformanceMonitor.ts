/**
 * 性能监控工具
 * 用于监控应用性能指标和内存使用情况
 */

interface PerformanceMetrics {
  memoryUsage: {
    used: number;
    total: number;
    percentage: number;
  };
  renderTime: number;
  taskOperationTime: number;
  cacheHitRate: number;
  lastUpdated: number;
}

interface PerformanceConfig {
  enableLogging: boolean;
  sampleRate: number; // 采样率 (0-1)
  maxMetricsHistory: number;
}

class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: PerformanceMetrics[] = [];
  private config: PerformanceConfig = {
    enableLogging: process.env.NODE_ENV === 'development',
    sampleRate: 0.1, // 10% 采样率
    maxMetricsHistory: 100
  };

  private constructor() {}

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  /**
   * 测量函数执行时间
   */
  measureTime<T>(name: string, fn: () => T): T {
    if (!this.shouldSample()) return fn();

    const start = performance.now();
    const result = fn();
    const end = performance.now();
    const duration = end - start;

    if (this.config.enableLogging) {
      console.log(`⏱️ ${name}: ${duration.toFixed(2)}ms`);
    }

    this.recordMetric('operationTime', duration);
    return result;
  }

  /**
   * 测量异步函数执行时间
   */
  async measureAsyncTime<T>(name: string, fn: () => Promise<T>): Promise<T> {
    if (!this.shouldSample()) return fn();

    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    const duration = end - start;

    if (this.config.enableLogging) {
      console.log(`⏱️ ${name}: ${duration.toFixed(2)}ms`);
    }

    this.recordMetric('operationTime', duration);
    return result;
  }

  /**
   * 监控内存使用情况
   */
  monitorMemory(): void {
    if (!this.shouldSample()) return;

    // 在浏览器环境中使用 performance.memory
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      const memoryUsage = {
        used: memory.usedJSHeapSize,
        total: memory.totalJSHeapSize,
        percentage: (memory.usedJSHeapSize / memory.totalJSHeapSize) * 100
      };

      if (this.config.enableLogging && memoryUsage.percentage > 80) {
        console.warn(`🚨 内存使用率过高: ${memoryUsage.percentage.toFixed(2)}%`);
      }

      this.recordMetric('memory', memoryUsage);
    }
  }

  /**
   * 监控组件渲染性能
   */
  monitorRender(componentName: string, renderTime: number): void {
    if (!this.shouldSample()) return;

    if (this.config.enableLogging && renderTime > 16) { // 超过一帧时间
      console.warn(`🐌 ${componentName} 渲染时间过长: ${renderTime.toFixed(2)}ms`);
    }

    this.recordMetric('renderTime', renderTime);
  }

  /**
   * 记录缓存命中率
   */
  recordCacheHit(hit: boolean): void {
    if (!this.shouldSample()) return;
    this.recordMetric('cacheHit', hit ? 1 : 0);
  }

  /**
   * 获取性能报告
   */
  getPerformanceReport(): {
    averageRenderTime: number;
    averageOperationTime: number;
    memoryUsage: number;
    cacheHitRate: number;
    totalSamples: number;
  } {
    if (this.metrics.length === 0) {
      return {
        averageRenderTime: 0,
        averageOperationTime: 0,
        memoryUsage: 0,
        cacheHitRate: 0,
        totalSamples: 0
      };
    }

    const latest = this.metrics[this.metrics.length - 1];
    const renderTimes = this.metrics.map(m => m.renderTime).filter(t => t > 0);
    const operationTimes = this.metrics.map(m => m.taskOperationTime).filter(t => t > 0);

    return {
      averageRenderTime: renderTimes.length > 0 
        ? renderTimes.reduce((a, b) => a + b, 0) / renderTimes.length 
        : 0,
      averageOperationTime: operationTimes.length > 0
        ? operationTimes.reduce((a, b) => a + b, 0) / operationTimes.length
        : 0,
      memoryUsage: latest.memoryUsage.percentage,
      cacheHitRate: latest.cacheHitRate,
      totalSamples: this.metrics.length
    };
  }

  /**
   * 清理旧的性能数据
   */
  cleanup(): void {
    if (this.metrics.length > this.config.maxMetricsHistory) {
      this.metrics = this.metrics.slice(-this.config.maxMetricsHistory);
    }
  }

  /**
   * 配置性能监控
   */
  configure(config: Partial<PerformanceConfig>): void {
    this.config = { ...this.config, ...config };
  }

  private shouldSample(): boolean {
    return Math.random() < this.config.sampleRate;
  }

  private recordMetric(type: string, value: any): void {
    const now = Date.now();
    let currentMetric = this.metrics[this.metrics.length - 1];

    if (!currentMetric || now - currentMetric.lastUpdated > 1000) {
      // 创建新的度量记录
      currentMetric = {
        memoryUsage: { used: 0, total: 0, percentage: 0 },
        renderTime: 0,
        taskOperationTime: 0,
        cacheHitRate: 0,
        lastUpdated: now
      };
      this.metrics.push(currentMetric);
    }

    // 更新对应的度量值
    switch (type) {
      case 'memory':
        currentMetric.memoryUsage = value;
        break;
      case 'renderTime':
        currentMetric.renderTime = Math.max(currentMetric.renderTime, value);
        break;
      case 'operationTime':
        currentMetric.taskOperationTime = Math.max(currentMetric.taskOperationTime, value);
        break;
      case 'cacheHit':
        // 计算移动平均缓存命中率
        const alpha = 0.1; // 平滑因子
        currentMetric.cacheHitRate = currentMetric.cacheHitRate * (1 - alpha) + value * alpha;
        break;
    }

    currentMetric.lastUpdated = now;

    // 定期清理
    if (this.metrics.length % 10 === 0) {
      this.cleanup();
    }
  }
}

// 导出单例实例
export const performanceMonitor = PerformanceMonitor.getInstance();

// React Hook 用于性能监控
export function usePerformanceMonitor() {
  const monitor = PerformanceMonitor.getInstance();

  const measureRender = (componentName: string) => {
    const start = performance.now();
    return () => {
      const end = performance.now();
      monitor.monitorRender(componentName, end - start);
    };
  };

  const measureOperation = <T>(name: string, fn: () => T): T => {
    return monitor.measureTime(name, fn);
  };

  const measureAsyncOperation = <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    return monitor.measureAsyncTime(name, fn);
  };

  return {
    measureRender,
    measureOperation,
    measureAsyncOperation,
    getReport: () => monitor.getPerformanceReport(),
    monitorMemory: () => monitor.monitorMemory()
  };
}