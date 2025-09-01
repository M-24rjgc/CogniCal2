/**
 * 统一重试服务
 * 提供指数退避、Circuit Breaker等重试策略
 */

export interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
  retryCondition?: (error: any) => boolean;
  onRetry?: (attempt: number, error: any) => void;
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeout?: number;
  monitoringPeriod?: number;
}

export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

class CircuitBreaker {
  private state = CircuitState.CLOSED;
  private failureCount = 0;
  private lastFailureTime = 0;
  private successCount = 0;

  constructor(private options: CircuitBreakerOptions = {}) {
    this.options = {
      failureThreshold: 5,
      resetTimeout: 60000, // 1分钟
      monitoringPeriod: 10000, // 10秒
      ...options
    };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() - this.lastFailureTime < this.options.resetTimeout!) {
        throw new Error('Circuit breaker is OPEN - service temporarily unavailable');
      }
      this.state = CircuitState.HALF_OPEN;
      this.successCount = 0;
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= 3) {
        this.state = CircuitState.CLOSED;
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    
    if (this.failureCount >= this.options.failureThreshold!) {
      this.state = CircuitState.OPEN;
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = 0;
  }
}

export class RetryService {
  private circuitBreakers = new Map<string, CircuitBreaker>();

  /**
   * 执行带重试的操作
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const config = {
      maxAttempts: 3,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffFactor: 2,
      retryCondition: this.defaultRetryCondition,
      ...options
    };

    let lastError: any;
    
    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        // 检查是否应该重试
        if (attempt === config.maxAttempts || !config.retryCondition!(error)) {
          throw error;
        }

        // 计算延迟时间（指数退避）
        const delay = Math.min(
          config.baseDelay * Math.pow(config.backoffFactor, attempt - 1),
          config.maxDelay
        );

        // 添加随机抖动，避免雷群效应
        const jitteredDelay = delay + Math.random() * 1000;

        if (config.onRetry) {
          config.onRetry(attempt, error);
        }

        const errorMessage = error instanceof Error ? error.message : String(error);
        console.warn(`操作失败，${jitteredDelay}ms后进行第${attempt + 1}次重试:`, errorMessage);
        await this.sleep(jitteredDelay);
      }
    }

    throw lastError;
  }

  /**
   * 执行带Circuit Breaker的操作
   */
  async executeWithCircuitBreaker<T>(
    key: string,
    operation: () => Promise<T>,
    circuitOptions?: CircuitBreakerOptions
  ): Promise<T> {
    if (!this.circuitBreakers.has(key)) {
      this.circuitBreakers.set(key, new CircuitBreaker(circuitOptions));
    }

    const circuitBreaker = this.circuitBreakers.get(key)!;
    return await circuitBreaker.execute(operation);
  }

  /**
   * 执行带重试和Circuit Breaker的操作
   */
  async executeWithRetryAndCircuitBreaker<T>(
    key: string,
    operation: () => Promise<T>,
    retryOptions?: RetryOptions,
    circuitOptions?: CircuitBreakerOptions
  ): Promise<T> {
    return await this.executeWithCircuitBreaker(
      key,
      () => this.executeWithRetry(operation, retryOptions),
      circuitOptions
    );
  }

  /**
   * 获取Circuit Breaker状态
   */
  getCircuitBreakerState(key: string): CircuitState | null {
    const circuitBreaker = this.circuitBreakers.get(key);
    return circuitBreaker ? circuitBreaker.getState() : null;
  }

  /**
   * 重置Circuit Breaker
   */
  resetCircuitBreaker(key: string): void {
    const circuitBreaker = this.circuitBreakers.get(key);
    if (circuitBreaker) {
      circuitBreaker.reset();
    }
  }

  /**
   * 默认重试条件
   */
  private defaultRetryCondition(error: any): boolean {
    // 网络错误
    if (error.name === 'NetworkError' || error.message.includes('fetch')) {
      return true;
    }

    // 超时错误
    if (error.message.includes('timeout') || error.message.includes('超时')) {
      return true;
    }

    // 服务器错误（5xx）
    if (error.status >= 500 && error.status < 600) {
      return true;
    }

    // 特定的API错误
    if (error.message.includes('LM Studio') && !error.message.includes('API key')) {
      return true;
    }

    // Tauri调用错误（可能是临时的）
    if (error.message.includes('invoke') && !error.message.includes('not found')) {
      return true;
    }

    return false;
  }

  /**
   * 睡眠函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// 导出单例实例
export const retryService = new RetryService();
export default RetryService;
