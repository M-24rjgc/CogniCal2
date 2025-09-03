/**
 * 统一错误处理系统入口文件
 * 导出所有错误处理相关的组件、服务和工具
 */

// 错误类型定义
export * from "./ErrorTypes";

// 核心错误处理器
export { unifiedErrorHandler } from "./UnifiedErrorHandler";

// 错误恢复服务
export { errorRecoveryService } from "./ErrorRecoveryService";

// 错误通知服务
export { errorNotificationService } from "./ErrorNotificationService";

// 导入统一错误处理器用于内部使用
import { unifiedErrorHandler } from "./UnifiedErrorHandler";

// 错误边界样式
const ErrorBoundaryStyles = `
  .error-boundary {
    padding: 20px;
    margin: 20px;
    border: 2px solid #ff6b6b;
    border-radius: 8px;
    background-color: #ffe0e0;
    color: #d63031;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
  }
  
  .error-boundary h2 {
    margin: 0 0 10px 0;
    color: #d63031;
  }
  
  .error-boundary p {
    margin: 5px 0;
  }
  
  .error-boundary .error-details {
    margin-top: 15px;
    padding: 10px;
    background-color: #fff;
    border-radius: 4px;
    font-family: monospace;
    font-size: 14px;
    overflow-x: auto;
  }
`;

// 全局错误边界
export {
  GlobalErrorBoundary,
  withErrorBoundary,
  useErrorBoundary,
  ErrorBoundaryStyles,
} from "./GlobalErrorBoundary";

// 统一错误处理Hook
export {
  useUnifiedErrorHandler,
  useNetworkErrorHandler,
  useAPIErrorHandler,
  useDatabaseErrorHandler,
  useValidationErrorHandler,
  usePermissionErrorHandler,
  useStorageErrorHandler,
  useAIServiceErrorHandler,
  withErrorHandling,
  errorHandler,
  useGlobalErrorHandler,
} from "./useUnifiedErrorHandler";

export type {
  UseErrorHandlerOptions,
  ErrorHandlerResult,
} from "./useUnifiedErrorHandler";

// 便利函数和工具
export const ErrorHandlingUtils = {
  /**
   * 检查错误是否为网络错误
   */
  isNetworkError: (error: Error): boolean => {
    return (
      error.message.includes("fetch") ||
      error.message.includes("network") ||
      error.message.includes("timeout") ||
      error.name === "NetworkError"
    );
  },

  /**
   * 检查错误是否为权限错误
   */
  isPermissionError: (error: Error): boolean => {
    return (
      error.message.includes("permission") ||
      error.message.includes("unauthorized") ||
      error.message.includes("forbidden") ||
      error.name === "PermissionError"
    );
  },

  /**
   * 检查错误是否为验证错误
   */
  isValidationError: (error: Error): boolean => {
    return (
      error.message.includes("validation") ||
      error.message.includes("invalid") ||
      error.name === "ValidationError"
    );
  },

  /**
   * 检查错误是否为数据库错误
   */
  isDatabaseError: (error: Error): boolean => {
    return (
      error.message.includes("database") ||
      error.message.includes("sql") ||
      error.message.includes("sqlite") ||
      error.name === "DatabaseError"
    );
  },

  /**
   * 检查错误是否为存储错误
   */
  isStorageError: (error: Error): boolean => {
    return (
      error.message.includes("storage") ||
      error.message.includes("localStorage") ||
      error.message.includes("sessionStorage") ||
      error.name === "StorageError"
    );
  },

  /**
   * 检查错误是否可恢复
   */
  isRecoverableError: (error: Error): boolean => {
    // 网络错误通常可恢复
    if (ErrorHandlingUtils.isNetworkError(error)) return true;

    // 临时性错误可恢复
    if (
      error.message.includes("temporary") ||
      error.message.includes("timeout")
    )
      return true;

    // 权限错误通常不可恢复
    if (ErrorHandlingUtils.isPermissionError(error)) return false;

    // 验证错误通常不可恢复
    if (ErrorHandlingUtils.isValidationError(error)) return false;

    // 默认认为可恢复
    return true;
  },

  /**
   * 获取错误的用户友好消息
   */
  getUserFriendlyMessage: (error: Error): string => {
    if (ErrorHandlingUtils.isNetworkError(error)) {
      return "网络连接出现问题，请检查网络设置后重试";
    }

    if (ErrorHandlingUtils.isPermissionError(error)) {
      return "您没有执行此操作的权限，请联系管理员";
    }

    if (ErrorHandlingUtils.isValidationError(error)) {
      return "输入的数据格式不正确，请检查后重新输入";
    }

    if (ErrorHandlingUtils.isDatabaseError(error)) {
      return "数据处理出现问题，请稍后重试";
    }

    if (ErrorHandlingUtils.isStorageError(error)) {
      return "本地存储出现问题，请清理浏览器缓存后重试";
    }

    return "操作失败，请稍后重试";
  },

  /**
   * 格式化错误堆栈信息
   */
  formatErrorStack: (error: Error): string => {
    if (!error.stack) return "No stack trace available";

    return error.stack
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => line.trim())
      .join("\n");
  },

  /**
   * 创建错误报告
   */
  createErrorReport: (error: Error, context?: any) => {
    return {
      timestamp: new Date().toISOString(),
      error: {
        name: error.name,
        message: error.message,
        stack: ErrorHandlingUtils.formatErrorStack(error),
      },
      context: context || {},
      userAgent: navigator.userAgent,
      url: window.location.href,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
      },
      memory: (performance as any).memory
        ? {
            used: (performance as any).memory.usedJSHeapSize,
            total: (performance as any).memory.totalJSHeapSize,
            limit: (performance as any).memory.jsHeapSizeLimit,
          }
        : null,
    };
  },
};

/**
 * 错误处理系统初始化函数
 */
export const initializeErrorHandling = (config?: {
  enableGlobalHandlers?: boolean;
  enableNotifications?: boolean;
  enableRecovery?: boolean;
  enableReporting?: boolean;
  maxErrorHistory?: number;
}) => {
  // 如果提供了配置，更新错误处理器配置
  if (config) {
    unifiedErrorHandler.updateConfig({
      enableToast: config.enableNotifications ?? true,
      enableRetry: config.enableRecovery ?? true,
      reportToServer: config.enableReporting ?? false,
      maxErrorHistory: config.maxErrorHistory ?? 100,
    });
  }

  // 设置全局错误处理（如果启用）
  if (config?.enableGlobalHandlers !== false) {
    window.addEventListener("error", (event) => {
      unifiedErrorHandler.handleError(event.error || new Error(event.message), {
        component: "GlobalErrorHandler",
        action: "windowError",
        additionalContext: {
          global: true,
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
      });
    });

    window.addEventListener("unhandledrejection", (event) => {
      unifiedErrorHandler.handleError(event.reason, {
        component: "GlobalErrorHandler",
        action: "unhandledRejection",
        additionalContext: {
          global: true,
          unhandledPromise: true,
        },
      });
    });
  }

  // 注入错误边界样式
  if (typeof document !== "undefined") {
    const styleElement = document.createElement("style");
    styleElement.textContent = ErrorBoundaryStyles;
    document.head.appendChild(styleElement);
  }

  console.log("✅ 统一错误处理系统已初始化");
};

/**
 * 错误处理系统配置
 */
export const configureErrorHandling = (config: {
  enableGlobalHandling?: boolean;
  enableNotifications?: boolean;
  enableRecovery?: boolean;
  logLevel?: "debug" | "info" | "warn" | "error";
  reportingEndpoint?: string;
}) => {
  const {
    enableGlobalHandling = true,
    enableNotifications = true,
    enableRecovery = true,
    logLevel = "error",
    reportingEndpoint,
  } = config;

  // 配置统一错误处理器
  unifiedErrorHandler.updateConfig({
    enableToast: enableNotifications,
    enableRetry: enableRecovery,
    reportToServer: !!reportingEndpoint,
    serverEndpoint: reportingEndpoint,
  });

  // 如果启用全局处理，初始化全局错误监听
  if (enableGlobalHandling) {
    initializeErrorHandling();
  }

  console.log("⚙️ 错误处理系统配置已更新", config);
};
