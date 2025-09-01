/**
 * 统一错误处理服务
 * 提供错误分类、友好提示和降级策略
 */

import { retryService, RetryOptions } from './RetryService';

export enum ErrorType {
  NETWORK = 'NETWORK',
  API = 'API',
  AUTH = 'AUTH',
  PERMISSION = 'PERMISSION',
  VALIDATION = 'VALIDATION',
  STORAGE = 'STORAGE',
  UNKNOWN = 'UNKNOWN'
}

export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface ErrorInfo {
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  userMessage: string;
  suggestions: string[];
  canRetry: boolean;
  fallbackAvailable: boolean;
}

export interface FallbackStrategy {
  name: string;
  execute: () => Promise<any>;
  description: string;
}

export class ErrorHandlerService {
  private errorPatterns = new Map<RegExp, ErrorInfo>();
  private fallbackStrategies = new Map<string, FallbackStrategy[]>();

  constructor() {
    this.initializeErrorPatterns();
  }

  /**
   * 分析错误并返回错误信息
   */
  analyzeError(error: any): ErrorInfo {
    const errorMessage = this.extractErrorMessage(error);
    
    // 尝试匹配已知错误模式
    for (const [pattern, errorInfo] of this.errorPatterns) {
      if (pattern.test(errorMessage)) {
        return {
          ...errorInfo,
          message: errorMessage
        };
      }
    }

    // 默认错误信息
    return {
      type: ErrorType.UNKNOWN,
      severity: ErrorSeverity.MEDIUM,
      message: errorMessage,
      userMessage: '发生了未知错误，请稍后重试',
      suggestions: ['刷新页面重试', '检查网络连接', '联系技术支持'],
      canRetry: true,
      fallbackAvailable: false
    };
  }

  /**
   * 处理错误并执行相应策略
   */
  async handleError(
    error: any,
    context: string,
    options?: {
      enableRetry?: boolean;
      enableFallback?: boolean;
      retryOptions?: RetryOptions;
      onUserNotify?: (errorInfo: ErrorInfo) => void;
    }
  ): Promise<any> {
    const errorInfo = this.analyzeError(error);
    const config = {
      enableRetry: true,
      enableFallback: true,
      ...options
    };

    console.error(`[${context}] 错误处理:`, {
      error: errorInfo,
      originalError: error
    });

    // 通知用户（如果提供了回调）
    if (config.onUserNotify) {
      config.onUserNotify(errorInfo);
    }

    // 尝试降级策略
    if (config.enableFallback && errorInfo.fallbackAvailable) {
      const fallbacks = this.fallbackStrategies.get(context);
      if (fallbacks && fallbacks.length > 0) {
        for (const fallback of fallbacks) {
          try {
            console.log(`尝试降级策略: ${fallback.name}`);
            const result = await fallback.execute();
            console.log(`降级策略成功: ${fallback.name}`);
            return result;
          } catch (fallbackError) {
            console.warn(`降级策略失败: ${fallback.name}`, fallbackError);
          }
        }
      }
    }

    // 如果不能重试或降级，直接抛出错误
    if (!config.enableRetry || !errorInfo.canRetry) {
      throw new Error(errorInfo.userMessage);
    }

    // 抛出原始错误，让重试服务处理
    throw error;
  }

  /**
   * 注册降级策略
   */
  registerFallbackStrategy(context: string, strategy: FallbackStrategy): void {
    if (!this.fallbackStrategies.has(context)) {
      this.fallbackStrategies.set(context, []);
    }
    this.fallbackStrategies.get(context)!.push(strategy);
  }

  /**
   * 执行带错误处理的操作
   */
  async executeWithErrorHandling<T>(
    operation: () => Promise<T>,
    context: string,
    options?: {
      retryOptions?: RetryOptions;
      enableFallback?: boolean;
      onUserNotify?: (errorInfo: ErrorInfo) => void;
    }
  ): Promise<T> {
    try {
      return await retryService.executeWithRetry(
        async () => {
          try {
            return await operation();
          } catch (error) {
            return await this.handleError(error, context, {
              enableRetry: false, // 重试由RetryService处理
              ...options
            });
          }
        },
        options?.retryOptions
      );
    } catch (error) {
      // 最终错误处理
      return await this.handleError(error, context, {
        enableRetry: false,
        ...options
      });
    }
  }

  /**
   * 提取错误消息
   */
  private extractErrorMessage(error: any): string {
    if (typeof error === 'string') {
      return error;
    }
    
    if (error?.message) {
      return error.message;
    }
    
    if (error?.error?.message) {
      return error.error.message;
    }
    
    if (error?.response?.data?.message) {
      return error.response.data.message;
    }
    
    return JSON.stringify(error);
  }

  /**
   * 初始化错误模式
   */
  private initializeErrorPatterns(): void {
    // 网络错误
    this.errorPatterns.set(/fetch|network|connection|timeout|超时/i, {
      type: ErrorType.NETWORK,
      severity: ErrorSeverity.MEDIUM,
      message: '',
      userMessage: '网络连接失败，请检查网络设置后重试',
      suggestions: [
        '检查网络连接是否正常',
        '尝试刷新页面',
        '检查防火墙设置',
        '稍后重试'
      ],
      canRetry: true,
      fallbackAvailable: true
    });

    // LM Studio相关错误
    this.errorPatterns.set(/lm studio|localhost:1234/i, {
      type: ErrorType.API,
      severity: ErrorSeverity.HIGH,
      message: '',
      userMessage: 'LM Studio连接失败，请确保服务正在运行',
      suggestions: [
        '启动LM Studio应用',
        '加载并启动模型服务器',
        '检查端口1234是否被占用',
        '尝试使用OpenAI API作为替代'
      ],
      canRetry: true,
      fallbackAvailable: true
    });

    // API密钥错误
    this.errorPatterns.set(/api key|unauthorized|401/i, {
      type: ErrorType.AUTH,
      severity: ErrorSeverity.HIGH,
      message: '',
      userMessage: 'API密钥无效或已过期，请检查设置',
      suggestions: [
        '检查API密钥是否正确',
        '确认API密钥是否已过期',
        '重新生成API密钥',
        '检查API服务商账户状态'
      ],
      canRetry: false,
      fallbackAvailable: false
    });

    // 权限错误
    this.errorPatterns.set(/permission|forbidden|403/i, {
      type: ErrorType.PERMISSION,
      severity: ErrorSeverity.MEDIUM,
      message: '',
      userMessage: '权限不足，无法执行此操作',
      suggestions: [
        '检查应用权限设置',
        '重新启动应用',
        '联系管理员获取权限'
      ],
      canRetry: false,
      fallbackAvailable: true
    });

    // 存储错误
    this.errorPatterns.set(/storage|database|sqlite/i, {
      type: ErrorType.STORAGE,
      severity: ErrorSeverity.MEDIUM,
      message: '',
      userMessage: '数据存储失败，将使用临时存储',
      suggestions: [
        '检查存储空间是否充足',
        '重新启动应用',
        '清理应用缓存'
      ],
      canRetry: true,
      fallbackAvailable: true
    });

    // Tauri调用错误
    this.errorPatterns.set(/invoke|tauri|command not found/i, {
      type: ErrorType.API,
      severity: ErrorSeverity.MEDIUM,
      message: '',
      userMessage: '系统调用失败，将使用备用方案',
      suggestions: [
        '重新启动应用',
        '检查应用版本是否最新',
        '使用浏览器版本作为替代'
      ],
      canRetry: true,
      fallbackAvailable: true
    });

    // 验证错误
    this.errorPatterns.set(/validation|invalid|格式错误/i, {
      type: ErrorType.VALIDATION,
      severity: ErrorSeverity.LOW,
      message: '',
      userMessage: '输入数据格式不正确，请检查后重试',
      suggestions: [
        '检查输入格式是否正确',
        '参考示例格式',
        '清空输入重新填写'
      ],
      canRetry: false,
      fallbackAvailable: false
    });
  }

  /**
   * 实例方法：处理Tauri命令错误的包装器（支持fallback和transform）
   */
  async handleTauriCommand<T>(
    command: () => Promise<T>,
    options?: {
      fallback?: () => T | Promise<T>;
      showNotification?: boolean;
      logError?: boolean;
      retryCount?: number;
      retryDelay?: number;
      transform?: (result: any) => T;
    }
  ): Promise<T> {
    const { 
      fallback,
      showNotification = true, 
      logError = true, 
      retryCount = 0, 
      retryDelay = 1000,
      transform
    } = options || {};

    try {
      const result = await this.executeWithErrorHandling(
        command,
        'tauri_command',
        {
          enableFallback: false, // 我们自己处理fallback
          onUserNotify: showNotification ? undefined : () => {} // 禁用通知如果需要
        }
      );
      
      return transform ? transform(result) : result;
    } catch (error) {
      if (fallback) {
        try {
          const fallbackResult = await fallback();
          return transform ? transform(fallbackResult) : fallbackResult;
        } catch (fallbackError) {
          if (logError) {
            console.error('Fallback also failed:', fallbackError);
          }
          throw fallbackError;
        }
      }
      throw error;
    }
  }
}

// 导出单例实例
export const errorHandlerService = new ErrorHandlerService();
export default ErrorHandlerService;