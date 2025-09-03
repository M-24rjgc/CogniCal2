/**
 * 全局错误边界组件
 * 捕获React应用级错误并与统一错误处理系统集成
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { UnifiedError, ErrorType, ErrorSeverity } from './ErrorTypes';
import { unifiedErrorHandler } from './UnifiedErrorHandler';
import { logger } from '../logging/Logger';

/**
 * 错误边界Props
 */
interface GlobalErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, errorInfo: ErrorInfo) => ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  enableRecovery?: boolean;
  showErrorDetails?: boolean;
  componentName?: string;
}

/**
 * 错误边界State
 */
interface GlobalErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
  retryCount: number;
  isRecovering: boolean;
}

/**
 * 全局错误边界组件
 */
export class GlobalErrorBoundary extends Component<GlobalErrorBoundaryProps, GlobalErrorBoundaryState> {
  private retryTimeoutId: number | null = null;
  private maxRetries = 3;
  private retryDelay = 1000;

  constructor(props: GlobalErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: 0,
      isRecovering: false
    };
  }

  /**
   * 捕获错误
   */
  static getDerivedStateFromError(error: Error): Partial<GlobalErrorBoundaryState> {
    return {
      hasError: true,
      error
    };
  }

  /**
   * 组件捕获错误后的处理
   */
  async componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    try {
      // 记录错误信息到state
      this.setState({
        errorInfo,
        isRecovering: false
      });

      // 调用外部错误处理回调
      if (this.props.onError) {
        this.props.onError(error, errorInfo);
      }

      // 使用统一错误处理器处理错误
      const result = await unifiedErrorHandler.handleError(error, {
        component: this.props.componentName || 'GlobalErrorBoundary',
        action: 'render',
        additionalContext: {
          componentStack: errorInfo.componentStack,
          errorBoundary: true,
          retryCount: this.state.retryCount
        }
      });

      this.setState({
        errorId: result.error?.id || null
      });

      // 如果错误处理器成功恢复，尝试重新渲染
      if (result.recovered && this.props.enableRecovery) {
        this.attemptRecovery();
      }

    } catch (handlingError) {
      logger.error('Error in GlobalErrorBoundary.componentDidCatch', handlingError);
    }
  }

  /**
   * 尝试恢复
   */
  private attemptRecovery = () => {
    if (this.state.retryCount >= this.maxRetries) {
      logger.warn('Max retry attempts reached in ErrorBoundary');
      return;
    }

    this.setState({ isRecovering: true });

    this.retryTimeoutId = window.setTimeout(() => {
      this.setState(prevState => ({
        hasError: false,
        error: null,
        errorInfo: null,
        errorId: null,
        retryCount: prevState.retryCount + 1,
        isRecovering: false
      }));
    }, this.retryDelay * Math.pow(2, this.state.retryCount)); // 指数退避
  };

  /**
   * 手动重试
   */
  private handleManualRetry = () => {
    if (this.state.isRecovering) return;
    
    logger.info('Manual retry triggered in ErrorBoundary');
    this.attemptRecovery();
  };

  /**
   * 重置错误状态
   */
  private handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: 0,
      isRecovering: false
    });
  };

  /**
   * 刷新页面
   */
  private handleRefresh = () => {
    window.location.reload();
  };

  /**
   * 报告问题
   */
  private handleReportIssue = () => {
    const { error, errorInfo, errorId } = this.state;
    
    const reportData = {
      errorId,
      error: {
        name: error?.name,
        message: error?.message,
        stack: error?.stack
      },
      errorInfo: {
        componentStack: errorInfo?.componentStack
      },
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: new Date().toISOString()
    };

    // 触发报告事件
    const reportEvent = new CustomEvent('error-report', {
      detail: reportData
    });
    window.dispatchEvent(reportEvent);

    // 复制到剪贴板
    if (navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(reportData, null, 2))
        .then(() => {
          alert('错误信息已复制到剪贴板');
        })
        .catch(() => {
          console.log('Error report data:', reportData);
        });
    }
  };

  /**
   * 组件卸载时清理
   */
  componentWillUnmount() {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }
  }

  /**
   * 渲染错误UI
   */
  private renderErrorUI(): ReactNode {
    const { error, errorInfo, retryCount, isRecovering } = this.state;
    const { showErrorDetails = process.env.NODE_ENV === 'development' } = this.props;

    // 如果提供了自定义fallback，使用它
    if (this.props.fallback && error && errorInfo) {
      return this.props.fallback(error, errorInfo);
    }

    return (
      <div className="error-boundary-container">
        <div className="error-boundary-content">
          {/* 错误图标 */}
          <div className="error-boundary-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
          </div>

          {/* 错误标题 */}
          <h2 className="error-boundary-title">
            {isRecovering ? '正在恢复...' : '应用遇到了问题'}
          </h2>

          {/* 错误描述 */}
          <p className="error-boundary-description">
            {isRecovering 
              ? '正在尝试恢复应用，请稍候...'
              : '很抱歉，应用遇到了意外错误。您可以尝试刷新页面或联系技术支持。'
            }
          </p>

          {/* 重试信息 */}
          {retryCount > 0 && (
            <p className="error-boundary-retry-info">
              已尝试恢复 {retryCount} 次
            </p>
          )}

          {/* 操作按钮 */}
          {!isRecovering && (
            <div className="error-boundary-actions">
              {this.props.enableRecovery && retryCount < this.maxRetries && (
                <button 
                  className="error-boundary-btn error-boundary-btn-primary"
                  onClick={this.handleManualRetry}
                >
                  重试
                </button>
              )}
              
              <button 
                className="error-boundary-btn error-boundary-btn-secondary"
                onClick={this.handleReset}
              >
                重置
              </button>
              
              <button 
                className="error-boundary-btn error-boundary-btn-secondary"
                onClick={this.handleRefresh}
              >
                刷新页面
              </button>
              
              <button 
                className="error-boundary-btn error-boundary-btn-outline"
                onClick={this.handleReportIssue}
              >
                报告问题
              </button>
            </div>
          )}

          {/* 错误详情（开发模式） */}
          {showErrorDetails && error && (
            <details className="error-boundary-details">
              <summary>错误详情</summary>
              <div className="error-boundary-error-info">
                <h4>错误信息:</h4>
                <pre>{error.toString()}</pre>
                
                {error.stack && (
                  <>
                    <h4>错误堆栈:</h4>
                    <pre>{error.stack}</pre>
                  </>
                )}
                
                {errorInfo?.componentStack && (
                  <>
                    <h4>组件堆栈:</h4>
                    <pre>{errorInfo.componentStack}</pre>
                  </>
                )}
              </div>
            </details>
          )}

          {/* 恢复进度指示器 */}
          {isRecovering && (
            <div className="error-boundary-loading">
              <div className="error-boundary-spinner"></div>
            </div>
          )}
        </div>
      </div>
    );
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return this.renderErrorUI();
    }

    return this.props.children;
  }
}

/**
 * 高阶组件：为组件添加错误边界
 */
export function withErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  errorBoundaryProps?: Omit<GlobalErrorBoundaryProps, 'children'>
) {
  const WithErrorBoundaryComponent = (props: P) => {
    return (
      <GlobalErrorBoundary 
        {...errorBoundaryProps}
        componentName={errorBoundaryProps?.componentName || WrappedComponent.displayName || WrappedComponent.name}
      >
        <WrappedComponent {...props} />
      </GlobalErrorBoundary>
    );
  };

  WithErrorBoundaryComponent.displayName = `withErrorBoundary(${WrappedComponent.displayName || WrappedComponent.name})`;
  
  return WithErrorBoundaryComponent;
}

/**
 * Hook：在函数组件中使用错误边界
 */
export function useErrorBoundary() {
  const [error, setError] = React.useState<Error | null>(null);

  const resetError = React.useCallback(() => {
    setError(null);
  }, []);

  const captureError = React.useCallback((error: Error) => {
    setError(error);
  }, []);

  React.useEffect(() => {
    if (error) {
      throw error;
    }
  }, [error]);

  return {
    captureError,
    resetError
  };
}

/**
 * 错误边界样式（可以移到单独的CSS文件中）
 */
export const ErrorBoundaryStyles = `
.error-boundary-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  padding: 2rem;
  background-color: #f8f9fa;
}

.error-boundary-content {
  text-align: center;
  max-width: 600px;
  padding: 2rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.error-boundary-icon {
  color: #dc3545;
  margin-bottom: 1rem;
}

.error-boundary-title {
  color: #343a40;
  margin-bottom: 1rem;
  font-size: 1.5rem;
  font-weight: 600;
}

.error-boundary-description {
  color: #6c757d;
  margin-bottom: 1.5rem;
  line-height: 1.5;
}

.error-boundary-retry-info {
  color: #ffc107;
  font-size: 0.9rem;
  margin-bottom: 1rem;
}

.error-boundary-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.error-boundary-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.error-boundary-btn-primary {
  background-color: #007bff;
  color: white;
}

.error-boundary-btn-primary:hover {
  background-color: #0056b3;
}

.error-boundary-btn-secondary {
  background-color: #6c757d;
  color: white;
}

.error-boundary-btn-secondary:hover {
  background-color: #545b62;
}

.error-boundary-btn-outline {
  background-color: transparent;
  color: #007bff;
  border: 1px solid #007bff;
}

.error-boundary-btn-outline:hover {
  background-color: #007bff;
  color: white;
}

.error-boundary-details {
  text-align: left;
  margin-top: 1rem;
  padding: 1rem;
  background-color: #f8f9fa;
  border-radius: 4px;
}

.error-boundary-details summary {
  cursor: pointer;
  font-weight: 600;
  margin-bottom: 0.5rem;
}

.error-boundary-error-info h4 {
  margin: 1rem 0 0.5rem 0;
  color: #495057;
}

.error-boundary-error-info pre {
  background-color: #e9ecef;
  padding: 0.5rem;
  border-radius: 4px;
  overflow-x: auto;
  font-size: 0.8rem;
  white-space: pre-wrap;
}

.error-boundary-loading {
  margin-top: 1rem;
}

.error-boundary-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid #f3f3f3;
  border-top: 3px solid #007bff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@media (max-width: 768px) {
  .error-boundary-container {
    padding: 1rem;
  }
  
  .error-boundary-content {
    padding: 1.5rem;
  }
  
  .error-boundary-actions {
    flex-direction: column;
  }
  
  .error-boundary-btn {
    width: 100%;
  }
}
`;