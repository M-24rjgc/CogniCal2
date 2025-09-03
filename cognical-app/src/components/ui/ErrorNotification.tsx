/**
 * 错误通知组件
 * @deprecated 已迁移到统一错误处理系统，请使用统一错误处理系统的通知组件
 * 提供友好的错误信息展示和用户指导
 */

import React, { useState, useEffect } from 'react';
import { AlertCircle, X, RefreshCw, Settings, ExternalLink } from 'lucide-react';
import { ErrorInfo, ErrorType, ErrorSeverity } from '../../lib/services/ErrorHandlerService';
// 导入新的统一错误处理系统类型
import { UnifiedError, ErrorSeverity as UnifiedErrorSeverity } from '../../lib/error/ErrorTypes';

export interface ErrorNotificationProps {
  errorInfo: ErrorInfo;
  onClose: () => void;
  onRetry?: () => void;
  onOpenSettings?: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number;
}

export const ErrorNotification: React.FC<ErrorNotificationProps> = ({
  errorInfo,
  onClose,
  onRetry,
  onOpenSettings,
  autoClose = false,
  autoCloseDelay = 5000
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [countdown, setCountdown] = useState(autoCloseDelay / 1000);

  useEffect(() => {
    if (autoClose && errorInfo.severity !== ErrorSeverity.CRITICAL) {
      const timer = setTimeout(() => {
        handleClose();
      }, autoCloseDelay);

      const countdownTimer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownTimer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        clearTimeout(timer);
        clearInterval(countdownTimer);
      };
    }
  }, [autoClose, autoCloseDelay, errorInfo.severity]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300); // 等待动画完成
  };

  const getSeverityColor = () => {
    switch (errorInfo.severity) {
      case ErrorSeverity.LOW:
        return 'border-blue-200 bg-blue-50 text-blue-800';
      case ErrorSeverity.MEDIUM:
        return 'border-yellow-200 bg-yellow-50 text-yellow-800';
      case ErrorSeverity.HIGH:
        return 'border-orange-200 bg-orange-50 text-orange-800';
      case ErrorSeverity.CRITICAL:
        return 'border-red-200 bg-red-50 text-red-800';
      default:
        return 'border-gray-200 bg-gray-50 text-gray-800';
    }
  };

  const getIconColor = () => {
    switch (errorInfo.severity) {
      case ErrorSeverity.LOW:
        return 'text-blue-500';
      case ErrorSeverity.MEDIUM:
        return 'text-yellow-500';
      case ErrorSeverity.HIGH:
        return 'text-orange-500';
      case ErrorSeverity.CRITICAL:
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  const getSeverityLabel = () => {
    switch (errorInfo.severity) {
      case ErrorSeverity.LOW:
        return '提示';
      case ErrorSeverity.MEDIUM:
        return '警告';
      case ErrorSeverity.HIGH:
        return '错误';
      case ErrorSeverity.CRITICAL:
        return '严重错误';
      default:
        return '通知';
    }
  };

  if (!isVisible) return null;

  return (
    <div className={`
      fixed top-4 right-4 z-50 max-w-md w-full
      transform transition-all duration-300 ease-in-out
      ${isVisible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
    `}>
      <div className={`
        border rounded-lg shadow-lg p-4
        ${getSeverityColor()}
      `}>
        {/* 头部 */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-2">
            <AlertCircle className={`w-5 h-5 ${getIconColor()}`} />
            <span className="font-medium text-sm">
              {getSeverityLabel()}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            {autoClose && countdown > 0 && (
              <span className="text-xs opacity-70">
                {countdown}s
              </span>
            )}
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 错误信息 */}
        <div className="mb-3">
          <p className="text-sm font-medium mb-1">
            {errorInfo.userMessage}
          </p>
          {errorInfo.type !== ErrorType.UNKNOWN && (
            <p className="text-xs opacity-70">
              错误类型: {errorInfo.type}
            </p>
          )}
        </div>

        {/* 建议列表 */}
        {errorInfo.suggestions.length > 0 && (
          <div className="mb-3">
            <p className="text-xs font-medium mb-2 opacity-80">
              建议解决方案:
            </p>
            <ul className="text-xs space-y-1 opacity-70">
              {errorInfo.suggestions.map((suggestion, index) => (
                <li key={index} className="flex items-start space-x-1">
                  <span className="text-xs">•</span>
                  <span>{suggestion}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex items-center justify-end space-x-2">
          {errorInfo.type === ErrorType.AUTH && onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="flex items-center space-x-1 px-3 py-1 text-xs bg-white bg-opacity-50 hover:bg-opacity-70 rounded transition-colors"
            >
              <Settings className="w-3 h-3" />
              <span>设置</span>
            </button>
          )}
          
          {errorInfo.type === ErrorType.API && errorInfo.message.includes('LM Studio') && (
            <button
              onClick={() => window.open('https://lmstudio.ai/', '_blank')}
              className="flex items-center space-x-1 px-3 py-1 text-xs bg-white bg-opacity-50 hover:bg-opacity-70 rounded transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>下载 LM Studio</span>
            </button>
          )}
          
          {errorInfo.canRetry && onRetry && (
            <button
              onClick={onRetry}
              className="flex items-center space-x-1 px-3 py-1 text-xs bg-white bg-opacity-50 hover:bg-opacity-70 rounded transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              <span>重试</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ErrorNotification;