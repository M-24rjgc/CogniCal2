/**
 * 错误处理系统
 * 提供统一的错误处理、日志记录和用户反馈机制
 */

import { toast } from '../../components/ui/use-toast';

export enum ErrorType {
  NETWORK = 'NETWORK',
  DATABASE = 'DATABASE',
  VALIDATION = 'VALIDATION',
  PERMISSION = 'PERMISSION',
  SYSTEM = 'SYSTEM',
  USER_INPUT = 'USER_INPUT',
  AI_SERVICE = 'AI_SERVICE',
  NOTIFICATION = 'NOTIFICATION'
}

export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export interface AppError {
  id: string;
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  details?: any;
  timestamp: number;
  stack?: string;
  context?: Record<string, any>;
  userMessage?: string;
}

export interface ErrorHandlerConfig {
  enableLogging: boolean;
  enableToast: boolean;
  enableConsoleLog: boolean;
  maxErrorHistory: number;
  reportToServer: boolean;
  serverEndpoint?: string;
}

class ErrorHandler {
  private static instance: ErrorHandler;
  private errors: AppError[] = [];
  private config: ErrorHandlerConfig = {
    enableLogging: true,
    enableToast: true,
    enableConsoleLog: process.env.NODE_ENV === 'development',
    maxErrorHistory: 100,
    reportToServer: false
  };

  private constructor() {}

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * 处理错误
   */
  handleError(
    error: Error | string,
    type: ErrorType = ErrorType.SYSTEM,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    context?: Record<string, any>
  ): AppError {
    const appError = this.createAppError(error, type, severity, context);
    
    // 记录错误
    this.logError(appError);
    
    // 显示用户提示
    this.showUserFeedback(appError);
    
    // 上报错误（如果启用）
    if (this.config.reportToServer) {
      this.reportError(appError);
    }
    
    return appError;
  }

  /**
   * 处理异步错误
   */
  async handleAsyncError<T>(
    operation: () => Promise<T>,
    errorType: ErrorType = ErrorType.SYSTEM,
    context?: Record<string, any>
  ): Promise<T | null> {
    try {
      return await operation();
    } catch (error) {
      this.handleError(error as Error, errorType, ErrorSeverity.MEDIUM, context);
      return null;
    }
  }

  /**
   * 创建应用错误对象
   */
  private createAppError(
    error: Error | string,
    type: ErrorType,
    severity: ErrorSeverity,
    context?: Record<string, any>
  ): AppError {
    const id = this.generateErrorId();
    const timestamp = Date.now();
    
    let message: string;
    let stack: string | undefined;
    
    if (error instanceof Error) {
      message = error.message;
      stack = error.stack;
    } else {
      message = error;
    }
    
    const appError: AppError = {
      id,
      type,
      severity,
      message,
      timestamp,
      stack,
      context,
      userMessage: this.getUserMessage(type, message)
    };
    
    // 添加到错误历史
    this.errors.push(appError);
    
    // 清理旧错误
    if (this.errors.length > this.config.maxErrorHistory) {
      this.errors = this.errors.slice(-this.config.maxErrorHistory);
    }
    
    return appError;
  }

  /**
   * 记录错误日志
   */
  private logError(error: AppError): void {
    if (!this.config.enableLogging) return;
    
    const logMessage = `[${error.severity}] ${error.type}: ${error.message}`;
    
    if (this.config.enableConsoleLog) {
      switch (error.severity) {
        case ErrorSeverity.LOW:
          console.info('ℹ️', logMessage, error);
          break;
        case ErrorSeverity.MEDIUM:
          console.warn('⚠️', logMessage, error);
          break;
        case ErrorSeverity.HIGH:
        case ErrorSeverity.CRITICAL:
          console.error('❌', logMessage, error);
          break;
      }
    }
    
    // 可以在这里添加其他日志记录方式，如文件日志等
  }

  /**
   * 显示用户反馈
   */
  private showUserFeedback(error: AppError): void {
    if (!this.config.enableToast) return;
    
    // 在浏览器环境中，跳过某些预期的错误提示
    if (this.shouldSkipUserFeedback(error)) {
      return;
    }
    
    const userMessage = error.userMessage || error.message;
    
    switch (error.severity) {
      case ErrorSeverity.LOW:
        toast({
          title: '提示',
          description: userMessage,
          variant: 'default'
        });
        break;
      case ErrorSeverity.MEDIUM:
        toast({
          title: '警告',
          description: userMessage,
          variant: 'destructive'
        });
        break;
      case ErrorSeverity.HIGH:
      case ErrorSeverity.CRITICAL:
        toast({
          title: '错误',
          description: userMessage,
          variant: 'destructive'
        });
        break;
    }
  }

  /**
   * 判断是否应该跳过用户反馈
   */
  private shouldSkipUserFeedback(error: AppError): boolean {
    // 在浏览器环境中跳过某些预期的错误
    const isBrowser = typeof window !== 'undefined' && !window.__TAURI__;
    
    if (isBrowser) {
      // 跳过SQLite相关错误
      if (error.message.includes('SQLite不可用') || 
          error.message.includes('当前运行在浏览器环境中')) {
        return true;
      }
      
      // 跳过Tauri API相关错误
      if (error.message.includes('invoke') || 
          error.message.includes('__TAURI__')) {
        return true;
      }
      
      // 跳过测试相关的预期错误
      if (error.context?.testContext || 
          error.message.includes('测试') ||
          error.message.includes('集成测试错误')) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * 获取用户友好的错误消息
   */
  private getUserMessage(type: ErrorType, originalMessage: string): string {
    const messageMap: Record<ErrorType, string> = {
      [ErrorType.NETWORK]: '网络连接出现问题，请检查网络设置',
      [ErrorType.DATABASE]: '数据保存失败，请稍后重试',
      [ErrorType.VALIDATION]: '输入的数据格式不正确，请检查后重新输入',
      [ErrorType.PERMISSION]: '没有执行此操作的权限',
      [ErrorType.SYSTEM]: '系统出现异常，请稍后重试',
      [ErrorType.USER_INPUT]: '输入内容有误，请检查后重新输入',
      [ErrorType.AI_SERVICE]: 'AI服务暂时不可用，请稍后重试',
      [ErrorType.NOTIFICATION]: '通知发送失败'
    };
    
    return messageMap[type] || originalMessage;
  }

  /**
   * 上报错误到服务器
   */
  private async reportError(error: AppError): Promise<void> {
    if (!this.config.serverEndpoint) return;
    
    try {
      await fetch(this.config.serverEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          error,
          userAgent: navigator.userAgent,
          url: window.location.href,
          timestamp: Date.now()
        })
      });
    } catch (reportError) {
      console.error('错误上报失败:', reportError);
    }
  }

  /**
   * 生成错误ID
   */
  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取错误历史
   */
  getErrorHistory(): AppError[] {
    return [...this.errors];
  }

  /**
   * 获取错误统计
   */
  getErrorStats(): {
    total: number;
    byType: Record<ErrorType, number>;
    bySeverity: Record<ErrorSeverity, number>;
    recent: AppError[];
  } {
    const byType = {} as Record<ErrorType, number>;
    const bySeverity = {} as Record<ErrorSeverity, number>;
    
    // 初始化计数器
    Object.values(ErrorType).forEach(type => byType[type] = 0);
    Object.values(ErrorSeverity).forEach(severity => bySeverity[severity] = 0);
    
    // 统计错误
    this.errors.forEach(error => {
      byType[error.type]++;
      bySeverity[error.severity]++;
    });
    
    // 获取最近的错误
    const recent = this.errors
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 10);
    
    return {
      total: this.errors.length,
      byType,
      bySeverity,
      recent
    };
  }

  /**
   * 清理错误历史
   */
  clearErrorHistory(): void {
    this.errors = [];
  }

  /**
   * 配置错误处理器
   */
  configure(config: Partial<ErrorHandlerConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

// 导出单例实例
export const errorHandler = ErrorHandler.getInstance();

// 便捷函数
export const handleError = (
  error: Error | string,
  type?: ErrorType,
  severity?: ErrorSeverity,
  context?: Record<string, any>
) => errorHandler.handleError(error, type, severity, context);

export const handleAsyncError = <T>(
  operation: () => Promise<T>,
  errorType?: ErrorType,
  context?: Record<string, any>
) => errorHandler.handleAsyncError(operation, errorType, context);

// 全局错误处理
if (typeof window !== 'undefined') {
  // 捕获未处理的Promise拒绝
  window.addEventListener('unhandledrejection', (event) => {
    errorHandler.handleError(
      event.reason,
      ErrorType.SYSTEM,
      ErrorSeverity.HIGH,
      { type: 'unhandledrejection' }
    );
  });
  
  // 捕获全局错误
  window.addEventListener('error', (event) => {
    errorHandler.handleError(
      event.error || event.message,
      ErrorType.SYSTEM,
      ErrorSeverity.HIGH,
      { 
        type: 'global_error',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      }
    );
  });
}