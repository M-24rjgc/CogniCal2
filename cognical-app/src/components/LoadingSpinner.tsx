import React from 'react';
import { Brain, Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  text?: string;
  fullScreen?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
  size = 'md', 
  text = '加载中...', 
  fullScreen = false 
}) => {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12'
  };

  const textSizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg'
  };

  const containerClasses = fullScreen 
    ? 'fixed inset-0 bg-white bg-opacity-90 z-50 flex items-center justify-center'
    : 'flex items-center justify-center h-64';

  return (
    <div className={containerClasses}>
      <div className="flex flex-col items-center space-y-4">
        {/* 品牌化加载动画 */}
        <div className="relative">
          <div className={`${sizeClasses[size]} text-blue-600 animate-pulse`}>
            <Brain className="w-full h-full" />
          </div>
          <div className={`absolute inset-0 ${sizeClasses[size]} text-blue-300 animate-spin`}>
            <Loader2 className="w-full h-full" />
          </div>
        </div>
        
        {/* 加载文本 */}
        <div className={`text-gray-600 ${textSizeClasses[size]} font-medium animate-pulse`}>
          {text}
        </div>
        
        {/* 进度点动画 */}
        <div className="flex space-x-1">
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  );
};

// 简化版加载器
export const SimpleSpinner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 ${className}`} />
);

// 页面级加载器
export const PageLoader: React.FC<{ message?: string }> = ({ message = '正在加载页面...' }) => (
  <LoadingSpinner size="lg" text={message} fullScreen />
);

export default LoadingSpinner;