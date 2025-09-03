/**
 * 全局错误处理上下文
 * @deprecated 已迁移到统一错误处理系统，请使用 GlobalErrorBoundary 和 useUnifiedErrorHandler 替代
 * 提供统一的错误通知管理
 */

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { ErrorInfo } from '../lib/services/ErrorHandlerService';
import { serviceLocator } from '../lib/services/ServiceLocator';
import ErrorNotification from '../components/ui/ErrorNotification';
// 导入新的统一错误处理系统
import { unifiedErrorHandler } from '../lib/error/UnifiedErrorHandler';
import { UnifiedError, ErrorSeverity } from '../lib/error/ErrorTypes';

interface ErrorContextType {
  showError: (error: any, context?: string) => void;
  clearErrors: () => void;
  errorCount: number;
}

interface ErrorNotificationState {
  id: string;
  errorInfo: ErrorInfo;
  context?: string;
  timestamp: number;
}

const ErrorContext = createContext<ErrorContextType | undefined>(undefined);

export const useError = () => {
  const context = useContext(ErrorContext);
  if (!context) {
    throw new Error('useError must be used within an ErrorProvider');
  }
  return context;
};

interface ErrorProviderProps {
  children: ReactNode;
  maxNotifications?: number;
}

export const ErrorProvider: React.FC<ErrorProviderProps> = ({ 
  children, 
  maxNotifications = 3 
}) => {
  const [notifications, setNotifications] = useState<ErrorNotificationState[]>([]);

  const showError = useCallback((error: any, context: string = 'unknown') => {
    const errorInfo = serviceLocator.getErrorHandler().analyzeError(error);
    const id = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newNotification: ErrorNotificationState = {
      id,
      errorInfo,
      context,
      timestamp: Date.now()
    };

    setNotifications(prev => {
      const updated = [newNotification, ...prev];
      // 限制通知数量
      return updated.slice(0, maxNotifications);
    });

    // 记录错误日志
    console.error(`[${context}] 错误通知:`, {
      errorInfo,
      originalError: error
    });
  }, [maxNotifications]);

  const clearErrors = useCallback(() => {
    setNotifications([]);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  }, []);

  const handleRetry = useCallback((notification: ErrorNotificationState) => {
    // 移除当前通知
    removeNotification(notification.id);
    
    // 这里可以添加重试逻辑
    console.log(`重试操作: ${notification.context}`);
  }, [removeNotification]);

  const handleOpenSettings = useCallback(() => {
    // 这里可以添加打开设置页面的逻辑
    console.log('打开设置页面');
  }, []);

  const contextValue: ErrorContextType = {
    showError,
    clearErrors,
    errorCount: notifications.length
  };

  return (
    <ErrorContext.Provider value={contextValue}>
      {children}
      
      {/* 错误通知渲染 */}
      <div className="fixed top-0 right-0 z-50 p-4 space-y-2 pointer-events-none">
        {notifications.map((notification, index) => (
          <div 
            key={notification.id} 
            className="pointer-events-auto"
            style={{
              transform: `translateY(${index * 10}px)`,
              zIndex: 1000 - index
            }}
          >
            <ErrorNotification
              errorInfo={notification.errorInfo}
              onClose={() => removeNotification(notification.id)}
              onRetry={() => handleRetry(notification)}
              onOpenSettings={handleOpenSettings}
              autoClose={notification.errorInfo.severity !== 'CRITICAL'}
              autoCloseDelay={5000}
            />
          </div>
        ))}
      </div>
    </ErrorContext.Provider>
  );
};

/**
 * Hook for handling errors with automatic notification
 */
export const useErrorHandler = () => {
  const { showError } = useError();

  const handleError = useCallback(async (
    operation: () => Promise<any>,
    context: string,
    options?: {
      showNotification?: boolean;
      retryOptions?: any;
    }
  ) => {
    const config = {
      showNotification: true,
      ...options
    };

    try {
      return await serviceLocator.getErrorHandler().executeWithErrorHandling(
        operation,
        context,
        {
          ...config.retryOptions,
          onUserNotify: config.showNotification ? showError : undefined
        }
      );
    } catch (error) {
      if (config.showNotification) {
        showError(error, context);
      }
      throw error;
    }
  }, [showError]);

  return {
    handleError,
    showError
  };
};

export default ErrorProvider;