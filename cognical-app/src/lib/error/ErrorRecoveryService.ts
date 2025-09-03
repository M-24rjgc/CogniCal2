/**
 * 错误恢复服务
 * 提供各种错误恢复策略的实现
 */

import {
  UnifiedError,
  ErrorType,
  ErrorSeverity,
  RecoveryStrategy,
} from "./ErrorTypes";
import { logger } from "../logging/Logger";
import { DatabaseService } from "../db/DatabaseService";

/**
 * 错误恢复服务类
 */
export class ErrorRecoveryService {
  private static instance: ErrorRecoveryService;
  private databaseService?: DatabaseService;
  private cacheService?: any;
  private networkService?: any;

  private constructor() {}

  public static getInstance(): ErrorRecoveryService {
    if (!ErrorRecoveryService.instance) {
      ErrorRecoveryService.instance = new ErrorRecoveryService();
    }
    return ErrorRecoveryService.instance;
  }

  /**
   * 设置依赖服务
   */
  public setServices(services: {
    databaseService?: DatabaseService;
    cacheService?: any;
    networkService?: any;
  }): void {
    this.databaseService = services.databaseService;
    this.cacheService = services.cacheService;
    this.networkService = services.networkService;
  }

  /**
   * 获取所有恢复策略
   */
  public getAllRecoveryStrategies(): RecoveryStrategy[] {
    return [
      this.createNetworkRetryStrategy(),
      this.createCacheFallbackStrategy(),
      this.createDatabaseReconnectStrategy(),
      this.createLocalStorageFallbackStrategy(),
      this.createOfflineModeStrategy(),
      this.createDataRefreshStrategy(),
      this.createUIResetStrategy(),
      this.createServiceRestartStrategy(),
    ];
  }

  /**
   * 网络重试策略
   */
  private createNetworkRetryStrategy(): RecoveryStrategy {
    return {
      name: "NetworkRetry",
      description: "网络请求重试策略",
      priority: 1,
      canApply: (error: UnifiedError) => {
        return (
          error.type === ErrorType.NETWORK &&
          error.canRetry &&
          (error.retryCount || 0) < (error.maxRetries || 3)
        );
      },
      execute: async (error: UnifiedError) => {
        const retryCount = (error.retryCount || 0) + 1;
        const delay = Math.min(1000 * Math.pow(2, retryCount - 1), 10000); // 指数退避，最大10秒

        logger.info(`Retrying network request (attempt ${retryCount})`, {
          errorId: error.id,
          delay,
        });

        // 等待指定时间
        await this.delay(delay);

        // 更新重试计数
        error.retryCount = retryCount;

        // 检查网络连接
        if (navigator.onLine) {
          return { success: true, message: "网络连接已恢复，可以重试" };
        } else {
          throw new Error("网络仍然不可用");
        }
      },
    };
  }

  /**
   * 缓存降级策略
   */
  private createCacheFallbackStrategy(): RecoveryStrategy {
    return {
      name: "CacheFallback",
      description: "缓存降级策略",
      priority: 2,
      canApply: (error: UnifiedError) => {
        return (
          (error.type === ErrorType.NETWORK || error.type === ErrorType.API) &&
          this.cacheService &&
          error.context?.cacheKey
        );
      },
      execute: async (error: UnifiedError) => {
        const cacheKey = error.context?.cacheKey;
        if (!cacheKey || !this.cacheService) {
          throw new Error("缓存服务不可用或缺少缓存键");
        }

        logger.info("Attempting cache fallback", {
          errorId: error.id,
          cacheKey,
        });

        const cachedData = await this.cacheService.get(cacheKey);
        if (cachedData) {
          return {
            success: true,
            data: cachedData,
            message: "使用缓存数据",
            isStale: true,
          };
        } else {
          throw new Error("缓存中没有可用数据");
        }
      },
    };
  }

  /**
   * 数据库重连策略
   */
  private createDatabaseReconnectStrategy(): RecoveryStrategy {
    return {
      name: "DatabaseReconnect",
      description: "数据库重连策略",
      priority: 1,
      canApply: (error: UnifiedError) => {
        return !!(
          error.type === ErrorType.DATABASE &&
          this.databaseService &&
          error.message.includes("connection")
        );
      },
      execute: async (error: UnifiedError) => {
        if (!this.databaseService) {
          throw new Error("数据库服务不可用");
        }

        logger.info("Attempting database reconnection", {
          errorId: error.id,
        });

        try {
          // 尝试重新连接数据库
          await this.databaseService.reconnect();

          // 验证连接
          const isHealthy = await this.databaseService.checkConnectionHealth();
          if (isHealthy) {
            return {
              success: true,
              message: "数据库连接已恢复",
            };
          } else {
            throw new Error("数据库连接验证失败");
          }
        } catch (reconnectError) {
          logger.error("Database reconnection failed", reconnectError);
          throw reconnectError;
        }
      },
    };
  }

  /**
   * LocalStorage降级策略
   */
  private createLocalStorageFallbackStrategy(): RecoveryStrategy {
    return {
      name: "LocalStorageFallback",
      description: "LocalStorage降级策略",
      priority: 3,
      canApply: (error: UnifiedError) => {
        return (
          (error.type === ErrorType.DATABASE ||
            error.type === ErrorType.STORAGE) &&
          error.context?.fallbackKey &&
          typeof Storage !== "undefined"
        );
      },
      execute: async (error: UnifiedError) => {
        const fallbackKey = error.context?.fallbackKey;
        if (!fallbackKey) {
          throw new Error("缺少降级存储键");
        }

        logger.info("Attempting localStorage fallback", {
          errorId: error.id,
          fallbackKey,
        });

        try {
          const fallbackData = localStorage.getItem(fallbackKey);
          if (fallbackData) {
            return {
              success: true,
              data: JSON.parse(fallbackData),
              message: "使用本地存储数据",
              isStale: true,
            };
          } else {
            throw new Error("本地存储中没有可用数据");
          }
        } catch (parseError) {
          throw new Error("本地存储数据解析失败");
        }
      },
    };
  }

  /**
   * 离线模式策略
   */
  private createOfflineModeStrategy(): RecoveryStrategy {
    return {
      name: "OfflineMode",
      description: "离线模式策略",
      priority: 4,
      canApply: (error: UnifiedError) => {
        return (
          (error.type === ErrorType.NETWORK || error.type === ErrorType.API) &&
          !navigator.onLine
        );
      },
      execute: async (error: UnifiedError) => {
        logger.info("Activating offline mode", {
          errorId: error.id,
        });

        // 设置离线模式标志
        localStorage.setItem("app_offline_mode", "true");

        // 尝试从本地存储获取基本数据
        const offlineData = this.getOfflineData();

        return {
          success: true,
          data: offlineData,
          message: "已切换到离线模式",
          isOffline: true,
        };
      },
    };
  }

  /**
   * 数据刷新策略
   */
  private createDataRefreshStrategy(): RecoveryStrategy {
    return {
      name: "DataRefresh",
      description: "数据刷新策略",
      priority: 5,
      canApply: (error: UnifiedError) => {
        return (
          error.type === ErrorType.VALIDATION ||
          (error.type === ErrorType.DATABASE &&
            error.message.includes("constraint"))
        );
      },
      execute: async (error: UnifiedError) => {
        logger.info("Attempting data refresh", {
          errorId: error.id,
        });

        // 清除相关缓存
        if (this.cacheService && error.context?.cachePattern) {
          await this.cacheService.deleteByPattern(error.context.cachePattern);
        }

        // 触发数据重新加载
        const refreshEvent = new CustomEvent("data-refresh", {
          detail: {
            errorId: error.id,
            component: error.component,
            action: error.action,
          },
        });
        window.dispatchEvent(refreshEvent);

        return {
          success: true,
          message: "数据已刷新，请重试操作",
        };
      },
    };
  }

  /**
   * UI重置策略
   */
  private createUIResetStrategy(): RecoveryStrategy {
    return {
      name: "UIReset",
      description: "UI重置策略",
      priority: 6,
      canApply: (error: UnifiedError) => {
        return !!(
          error.severity === ErrorSeverity.HIGH &&
          error.component &&
          error.type !== ErrorType.PERMISSION
        );
      },
      execute: async (error: UnifiedError) => {
        logger.info("Attempting UI reset", {
          errorId: error.id,
          component: error.component,
        });

        // 触发组件重置事件
        const resetEvent = new CustomEvent("component-reset", {
          detail: {
            errorId: error.id,
            component: error.component,
          },
        });
        window.dispatchEvent(resetEvent);

        // 清除组件相关的本地状态
        if (error.component) {
          const stateKey = `component_state_${error.component}`;
          localStorage.removeItem(stateKey);
        }

        return {
          success: true,
          message: "界面已重置，请重新操作",
        };
      },
    };
  }

  /**
   * 服务重启策略
   */
  private createServiceRestartStrategy(): RecoveryStrategy {
    return {
      name: "ServiceRestart",
      description: "服务重启策略",
      priority: 7,
      canApply: (error: UnifiedError) => {
        return (
          error.severity === ErrorSeverity.CRITICAL &&
          error.type === ErrorType.INTERNAL
        );
      },
      execute: async (error: UnifiedError) => {
        logger.info("Attempting service restart", {
          errorId: error.id,
        });

        // 清除所有缓存
        if (this.cacheService) {
          await this.cacheService.clear();
        }

        // 重新初始化关键服务
        if (this.databaseService) {
          await this.databaseService.initialize();
        }

        // 触发应用重启事件
        const restartEvent = new CustomEvent("app-restart", {
          detail: {
            errorId: error.id,
            reason: "critical_error_recovery",
          },
        });
        window.dispatchEvent(restartEvent);

        return {
          success: true,
          message: "服务已重启，应用正在恢复",
        };
      },
    };
  }

  /**
   * 获取离线数据
   */
  private getOfflineData(): any {
    try {
      const offlineKeys = [
        "tasks_cache",
        "settings_cache",
        "user_preferences",
        "app_state",
      ];

      const offlineData: Record<string, any> = {};

      offlineKeys.forEach((key) => {
        const data = localStorage.getItem(key);
        if (data) {
          try {
            offlineData[key] = JSON.parse(data);
          } catch {
            offlineData[key] = data;
          }
        }
      });

      return offlineData;
    } catch (error) {
      logger.warn("Failed to get offline data", { error: String(error) });
      return {};
    }
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * 检查网络连接状态
   */
  public async checkNetworkStatus(): Promise<boolean> {
    if (!navigator.onLine) {
      return false;
    }

    try {
      // 尝试发送一个小的网络请求来验证连接
      const response = await fetch("/favicon.ico", {
        method: "HEAD",
        cache: "no-cache",
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * 清理过期的恢复状态
   */
  public cleanupRecoveryState(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    // 清理过期的离线模式标志
    const offlineModeTime = localStorage.getItem("app_offline_mode_time");
    if (offlineModeTime && now - parseInt(offlineModeTime) > maxAge) {
      localStorage.removeItem("app_offline_mode");
      localStorage.removeItem("app_offline_mode_time");
    }

    // 清理过期的错误恢复记录
    const recoveryRecords = localStorage.getItem("error_recovery_records");
    if (recoveryRecords) {
      try {
        const records = JSON.parse(recoveryRecords);
        const validRecords = records.filter(
          (record: any) => now - record.timestamp < maxAge
        );
        localStorage.setItem(
          "error_recovery_records",
          JSON.stringify(validRecords)
        );
      } catch (error) {
        localStorage.removeItem("error_recovery_records");
      }
    }
  }
}

// 导出单例实例
export const errorRecoveryService = ErrorRecoveryService.getInstance();
