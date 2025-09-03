/**
 * 统一错误处理器
 * 整合所有错误处理逻辑的核心类
 */

import {
  UnifiedError,
  ErrorType,
  ErrorSeverity,
  ErrorStrategy,
  ErrorHandlerConfig,
  ErrorHandlingResult,
  RecoveryStrategy,
  ErrorStats,
  DEFAULT_ERROR_CONFIG,
  USER_FRIENDLY_MESSAGES,
} from "./ErrorTypes";
import { logger } from "../logging/Logger";
import { v4 as uuidv4 } from "uuid";

/**
 * 统一错误处理器 - 单例模式
 */
export class UnifiedErrorHandler {
  private static instance: UnifiedErrorHandler;
  private config: ErrorHandlerConfig;
  private errorHistory: UnifiedError[] = [];
  private recoveryStrategies: RecoveryStrategy[] = [];
  private errorStats: ErrorStats;
  private toastService: any; // 将在初始化时注入

  private constructor(config: Partial<ErrorHandlerConfig> = {}) {
    this.config = { ...DEFAULT_ERROR_CONFIG, ...config };
    this.errorStats = {
      total: 0,
      byType: {} as Record<ErrorType, number>,
      bySeverity: {} as Record<ErrorSeverity, number>,
      recent: [],
      mostFrequent: [],
    };

    // 初始化统计对象
    Object.values(ErrorType).forEach((type) => {
      this.errorStats.byType[type] = 0;
    });
    Object.values(ErrorSeverity).forEach((severity) => {
      this.errorStats.bySeverity[severity] = 0;
    });
  }

  /**
   * 获取单例实例
   */
  public static getInstance(
    config?: Partial<ErrorHandlerConfig>
  ): UnifiedErrorHandler {
    if (!UnifiedErrorHandler.instance) {
      UnifiedErrorHandler.instance = new UnifiedErrorHandler(config);
    }
    return UnifiedErrorHandler.instance;
  }

  /**
   * 设置Toast服务
   */
  public setToastService(toastService: any): void {
    this.toastService = toastService;
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<ErrorHandlerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 注册恢复策略
   */
  public registerRecoveryStrategy(strategy: RecoveryStrategy): void {
    this.recoveryStrategies.push(strategy);
    // 按优先级排序
    this.recoveryStrategies.sort((a, b) => a.priority - b.priority);
  }

  /**
   * 主要错误处理方法
   */
  public async handleError(
    error: Error | UnifiedError | any,
    context?: {
      component?: string;
      action?: string;
      additionalContext?: Record<string, any>;
    }
  ): Promise<ErrorHandlingResult> {
    try {
      // 标准化错误对象
      const unifiedError = this.normalizeError(error, context);

      // 记录错误
      this.recordError(unifiedError);

      // 记录日志
      if (this.config.enableLogging) {
        await this.logError(unifiedError);
      }

      // 尝试恢复
      const recoveryResult = await this.attemptRecovery(unifiedError);

      // 通知用户
      if (this.config.enableToast && !recoveryResult.recovered) {
        await this.notifyUser(unifiedError);
      }

      // 上报到服务器
      if (
        this.config.reportToServer &&
        unifiedError.severity !== ErrorSeverity.LOW
      ) {
        this.reportToServer(unifiedError).catch((err) => {
          console.warn("Failed to report error to server:", err);
        });
      }

      return {
        handled: true,
        recovered: recoveryResult.recovered,
        strategy: recoveryResult.strategy,
        result: recoveryResult.result,
        error: unifiedError,
      };
    } catch (handlingError) {
      console.error("Error in error handler:", handlingError);
      return {
        handled: false,
        recovered: false,
        error: this.createFallbackError(error, handlingError),
      };
    }
  }

  /**
   * 处理异步错误
   */
  public async handleAsyncError<T>(
    asyncOperation: () => Promise<T>,
    context?: {
      component?: string;
      action?: string;
      fallback?: () => Promise<T>;
      maxRetries?: number;
    }
  ): Promise<T> {
    const maxRetries = context?.maxRetries ?? this.config.maxRetries;
    let lastError: any;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await asyncOperation();
      } catch (error) {
        lastError = error;

        const unifiedError = this.normalizeError(error, {
          component: context?.component,
          action: context?.action,
          additionalContext: { attempt, maxRetries },
        });

        // 如果是最后一次尝试或错误不可重试，则处理错误
        if (attempt === maxRetries || !unifiedError.canRetry) {
          await this.handleError(unifiedError);

          // 尝试使用fallback
          if (context?.fallback) {
            try {
              return await context.fallback();
            } catch (fallbackError) {
              await this.handleError(fallbackError, {
                component: context.component,
                action: `${context.action}_fallback`,
              });
            }
          }

          throw unifiedError;
        }

        // 等待重试
        if (attempt < maxRetries) {
          await this.delay(this.config.retryDelayMs * Math.pow(2, attempt));
        }
      }
    }

    throw lastError;
  }

  /**
   * 安全执行操作，自动处理错误
   */
  public async safeExecute<T>(
    operation: () => Promise<T>,
    context?: {
      component?: string;
      action?: string;
      fallback?: () => Promise<T>;
      maxRetries?: number;
    }
  ): Promise<T> {
    try {
      return await this.handleAsyncError(operation, context);
    } catch (error) {
      // 如果有fallback，尝试使用
      if (context?.fallback) {
        try {
          return await context.fallback();
        } catch (fallbackError) {
          await this.handleError(fallbackError, {
            component: context.component,
            action: `${context.action}_fallback_final`,
          });
          throw fallbackError;
        }
      }
      throw error;
    }
  }

  /**
   * 标准化错误对象
   */
  private normalizeError(
    error: Error | UnifiedError | any,
    context?: {
      component?: string;
      action?: string;
      additionalContext?: Record<string, any>;
    }
  ): UnifiedError {
    // 如果已经是UnifiedError，直接返回
    if (this.isUnifiedError(error)) {
      return error;
    }

    // 分析错误类型
    const errorType = this.analyzeErrorType(error);
    const severity = this.determineSeverity(errorType, error);
    const userMessage = this.generateUserMessage(errorType, error);

    return {
      id: uuidv4(),
      type: errorType,
      severity,
      message: error?.message || String(error),
      userMessage,
      timestamp: Date.now(),
      stack: error?.stack,
      context: {
        ...context?.additionalContext,
        originalError: error,
      },
      component: context?.component,
      action: context?.action,
      canRetry: this.canRetry(errorType, error),
      retryCount: 0,
      maxRetries: this.config.maxRetries,
      suggestions: this.generateSuggestions(errorType, error),
    };
  }

  /**
   * 分析错误类型
   */
  private analyzeErrorType(error: any): ErrorType {
    const message = error?.message?.toLowerCase() || "";
    const name = error?.name?.toLowerCase() || "";

    // 网络错误
    if (
      message.includes("network") ||
      message.includes("fetch") ||
      message.includes("connection") ||
      name.includes("networkerror")
    ) {
      return ErrorType.NETWORK;
    }

    // API错误
    if (
      message.includes("api") ||
      message.includes("http") ||
      error?.status ||
      error?.response
    ) {
      return ErrorType.API;
    }

    // 数据库错误
    if (
      message.includes("database") ||
      message.includes("sql") ||
      message.includes("sqlite") ||
      name.includes("databaseerror")
    ) {
      return ErrorType.DATABASE;
    }

    // 验证错误
    if (
      message.includes("validation") ||
      message.includes("invalid") ||
      message.includes("required") ||
      name.includes("validationerror")
    ) {
      return ErrorType.VALIDATION;
    }

    // 权限错误
    if (
      message.includes("permission") ||
      message.includes("unauthorized") ||
      message.includes("forbidden") ||
      error?.status === 403
    ) {
      return ErrorType.PERMISSION;
    }

    // 存储错误
    if (
      message.includes("storage") ||
      message.includes("localstorage") ||
      message.includes("quota")
    ) {
      return ErrorType.STORAGE;
    }

    // Tauri错误
    if (message.includes("tauri") || name.includes("taurierror")) {
      return ErrorType.TAURI_CALL;
    }

    // 超时错误
    if (message.includes("timeout") || name.includes("timeouterror")) {
      return ErrorType.TIMEOUT;
    }

    return ErrorType.UNKNOWN;
  }

  /**
   * 确定错误严重程度
   */
  private determineSeverity(type: ErrorType, error: any): ErrorSeverity {
    // 根据错误类型确定基础严重程度
    const baseSeverity =
      {
        [ErrorType.NETWORK]: ErrorSeverity.MEDIUM,
        [ErrorType.API]: ErrorSeverity.MEDIUM,
        [ErrorType.AI_SERVICE]: ErrorSeverity.MEDIUM,
        [ErrorType.AUTH]: ErrorSeverity.HIGH,
        [ErrorType.PERMISSION]: ErrorSeverity.HIGH,
        [ErrorType.DATABASE]: ErrorSeverity.HIGH,
        [ErrorType.STORAGE]: ErrorSeverity.MEDIUM,
        [ErrorType.SERIALIZATION]: ErrorSeverity.LOW,
        [ErrorType.VALIDATION]: ErrorSeverity.LOW,
        [ErrorType.USER_INPUT]: ErrorSeverity.LOW,
        [ErrorType.SYSTEM]: ErrorSeverity.HIGH,
        [ErrorType.INTERNAL]: ErrorSeverity.HIGH,
        [ErrorType.CONFIG]: ErrorSeverity.MEDIUM,
        [ErrorType.FILE_SYSTEM]: ErrorSeverity.MEDIUM,
        [ErrorType.TAURI_CALL]: ErrorSeverity.HIGH,
        [ErrorType.NOTIFICATION]: ErrorSeverity.LOW,
        [ErrorType.TIMEOUT]: ErrorSeverity.MEDIUM,
        [ErrorType.UNKNOWN]: ErrorSeverity.MEDIUM,
      }[type] || ErrorSeverity.MEDIUM;

    // 根据具体错误调整严重程度
    if (error?.status === 500 || error?.message?.includes("critical")) {
      return ErrorSeverity.CRITICAL;
    }

    return baseSeverity;
  }

  /**
   * 生成用户友好消息
   */
  private generateUserMessage(type: ErrorType, error: any): string {
    const template =
      USER_FRIENDLY_MESSAGES[type] || USER_FRIENDLY_MESSAGES[ErrorType.UNKNOWN];
    return template.message;
  }

  /**
   * 生成解决建议
   */
  private generateSuggestions(type: ErrorType, error: any): string[] {
    const template =
      USER_FRIENDLY_MESSAGES[type] || USER_FRIENDLY_MESSAGES[ErrorType.UNKNOWN];
    return [...template.suggestions];
  }

  /**
   * 判断是否可以重试
   */
  private canRetry(type: ErrorType, error: any): boolean {
    // 网络和API错误通常可以重试
    if (type === ErrorType.NETWORK || type === ErrorType.API) {
      return true;
    }

    // 超时错误可以重试
    if (type === ErrorType.TIMEOUT) {
      return true;
    }

    // 权限和验证错误通常不能重试
    if (type === ErrorType.PERMISSION || type === ErrorType.VALIDATION) {
      return false;
    }

    return false;
  }

  /**
   * 记录错误
   */
  private recordError(error: UnifiedError): void {
    // 添加到历史记录
    this.errorHistory.unshift(error);

    // 限制历史记录数量
    if (this.errorHistory.length > this.config.maxErrorHistory) {
      this.errorHistory = this.errorHistory.slice(
        0,
        this.config.maxErrorHistory
      );
    }

    // 更新统计
    this.errorStats.total++;
    this.errorStats.byType[error.type]++;
    this.errorStats.bySeverity[error.severity]++;
    this.errorStats.recent = this.errorHistory.slice(0, 10);

    // 更新最频繁错误
    this.updateMostFrequentErrors();
  }

  /**
   * 记录日志
   */
  private async logError(error: UnifiedError): Promise<void> {
    const logData = {
      id: error.id,
      type: error.type,
      severity: error.severity,
      message: error.message,
      component: error.component,
      action: error.action,
      timestamp: error.timestamp,
      stack: error.stack,
      context: error.context,
    };

    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        logger.error("CRITICAL ERROR", undefined, logData);
        break;
      case ErrorSeverity.HIGH:
        logger.error("HIGH SEVERITY ERROR", undefined, logData);
        break;
      case ErrorSeverity.MEDIUM:
        logger.warn("MEDIUM SEVERITY ERROR", logData);
        break;
      case ErrorSeverity.LOW:
        logger.info("LOW SEVERITY ERROR", logData);
        break;
    }
  }

  /**
   * 尝试恢复
   */
  private async attemptRecovery(error: UnifiedError): Promise<{
    recovered: boolean;
    strategy?: string;
    result?: any;
  }> {
    for (const strategy of this.recoveryStrategies) {
      if (strategy.canApply(error)) {
        try {
          const result = await strategy.execute(error);
          return {
            recovered: true,
            strategy: strategy.name,
            result,
          };
        } catch (recoveryError) {
          logger.warn(`Recovery strategy '${strategy.name}' failed:`, {
            error: recoveryError,
          });
        }
      }
    }

    return { recovered: false };
  }

  /**
   * 通知用户
   */
  private async notifyUser(error: UnifiedError): Promise<void> {
    if (!this.toastService) {
      console.warn("Toast service not available for error notification");
      return;
    }

    const template =
      USER_FRIENDLY_MESSAGES[error.type] ||
      USER_FRIENDLY_MESSAGES[ErrorType.UNKNOWN];

    try {
      this.toastService.error({
        title: template.title,
        message: error.userMessage,
        duration: 5000,
        actions: error.suggestions.map((suggestion) => ({
          label: suggestion,
          action: () => console.log(`User selected suggestion: ${suggestion}`),
        })),
      });
    } catch (toastError) {
      console.error("Failed to show error toast:", toastError);
    }
  }

  /**
   * 上报到服务器
   */
  private async reportToServer(error: UnifiedError): Promise<void> {
    if (!this.config.serverEndpoint) {
      return;
    }

    try {
      await fetch(this.config.serverEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          error: {
            id: error.id,
            type: error.type,
            severity: error.severity,
            message: error.message,
            timestamp: error.timestamp,
            component: error.component,
            action: error.action,
            context: error.context,
          },
          userAgent: navigator.userAgent,
          url: window.location.href,
        }),
      });
    } catch (reportError) {
      console.warn("Failed to report error to server:", reportError);
    }
  }

  /**
   * 获取错误统计
   */
  public getErrorStats(): ErrorStats {
    return { ...this.errorStats };
  }

  /**
   * 获取错误历史
   */
  public getErrorHistory(): UnifiedError[] {
    return [...this.errorHistory];
  }

  /**
   * 清除错误历史
   */
  public clearErrorHistory(): void {
    this.errorHistory = [];
    this.errorStats = {
      total: 0,
      byType: {} as Record<ErrorType, number>,
      bySeverity: {} as Record<ErrorSeverity, number>,
      recent: [],
      mostFrequent: [],
    };

    Object.values(ErrorType).forEach((type) => {
      this.errorStats.byType[type] = 0;
    });
    Object.values(ErrorSeverity).forEach((severity) => {
      this.errorStats.bySeverity[severity] = 0;
    });
  }

  /**
   * 辅助方法
   */
  private isUnifiedError(error: any): error is UnifiedError {
    return (
      error && typeof error === "object" && "id" in error && "type" in error
    );
  }

  private createFallbackError(
    originalError: any,
    handlingError: any
  ): UnifiedError {
    return {
      id: uuidv4(),
      type: ErrorType.INTERNAL,
      severity: ErrorSeverity.CRITICAL,
      message: "Error handler failed",
      userMessage: "系统发生严重错误，请联系技术支持",
      timestamp: Date.now(),
      context: {
        originalError,
        handlingError,
      },
      canRetry: false,
      suggestions: ["刷新页面", "联系技术支持"],
    };
  }

  private updateMostFrequentErrors(): void {
    const errorCounts = new Map<ErrorType, number>();
    const lastOccurrence = new Map<ErrorType, number>();

    this.errorHistory.forEach((error) => {
      errorCounts.set(error.type, (errorCounts.get(error.type) || 0) + 1);
      const current = lastOccurrence.get(error.type) || 0;
      if (error.timestamp > current) {
        lastOccurrence.set(error.type, error.timestamp);
      }
    });

    this.errorStats.mostFrequent = Array.from(errorCounts.entries())
      .map(([type, count]) => ({
        type,
        count,
        lastOccurrence: lastOccurrence.get(type) || 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// 导出单例实例
export const unifiedErrorHandler = UnifiedErrorHandler.getInstance();
