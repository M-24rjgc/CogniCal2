/**
 * 统一错误处理Hook
 * 为React组件提供便捷的错误处理接口
 */

import { useCallback, useRef, useEffect } from "react";
import {
  UnifiedError,
  ErrorType,
  ErrorSeverity,
  ErrorHandlingResult,
} from "./ErrorTypes";
import { unifiedErrorHandler } from "./UnifiedErrorHandler";
import { logger } from "../logging/Logger";

/**
 * 错误处理选项
 */
export interface UseErrorHandlerOptions {
  /** 组件名称 */
  componentName?: string;
  /** 默认错误类型 */
  defaultErrorType?: ErrorType;
  /** 是否自动重试 */
  enableAutoRetry?: boolean;
  /** 最大重试次数 */
  maxRetries?: number;
  /** 是否显示用户通知 */
  showNotification?: boolean;
  /** 是否记录错误 */
  logErrors?: boolean;
  /** 自定义错误处理回调 */
  onError?: (error: UnifiedError, result: ErrorHandlingResult) => void;
  /** 自定义恢复回调 */
  onRecovery?: (error: UnifiedError) => void;
}

/**
 * 错误处理结果
 */
export interface ErrorHandlerResult {
  /** 处理错误 */
  handleError: (
    error: Error | string,
    context?: any
  ) => Promise<ErrorHandlingResult>;
  /** 处理异步错误 */
  handleAsyncError: <T>(promise: Promise<T>, context?: any) => Promise<T>;
  /** 安全执行函数 */
  safeExecute: <T>(
    fn: () => T | Promise<T>,
    context?: any
  ) => Promise<T | null>;
  /** 重试函数 */
  retry: <T>(
    fn: () => T | Promise<T>,
    maxAttempts?: number,
    context?: any
  ) => Promise<T>;
  /** 清除错误历史 */
  clearErrorHistory: () => void;
  /** 获取错误统计 */
  getErrorStats: () => {
    total: number;
    byType: Record<string, number>;
    recent: UnifiedError[];
  };
}

/**
 * 统一错误处理Hook
 */
export function useUnifiedErrorHandler(
  options: UseErrorHandlerOptions = {}
): ErrorHandlerResult {
  const {
    componentName = "UnknownComponent",
    defaultErrorType = ErrorType.UNKNOWN,
    enableAutoRetry = false,
    maxRetries = 3,
    showNotification = true,
    logErrors = true,
    onError,
    onRecovery,
  } = options;

  // 错误计数器
  const errorCountRef = useRef<Record<string, number>>({});
  const errorHistoryRef = useRef<UnifiedError[]>([]);

  /**
   * 处理错误
   */
  const handleError = useCallback(
    async (
      error: Error | string | unknown,
      context: any = {}
    ): Promise<ErrorHandlingResult> => {
      try {
        // 构建完整的上下文
        const fullContext = {
          component: componentName,
          ...context,
          timestamp: Date.now(),
          userAgent: navigator.userAgent,
          url: window.location.href,
        };

        // 使用统一错误处理器
        const result = await unifiedErrorHandler.handleError(
          error,
          fullContext
        );

        // 更新错误统计
        if (result.error) {
          const errorKey = result.error.type;
          errorCountRef.current[errorKey] =
            (errorCountRef.current[errorKey] || 0) + 1;
          errorHistoryRef.current.push(result.error);

          // 保持历史记录在合理范围内
          if (errorHistoryRef.current.length > 100) {
            errorHistoryRef.current = errorHistoryRef.current.slice(-50);
          }
        }

        // 调用自定义错误处理回调
        if (onError && result.error) {
          try {
            onError(result.error, result);
          } catch (callbackError) {
            logger.error("Error in onError callback", callbackError);
          }
        }

        // 调用恢复回调
        if (result.recovered && onRecovery && result.error) {
          try {
            onRecovery(result.error);
          } catch (callbackError) {
            logger.error("Error in onRecovery callback", callbackError);
          }
        }

        return result;
      } catch (handlingError) {
        logger.error(
          "Error in useUnifiedErrorHandler.handleError",
          handlingError
        );

        // 返回基本的错误结果
        return {
          handled: false,
          recovered: false,
          error: {
            id: `error_${Date.now()}`,
            type: defaultErrorType,
            severity: ErrorSeverity.HIGH,
            message: error instanceof Error ? error.message : String(error),
            userMessage: "发生了未知错误",
            originalError:
              error instanceof Error ? error : new Error(String(error)),
            timestamp: Date.now(),
            context: { component: componentName },
            canRetry: false,
            suggestions: ["重试操作", "刷新页面", "联系技术支持"],
          },
        };
      }
    },
    [componentName, defaultErrorType, onError, onRecovery]
  );

  /**
   * 处理异步错误
   */
  const handleAsyncError = useCallback(
    async <T>(promise: Promise<T>, context: any = {}): Promise<T> => {
      try {
        return await promise;
      } catch (error) {
        const result = await handleError(error, {
          ...context,
          async: true,
        });

        // 如果恢复成功且有恢复值，返回恢复值
        if (result.recovered && result.recoveryData) {
          return result.recoveryData as T;
        }

        // 否则重新抛出错误
        throw error;
      }
    },
    [handleError]
  );

  /**
   * 安全执行函数
   */
  const safeExecute = useCallback(
    async <T>(
      fn: () => T | Promise<T>,
      context: any = {}
    ): Promise<T | null> => {
      try {
        const result = await fn();
        return result;
      } catch (error) {
        await handleError(error, {
          ...context,
          safeExecution: true,
        });
        return null;
      }
    },
    [handleError]
  );

  /**
   * 重试函数
   */
  const retry = useCallback(
    async <T>(
      fn: () => T | Promise<T>,
      maxAttempts: number = maxRetries,
      context: any = {}
    ): Promise<T> => {
      let lastError: Error | null = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const result = await fn();

          // 如果之前有错误但现在成功了，记录恢复
          if (lastError && onRecovery) {
            const recoveryError: UnifiedError = {
              id: `retry_recovery_${Date.now()}`,
              type: defaultErrorType,
              severity: ErrorSeverity.LOW,
              message: `Recovered after ${attempt} attempts`,
              userMessage: "操作已恢复",
              originalError: lastError,
              timestamp: Date.now(),
              context: { ...context, attempt, maxAttempts },
              canRetry: false,
              suggestions: ["继续正常使用"],
            };
            onRecovery(recoveryError);
          }

          return result;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));

          // 记录重试错误
          await handleError(lastError, {
            ...context,
            retry: true,
            attempt,
            maxAttempts,
            isLastAttempt: attempt === maxAttempts,
          });

          // 如果不是最后一次尝试，等待一段时间再重试
          if (attempt < maxAttempts) {
            const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000); // 指数退避，最大10秒
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
        }
      }

      // 所有重试都失败了，抛出最后的错误
      throw lastError || new Error("Retry failed with unknown error");
    },
    [maxRetries, defaultErrorType, handleError, onRecovery]
  );

  /**
   * 清除错误历史
   */
  const clearErrorHistory = useCallback(() => {
    errorCountRef.current = {};
    errorHistoryRef.current = [];
  }, []);

  /**
   * 获取错误统计
   */
  const getErrorStats = useCallback(() => {
    const total = Object.values(errorCountRef.current).reduce(
      (sum, count) => sum + count,
      0
    );
    const byType = { ...errorCountRef.current };
    const recent = errorHistoryRef.current.slice(-10); // 最近10个错误

    return { total, byType, recent };
  }, []);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      // 清理定时器等资源
    };
  }, []);

  return {
    handleError,
    handleAsyncError,
    safeExecute,
    retry,
    clearErrorHistory,
    getErrorStats,
  };
}

/**
 * 网络错误处理Hook
 */
export function useNetworkErrorHandler(options: UseErrorHandlerOptions = {}) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.NETWORK,
    componentName: options.componentName || "NetworkComponent",
  });
}

/**
 * API错误处理Hook
 */
export function useAPIErrorHandler(options: UseErrorHandlerOptions = {}) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.API,
    componentName: options.componentName || "APIComponent",
  });
}

/**
 * 数据库错误处理Hook
 */
export function useDatabaseErrorHandler(options: UseErrorHandlerOptions = {}) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.DATABASE,
    componentName: options.componentName || "DatabaseComponent",
  });
}

/**
 * 验证错误处理Hook
 */
export function useValidationErrorHandler(
  options: UseErrorHandlerOptions = {}
) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.VALIDATION,
    componentName: options.componentName || "ValidationComponent",
  });
}

/**
 * 权限错误处理Hook
 */
export function usePermissionErrorHandler(
  options: UseErrorHandlerOptions = {}
) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.PERMISSION,
    componentName: options.componentName || "PermissionComponent",
  });
}

/**
 * 存储错误处理Hook
 */
export function useStorageErrorHandler(options: UseErrorHandlerOptions = {}) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.STORAGE,
    componentName: options.componentName || "StorageComponent",
  });
}

/**
 * AI服务错误处理Hook
 */
export function useAIServiceErrorHandler(options: UseErrorHandlerOptions = {}) {
  return useUnifiedErrorHandler({
    ...options,
    defaultErrorType: ErrorType.AI_SERVICE,
    componentName: options.componentName || "AIServiceComponent",
  });
}

/**
 * 高阶Hook：为现有Hook添加错误处理
 */
export function withErrorHandling<T extends (...args: any[]) => any>(
  hook: T,
  errorHandlerOptions: UseErrorHandlerOptions = {}
): T {
  return ((...args: Parameters<T>) => {
    const { handleError, safeExecute } =
      useUnifiedErrorHandler(errorHandlerOptions);

    try {
      const result = hook(...args);

      // 如果结果是Promise，包装错误处理
      if (result && typeof result.then === "function") {
        return result.catch((error: Error) => {
          handleError(error as Error, { hookName: hook.name, args });
          throw error;
        });
      }

      return result;
    } catch (error) {
      handleError(error as Error, { hookName: hook.name, args });
      throw error;
    }
  }) as T;
}

/**
 * 错误处理装饰器（用于类方法）
 */
export function errorHandler(
  errorType: ErrorType = ErrorType.UNKNOWN,
  options: Partial<UseErrorHandlerOptions> = {}
) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      try {
        const result = await originalMethod.apply(this, args);
        return result;
      } catch (error) {
        // 在类方法中使用统一错误处理器
        const result = await unifiedErrorHandler.handleError(error, {
          component: target.constructor.name,
          action: propertyKey as string,
          additionalContext: {
            class: target.constructor.name,
            method: propertyKey,
            args,
            ...options,
          },
        });

        if (result.recovered && result.recoveryData) {
          return result.recoveryData;
        }

        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * 全局错误处理Hook（用于应用级错误处理）
 */
export function useGlobalErrorHandler() {
  const { handleError } = useUnifiedErrorHandler({
    componentName: "GlobalErrorHandler",
    showNotification: true,
    logErrors: true,
  });

  useEffect(() => {
    // 全局未捕获错误处理
    const handleGlobalError = (event: ErrorEvent) => {
      handleError(event.error || new Error(event.message), {
        global: true,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };

    // 全局未处理Promise拒绝
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      handleError(event.reason, {
        global: true,
        unhandledPromise: true,
      });
    };

    // 注册全局错误监听器
    window.addEventListener("error", handleGlobalError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    // 清理函数
    return () => {
      window.removeEventListener("error", handleGlobalError);
      window.removeEventListener(
        "unhandledrejection",
        handleUnhandledRejection
      );
    };
  }, [handleError]);

  return { handleError };
}
