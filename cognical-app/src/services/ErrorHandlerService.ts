/**
 * 错误处理服务
 * 提供统一的错误处理和用户友好的错误消息
 */

// 后端结构化错误类型定义
export interface StructuredError {
  error_type: string;
  message: string;
  details?: {
    code?: string;
    field?: string;
    provider?: string;
    error_code?: string;
    retry_after?: number;
    [key: string]: any;
  };
  is_retryable: boolean;
  retry_delay_ms?: number;
}

// 前端错误类型枚举
export enum ErrorType {
  PERMISSION = 'Permission',
  STORAGE = 'Storage',
  TAURI_CALL = 'TauriCall',
  VALIDATION = 'Validation',
  NETWORK = 'Network',
  AI_SERVICE = 'AIService',
  DATABASE = 'Database',
  CONFIG = 'Config',
  FILE_SYSTEM = 'FileSystem',
  SERIALIZATION = 'Serialization',
  TIMEOUT = 'Timeout',
  INTERNAL = 'Internal',
  UNKNOWN = 'Unknown'
}

// 错误信息配置
const ERROR_MESSAGES: Record<string, { title: string; message: string; suggestions: string[] }> = {
  [ErrorType.PERMISSION]: {
    title: '权限错误',
    message: '应用缺少必要的权限来执行此操作',
    suggestions: [
      '检查应用权限设置',
      '重新启动应用',
      '联系系统管理员'
    ]
  },
  [ErrorType.STORAGE]: {
    title: '存储错误',
    message: '无法访问或写入存储',
    suggestions: [
      '检查磁盘空间',
      '确认存储权限',
      '重试操作'
    ]
  },
  [ErrorType.TAURI_CALL]: {
    title: 'Tauri调用错误',
    message: '与后端通信失败',
    suggestions: [
      '重新启动应用',
      '检查应用完整性',
      '联系技术支持'
    ]
  },
  [ErrorType.VALIDATION]: {
    title: '输入验证错误',
    message: '输入的数据格式不正确',
    suggestions: [
      '检查输入格式',
      '确认必填字段',
      '参考输入示例'
    ]
  },
  [ErrorType.NETWORK]: {
    title: '网络错误',
    message: '网络连接失败',
    suggestions: [
      '检查网络连接',
      '稍后重试',
      '检查防火墙设置'
    ]
  },
  [ErrorType.AI_SERVICE]: {
    title: 'AI服务错误',
    message: 'AI服务暂时不可用',
    suggestions: [
      '检查AI服务配置',
      '确认服务是否启动',
      '稍后重试'
    ]
  },
  [ErrorType.DATABASE]: {
    title: '数据库错误',
    message: '数据库操作失败',
    suggestions: [
      '检查数据库连接',
      '重新启动应用',
      '联系技术支持'
    ]
  },
  [ErrorType.CONFIG]: {
    title: '配置错误',
    message: '应用配置有误',
    suggestions: [
      '检查配置文件',
      '重置为默认配置',
      '重新安装应用'
    ]
  },
  [ErrorType.FILE_SYSTEM]: {
    title: '文件系统错误',
    message: '文件操作失败',
    suggestions: [
      '检查文件权限',
      '确认文件路径',
      '检查磁盘空间'
    ]
  },
  [ErrorType.SERIALIZATION]: {
    title: '数据序列化错误',
    message: '数据格式转换失败',
    suggestions: [
      '检查数据格式',
      '重新加载数据',
      '联系技术支持'
    ]
  },
  [ErrorType.TIMEOUT]: {
    title: '操作超时',
    message: '操作执行时间过长',
    suggestions: [
      '检查网络连接',
      '稍后重试',
      '减少操作复杂度'
    ]
  },
  [ErrorType.INTERNAL]: {
    title: '内部错误',
    message: '应用内部发生错误',
    suggestions: [
      '重新启动应用',
      '检查日志文件',
      '联系技术支持'
    ]
  },
  [ErrorType.UNKNOWN]: {
    title: '未知错误',
    message: '发生了未知错误',
    suggestions: [
      '重试操作',
      '重新启动应用',
      '联系技术支持'
    ]
  }
};

/**
 * 错误处理服务类
 */
export class ErrorHandlerService {
  /**
   * 解析后端返回的错误字符串
   */
  static parseBackendError(errorString: string): StructuredError | null {
    try {
      // 尝试解析JSON格式的结构化错误
      const parsed = JSON.parse(errorString);
      if (parsed.error_type && parsed.message) {
        return parsed as StructuredError;
      }
    } catch {
      // 如果不是JSON格式，返回null
    }
    return null;
  }

  /**
   * 获取用户友好的错误信息
   */
  static getUserFriendlyError(error: string | StructuredError): {
    title: string;
    message: string;
    suggestions: string[];
    isRetryable: boolean;
    retryDelay?: number;
  } {
    let structuredError: StructuredError | null = null;
    
    if (typeof error === 'string') {
      structuredError = this.parseBackendError(error);
    } else {
      structuredError = error;
    }

    if (structuredError) {
      const errorConfig = ERROR_MESSAGES[structuredError.error_type] || ERROR_MESSAGES[ErrorType.UNKNOWN];
      
      return {
        title: errorConfig.title,
        message: structuredError.message || errorConfig.message,
        suggestions: this.getContextualSuggestions(structuredError, errorConfig.suggestions),
        isRetryable: structuredError.is_retryable,
        retryDelay: structuredError.retry_delay_ms
      };
    }

    // 回退到通用错误处理
    const errorMessage = typeof error === 'string' ? error : '未知错误';
    const errorType = this.inferErrorType(errorMessage);
    const errorConfig = ERROR_MESSAGES[errorType];

    return {
      title: errorConfig.title,
      message: errorMessage,
      suggestions: errorConfig.suggestions,
      isRetryable: false
    };
  }

  /**
   * 根据错误详情获取上下文相关的建议
   */
  private static getContextualSuggestions(error: StructuredError, defaultSuggestions: string[]): string[] {
    const suggestions = [...defaultSuggestions];

    // 根据错误类型和详情添加特定建议
    if (error.error_type === ErrorType.AI_SERVICE && error.details?.provider) {
      suggestions.unshift(`检查 ${error.details.provider} 服务状态`);
    }

    if (error.error_type === ErrorType.VALIDATION && error.details?.field) {
      suggestions.unshift(`检查 ${error.details.field} 字段的输入`);
    }

    if (error.error_type === ErrorType.NETWORK && error.details?.error_code) {
      const code = error.details.error_code;
      if (code === '404') {
        suggestions.unshift('检查服务地址是否正确');
      } else if (code === '500') {
        suggestions.unshift('服务器内部错误，请稍后重试');
      } else if (code === '503') {
        suggestions.unshift('服务暂时不可用，请稍后重试');
      }
    }

    if (error.details?.retry_after) {
      suggestions.push(`请在 ${error.details.retry_after} 秒后重试`);
    }

    return suggestions;
  }

  /**
   * 根据错误消息推断错误类型
   */
  private static inferErrorType(errorMessage: string): ErrorType {
    const message = errorMessage.toLowerCase();

    if (message.includes('permission') || message.includes('权限')) {
      return ErrorType.PERMISSION;
    }
    if (message.includes('storage') || message.includes('存储') || message.includes('磁盘')) {
      return ErrorType.STORAGE;
    }
    if (message.includes('network') || message.includes('网络') || message.includes('连接')) {
      return ErrorType.NETWORK;
    }
    if (message.includes('validation') || message.includes('验证') || message.includes('格式')) {
      return ErrorType.VALIDATION;
    }
    if (message.includes('ai') || message.includes('lm studio') || message.includes('模型')) {
      return ErrorType.AI_SERVICE;
    }
    if (message.includes('database') || message.includes('数据库') || message.includes('sql')) {
      return ErrorType.DATABASE;
    }
    if (message.includes('timeout') || message.includes('超时')) {
      return ErrorType.TIMEOUT;
    }
    if (message.includes('file') || message.includes('文件')) {
      return ErrorType.FILE_SYSTEM;
    }
    if (message.includes('config') || message.includes('配置')) {
      return ErrorType.CONFIG;
    }

    return ErrorType.UNKNOWN;
  }

  /**
   * 显示错误通知
   */
  static showErrorNotification(error: string | StructuredError, options?: {
    duration?: number;
    showRetryButton?: boolean;
    onRetry?: () => void;
  }) {
    const friendlyError = this.getUserFriendlyError(error);
    
    // 这里可以集成具体的通知组件
    console.error('Error:', {
      title: friendlyError.title,
      message: friendlyError.message,
      suggestions: friendlyError.suggestions,
      isRetryable: friendlyError.isRetryable,
      retryDelay: friendlyError.retryDelay,
      options
    });

    // TODO: 集成实际的通知系统
    // 例如: toast.error(friendlyError.message, { ...options });
  }

  /**
   * 记录错误日志
   */
  static logError(error: string | StructuredError, context?: Record<string, any>) {
    const friendlyError = this.getUserFriendlyError(error);
    
    console.error('Application Error:', {
      timestamp: new Date().toISOString(),
      error: friendlyError,
      context,
      originalError: error
    });

    // TODO: 集成实际的日志系统
    // 例如: logger.error('Application Error', { error: friendlyError, context });
  }

  /**
   * 处理Tauri命令错误的包装器
   */
  static async handleTauriCommand<T>(
    command: () => Promise<T>,
    options?: {
      showNotification?: boolean;
      logError?: boolean;
      retryCount?: number;
      retryDelay?: number;
    }
  ): Promise<T> {
    const { 
      showNotification = true, 
      logError = true, 
      retryCount = 0, 
      retryDelay = 1000 
    } = options || {};

    let lastError: any;
    
    for (let attempt = 0; attempt <= retryCount; attempt++) {
      try {
        return await command();
      } catch (error) {
        lastError = error;
        
        const errorString = typeof error === 'string' ? error : String(error);
        const structuredError = this.parseBackendError(errorString);
        
        // 如果是结构化错误且不可重试，直接抛出
        if (structuredError && !structuredError.is_retryable) {
          break;
        }
        
        // 如果还有重试次数，等待后重试
        if (attempt < retryCount) {
          const delay = structuredError?.retry_delay_ms || retryDelay;
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
      }
    }

    // 所有重试都失败了，处理错误
    if (logError) {
      this.logError(lastError);
    }
    
    if (showNotification) {
      this.showErrorNotification(lastError);
    }
    
    throw lastError;
  }
}

export default ErrorHandlerService;