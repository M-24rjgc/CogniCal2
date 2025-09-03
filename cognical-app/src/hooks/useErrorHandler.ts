/**
 * React Hook for unified error handling
 * @deprecated 已迁移到统一错误处理系统，请使用 useUnifiedErrorHandler 替代
 * 统一错误处理的React Hook（适配 lib/services/ErrorHandlerService）
 */

import { useCallback, useEffect } from 'react';
import { serviceLocator } from '../lib/services/ServiceLocator';
import { ErrorType, ErrorSeverity, ErrorInfo } from '../lib/services/ErrorHandlerService';
// 导入新的统一错误处理系统
import { useUnifiedErrorHandler } from '../lib/error/useUnifiedErrorHandler';
import { UnifiedError, ErrorSeverity as UnifiedErrorSeverity } from '../lib/error/ErrorTypes';

export interface UseErrorHandlerOptions {
  defaultErrorType?: ErrorType;
  defaultSeverity?: ErrorSeverity;
  context?: Record<string, unknown>;
  onError?: (error: ErrorInfo) => void;
}

export interface UseErrorHandlerReturn {
  handleError: (error: Error | string, type?: ErrorType, severity?: ErrorSeverity, context?: Record<string, unknown>) => ErrorInfo;
  handleAsyncError: <T>(operation: () => Promise<T>, errorType?: ErrorType, context?: Record<string, unknown>) => Promise<T | null>;
  wrapAsync: <T extends unknown[], R>(fn: (...args: T) => Promise<R>, errorType?: ErrorType) => (...args: T) => Promise<R | null>;
  wrapSync: <T extends unknown[], R>(fn: (...args: T) => R, errorType?: ErrorType) => (...args: T) => R | null;
  clearErrors: () => void;
  getErrorHistory: () => ErrorInfo[];
}

// 轻量本地错误历史（新服务未内置历史）
const errorHistory: ErrorInfo[] = [];

function buildContextKey(type: ErrorType, severity: ErrorSeverity, src?: string) {
  return `ui:${src ?? 'general'}:${type}:${severity}`;
}

/**
 * 错误处理Hook（基于新的 ErrorHandlerService 适配）
 */
export function useErrorHandler(options: UseErrorHandlerOptions = {}): UseErrorHandlerReturn {
  const {
    defaultErrorType = ErrorType.UNKNOWN, // 旧 SYSTEM -> 新 UNKNOWN
    defaultSeverity = ErrorSeverity.MEDIUM,
    context: defaultContext,
    onError
  } = options;

  const handleError = useCallback((error: Error | string, type?: ErrorType, severity?: ErrorSeverity, context?: Record<string, unknown>): ErrorInfo => {
    const mergedContext = { ...defaultContext, ...context };
    const effectiveType = type || defaultErrorType;
    const effectiveSeverity = severity || defaultSeverity;

    const eh = serviceLocator.getErrorHandler();
    const errorInfo = eh.analyzeError(error);

    // 记录到本地历史
    errorHistory.push({ ...errorInfo });
    if (errorHistory.length > 100) {
      errorHistory.splice(0, errorHistory.length - 100);
    }

    // 尝试交由统一服务进一步处理（不启用重试，避免向上传播异常中断UI）
    try {
      void eh.handleError(error, buildContextKey(effectiveType, effectiveSeverity, (mergedContext as any)?.source), {
        enableRetry: false,
      });
    } catch (_) {
      // 忽略抛出（UI侧只需要记录与提示）
    }

    onError?.(errorInfo);
    return errorInfo;
  }, [defaultErrorType, defaultSeverity, defaultContext, onError]);

  const handleAsyncError = useCallback(async <T>(
    operation: () => Promise<T>,
    errorType?: ErrorType,
    context?: Record<string, unknown>
  ): Promise<T | null> => {
    const mergedContext = { ...defaultContext, ...context };
    const effectiveType = errorType || defaultErrorType;

    const eh = serviceLocator.getErrorHandler();
    try {
      // 通过统一服务执行，失败时返回 null，而非向外抛出
      const result = await eh.executeWithErrorHandling(
        operation,
        buildContextKey(effectiveType, defaultSeverity, (mergedContext as any)?.source),
        { enableFallback: true }
      );
      return result as T;
    } catch (err) {
      const info = eh.analyzeError(err);
      errorHistory.push({ ...info });
      if (errorHistory.length > 100) {
        errorHistory.splice(0, errorHistory.length - 100);
      }
      onError?.(info);
      return null;
    }
  }, [defaultContext, defaultErrorType, defaultSeverity, onError]);

  const wrapAsync = useCallback(<T extends unknown[], R>(
    fn: (...args: T) => Promise<R>,
    errorType?: ErrorType
  ) => {
    return async (...args: T): Promise<R | null> => {
      return handleAsyncError(() => fn(...args), errorType, { function: fn.name });
    };
  }, [handleAsyncError]);

  const wrapSync = useCallback(<T extends unknown[], R>(
    fn: (...args: T) => R,
    errorType?: ErrorType
  ) => {
    return (...args: T): R | null => {
      try {
        return fn(...args);
      } catch (error) {
        handleError(error as Error, errorType, ErrorSeverity.MEDIUM, { function: fn.name });
        return null;
      }
    };
  }, [handleError]);

  const clearErrors = useCallback(() => {
    errorHistory.splice(0, errorHistory.length);
  }, []);

  const getErrorHistory = useCallback(() => {
    return [...errorHistory];
  }, []);

  return {
    handleError,
    handleAsyncError,
    wrapAsync,
    wrapSync,
    clearErrors,
    getErrorHistory
  };
}

/**
 * 网络请求错误处理Hook
 */
export function useNetworkErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.NETWORK,
    defaultSeverity: ErrorSeverity.MEDIUM,
    context: { source: 'network' }
  });
}

/**
 * 数据库/存储错误处理Hook（旧 DATABASE -> 新 STORAGE）
 */
export function useDatabaseErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.STORAGE,
    defaultSeverity: ErrorSeverity.HIGH,
    context: { source: 'database' }
  });
}

/**
 * 用户输入验证错误处理Hook
 */
export function useValidationErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.VALIDATION,
    defaultSeverity: ErrorSeverity.LOW,
    context: { source: 'validation' }
  });
}

/**
 * AI服务错误处理Hook（旧 AI_SERVICE -> 新 API）
 */
export function useAIServiceErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.API,
    defaultSeverity: ErrorSeverity.MEDIUM,
    context: { source: 'ai_service' }
  });
}

/**
 * 全局错误监听Hook
 */
export function useGlobalErrorListener() {
  const { handleError } = useErrorHandler();

  useEffect(() => {
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      handleError(
        event.reason instanceof Error ? event.reason : new Error(String(event.reason)),
        ErrorType.UNKNOWN, // 旧 SYSTEM -> 新 UNKNOWN
        ErrorSeverity.HIGH,
        { source: 'unhandledRejection' }
      );
    };

    const handleError_ = (event: ErrorEvent) => {
      handleError(
        event.error || new Error(event.message),
        ErrorType.UNKNOWN, // 旧 SYSTEM -> 新 UNKNOWN
        ErrorSeverity.HIGH,
        {
          source: 'globalError',
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        }
      );
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleError_);

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleError_);
    };
  }, [handleError]);
}