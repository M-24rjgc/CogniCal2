/**
 * 统一日志服务
 * 管理应用中所有的日志功能，提供统一的日志接口
 */

import { Logger, LogLevel, type LogContext } from './Logger';
import { createComponentLogger } from './index';

// 日志配置接口
export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableHistory: boolean;
  maxHistorySize: number;
  enablePerformanceLogging: boolean;
}

// 默认配置
const DEFAULT_CONFIG: LoggerConfig = {
  level: LogLevel.INFO,
  enableConsole: true,
  enableHistory: true,
  maxHistorySize: 1000,
  enablePerformanceLogging: true
};

/**
 * 日志服务类
 * 统一管理所有日志实例和配置
 */
export class LoggerService {
  private static instance: LoggerService;
  private logger: Logger;
  private config: LoggerConfig;
  private componentLoggers = new Map<string, ReturnType<typeof createComponentLogger>>();

  private constructor(config: Partial<LoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.logger = Logger.getInstance();
  }

  public static getInstance(config?: Partial<LoggerConfig>): LoggerService {
    if (!LoggerService.instance) {
      LoggerService.instance = new LoggerService(config);
    }
    return LoggerService.instance;
  }

  /**
   * 获取或创建组件日志器
   */
  public getComponentLogger(component: string): ReturnType<typeof createComponentLogger> {
    if (!this.componentLoggers.has(component)) {
      this.componentLoggers.set(component, createComponentLogger(component));
    }
    return this.componentLoggers.get(component)!;
  }

  /**
   * 获取全局日志器
   */
  public getGlobalLogger(): Logger {
    return this.logger;
  }

  /**
   * 更新日志配置
   */
  public updateConfig(newConfig: Partial<LoggerConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 获取当前配置
   */
  public getConfig(): LoggerConfig {
    return { ...this.config };
  }

  /**
   * 记录错误（统一错误日志接口）
   */
  public logError(
    message: string, 
    error?: Error | unknown, 
    context?: LogContext
  ): void {
    this.logger.error(message, error, context);
  }

  /**
   * 记录警告
   */
  public logWarning(message: string, context?: LogContext): void {
    this.logger.warn(message, context);
  }

  /**
   * 记录信息
   */
  public logInfo(message: string, context?: LogContext): void {
    this.logger.info(message, context);
  }

  /**
   * 记录调试信息
   */
  public logDebug(message: string, context?: LogContext): void {
    this.logger.debug(message, context);
  }

  /**
   * 记录性能信息
   */
  public logPerformance(
    name: string, 
    duration: number, 
    context?: LogContext
  ): void {
    if (this.config.enablePerformanceLogging) {
      this.logger.performance(name, duration, context);
    }
  }

  /**
   * 记录用户操作
   */
  public logUserAction(action: string, context?: LogContext): void {
    this.logger.userAction(action, context);
  }

  /**
   * 记录系统事件
   */
  public logSystemEvent(event: string, context?: LogContext): void {
    this.logger.systemEvent(event, context);
  }

  /**
   * 记录数据库操作
   */
  public logDatabase(operation: string, context?: LogContext): void {
    this.logger.database(operation, context);
  }

  /**
   * 记录API调用
   */
  public logApi(
    method: string, 
    url: string, 
    statusCode?: number, 
    context?: LogContext
  ): void {
    this.logger.api(method, url, statusCode, context);
  }

  /**
   * 获取日志历史
   */
  public getLogHistory() {
    return this.logger.getHistory();
  }

  /**
   * 清空日志历史
   */
  public clearLogHistory(): void {
    this.logger.clearHistory();
  }

  /**
   * 导出日志
   */
  public exportLogs(): string {
    return this.logger.exportLogs();
  }

  /**
   * 检查日志级别是否启用
   */
  public isLevelEnabled(level: LogLevel): boolean {
    const levels = [LogLevel.ERROR, LogLevel.WARN, LogLevel.INFO, LogLevel.DEBUG];
    const currentIndex = levels.indexOf(this.config.level);
    const checkIndex = levels.indexOf(level);
    return checkIndex <= currentIndex;
  }
}

// 导出单例实例
export const loggerService = LoggerService.getInstance();

// 导出便捷函数（保持向后兼容性）
export const logError = (message: string, error?: Error | unknown, context?: LogContext) => 
  loggerService.logError(message, error, context);

export const logWarning = (message: string, context?: LogContext) => 
  loggerService.logWarning(message, context);

export const logInfo = (message: string, context?: LogContext) => 
  loggerService.logInfo(message, context);

export const logDebug = (message: string, context?: LogContext) => 
  loggerService.logDebug(message, context);

export const logPerformance = (name: string, duration: number, context?: LogContext) => 
  loggerService.logPerformance(name, duration, context);