/**
 * React Hook for unified error handling
 * 统一错误处理的React Hook
 */

import { useCallback, useEffect } from 'react';
import { errorHandler, ErrorType, ErrorSeverity, AppError } from '../lib/error/ErrorHandler';

export interface UseErrorHandlerOptions {
  defaultErrorType?: ErrorType;
  defaultSeverity?: ErrorSeverity;
  context?: Record<string, unknown>;
  onError?: (error: AppError) => void;
}

export interface UseErrorHandlerReturn {
  handleError: (error: Error | string, type?: ErrorType, severity?: ErrorSeverity, context?: Record<string, unknown>) => AppError;
  handleAsyncError: <T>(operation: () => Promise<T>, errorType?: ErrorType, context?: Record<string, unknown>) => Promise<T | null>;
  wrapAsync: <T extends unknown[], R>(fn: (...args: T) => Promise<R>, errorType?: ErrorType) => (...args: T) => Promise<R | null>;
  wrapSync: <T extends unknown[], R>(fn: (...args: T) => R, errorType?: ErrorType) => (...args: T) => R | null;
  clearErrors: () => void;
  getErrorHistory: () => AppError[];
}

/**
 * 错误处理Hook
 */
export function useErrorHandler(options: UseErrorHandlerOptions = {}): UseErrorHandlerReturn {
  const {
    defaultErrorType = ErrorType.SYSTEM,
    defaultSeverity = ErrorSeverity.MEDIUM,
    context: defaultContext,
    onError
  } = options;

  const handleError = useCallback((error: Error | string, type?: ErrorType, severity?: ErrorSeverity, context?: Record<string, unknown>): AppError => {
    const mergedContext = { ...defaultContext, ...context };
    const appError = errorHandler.handleError(
      error,
      type || defaultErrorType,
      severity || defaultSeverity,
      mergedContext
    );
    
    onError?.(appError);
    return appError;
  }, [defaultErrorType, defaultSeverity, defaultContext, onError]);

  const handleAsyncError = useCallback(async <T>(
    operation: () => Promise<T>,
    errorType?: ErrorType,
    context?: Record<string, unknown>
  ): Promise<T | null> => {
    const mergedContext = { ...defaultContext, ...context };
    return errorHandler.handleAsyncError(operation, errorType || defaultErrorType, mergedContext);
  }, [defaultErrorType, defaultContext]);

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
    errorHandler.clearErrorHistory();
  }, []);

  const getErrorHistory = useCallback(() => {
    return errorHandler.getErrorHistory();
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
 * 数据库操作错误处理Hook
 */
export function useDatabaseErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.DATABASE,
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
 * AI服务错误处理Hook
 */
export function useAIServiceErrorHandler() {
  return useErrorHandler({
    defaultErrorType: ErrorType.AI_SERVICE,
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
        ErrorType.SYSTEM,
        ErrorSeverity.HIGH,
        { source: 'unhandledRejection' }
      );
    };

    const handleError_ = (event: ErrorEvent) => {
      handleError(
        event.error || new Error(event.message),
        ErrorType.SYSTEM,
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