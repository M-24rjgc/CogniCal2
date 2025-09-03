/**
 * 统一日志系统 - 浏览器兼容版本
 * 在浏览器环境中使用console API，在Tauri环境中可扩展为文件日志
 */

// 定义日志级别
export enum LogLevel {
  ERROR = "error",
  WARN = "warn",
  INFO = "info",
  DEBUG = "debug",
}

// 定义日志上下文接口
export interface LogContext {
  component?: string;
  action?: string;
  userId?: string;
  taskId?: string;
  duration?: number;
  metadata?: Record<string, any>;
  // 错误处理相关
  error?: any;
  errorId?: string;
  type?: string;
  severity?: string;
  // 缓存相关
  key?: string;
  pattern?: string;
  clearedCount?: number;
  count?: number;
  expiredCount?: number;
  // 事务相关
  transactionId?: string;
  activeCount?: number;
  // 数据库相关
  fieldName?: string;
  // 通知相关
  options?: any;
  id?: string;
  // 其他通用字段
  [key: string]: any;
}

// 日志条目接口
interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: LogContext;
  stack?: string;
}

// Logger类
export class Logger {
  private static instance: Logger;
  private logHistory: LogEntry[] = [];
  private maxHistorySize = 1000;
  private isDevelopment = import.meta.env.DEV;

  private constructor() {}

  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  private createLogEntry(
    level: LogLevel,
    message: string,
    context?: LogContext,
    error?: Error
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
    };

    if (error) {
      entry.stack = error.stack;
    }

    return entry;
  }

  private addToHistory(entry: LogEntry): void {
    this.logHistory.push(entry);
    if (this.logHistory.length > this.maxHistorySize) {
      this.logHistory.shift();
    }
  }

  private formatMessage(entry: LogEntry): string {
    const { timestamp, level, message, context } = entry;
    const time = new Date(timestamp).toLocaleTimeString();

    let formatted = `${time} [${level.toUpperCase()}] ${message}`;

    if (context?.component) {
      formatted += ` [${context.component}]`;
    }

    if (context?.action) {
      formatted += ` (${context.action})`;
    }

    if (context?.duration !== undefined) {
      formatted += ` - ${context.duration}ms`;
    }

    return formatted;
  }

  private shouldLog(level: LogLevel): boolean {
    if (!this.isDevelopment && level === LogLevel.DEBUG) {
      return false;
    }
    return true;
  }

  public log(level: LogLevel, message: string, context?: LogContext): void {
    if (!this.shouldLog(level)) return;

    const entry = this.createLogEntry(level, message, context);
    this.addToHistory(entry);

    const formatted = this.formatMessage(entry);

    switch (level) {
      case LogLevel.ERROR:
        console.error(formatted, context);
        break;
      case LogLevel.WARN:
        console.warn(formatted, context);
        break;
      case LogLevel.INFO:
        console.info(formatted, context);
        break;
      case LogLevel.DEBUG:
        console.debug(formatted, context);
        break;
    }
  }

  public error(
    message: string,
    error?: Error | unknown,
    context?: LogContext
  ): void {
    const logContext = { ...context };

    if (error instanceof Error) {
      logContext.metadata = {
        ...logContext.metadata,
        errorName: error.name,
        errorMessage: error.message,
        stack: error.stack,
      };
    } else if (error) {
      logContext.metadata = {
        ...logContext.metadata,
        error: String(error),
      };
    }

    const entry = this.createLogEntry(
      LogLevel.ERROR,
      message,
      logContext,
      error instanceof Error ? error : undefined
    );
    this.addToHistory(entry);

    const formatted = this.formatMessage(entry);
    console.error(formatted, logContext, error);
  }

  public warn(message: string, context?: LogContext): void {
    this.log(LogLevel.WARN, message, context);
  }

  public info(message: string, context?: LogContext): void {
    this.log(LogLevel.INFO, message, context);
  }

  public debug(message: string, context?: LogContext): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  // 性能监控日志
  public performance(
    name: string,
    duration: number,
    context?: LogContext
  ): void {
    this.info(`Performance: ${name}`, {
      ...context,
      action: "performance",
      duration,
    });
  }

  // 用户操作日志
  public userAction(action: string, context?: LogContext): void {
    this.info(`User action: ${action}`, {
      ...context,
      action: "user_action",
    });
  }

  // 系统事件日志
  public systemEvent(event: string, context?: LogContext): void {
    this.info(`System event: ${event}`, {
      ...context,
      action: "system_event",
    });
  }

  // 数据库操作日志
  public database(operation: string, context?: LogContext): void {
    this.debug(`Database: ${operation}`, {
      ...context,
      action: "database",
    });
  }

  // API调用日志
  public api(
    method: string,
    url: string,
    statusCode?: number,
    context?: LogContext
  ): void {
    const message = `API ${method} ${url}${
      statusCode ? ` - ${statusCode}` : ""
    }`;
    this.debug(message, {
      ...context,
      action: "api_call",
      metadata: {
        ...context?.metadata,
        method,
        url,
        statusCode,
      },
    });
  }

  // 获取日志历史
  public getHistory(): LogEntry[] {
    return [...this.logHistory];
  }

  // 清空日志历史
  public clearHistory(): void {
    this.logHistory = [];
  }

  // 导出日志
  public exportLogs(): string {
    return JSON.stringify(this.logHistory, null, 2);
  }
}

// 导出单例实例
export const logger = Logger.getInstance();

// 导出便捷方法
export const log = {
  error: (message: string, error?: Error | unknown, context?: LogContext) =>
    logger.error(message, error, context),
  warn: (message: string, context?: LogContext) =>
    logger.warn(message, context),
  info: (message: string, context?: LogContext) =>
    logger.info(message, context),
  debug: (message: string, context?: LogContext) =>
    logger.debug(message, context),
  performance: (name: string, duration: number, context?: LogContext) =>
    logger.performance(name, duration, context),
  userAction: (action: string, context?: LogContext) =>
    logger.userAction(action, context),
  systemEvent: (event: string, context?: LogContext) =>
    logger.systemEvent(event, context),
  database: (operation: string, context?: LogContext) =>
    logger.database(operation, context),
  api: (
    method: string,
    url: string,
    statusCode?: number,
    context?: LogContext
  ) => logger.api(method, url, statusCode, context),
};

// 性能监控装饰器
export function logPerformance(name?: string) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const methodName = name || `${target.constructor.name}.${propertyKey}`;

    descriptor.value = async function (...args: any[]) {
      const startTime = performance.now();
      try {
        const result = await originalMethod.apply(this, args);
        const duration = performance.now() - startTime;
        logger.performance(methodName, duration);
        return result;
      } catch (error) {
        const duration = performance.now() - startTime;
        logger.error(`${methodName} failed`, error, { duration });
        throw error;
      }
    };

    return descriptor;
  };
}

// 错误捕获装饰器
export function logErrors(component?: string) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const componentName = component || target.constructor.name;

    descriptor.value = async function (...args: any[]) {
      try {
        return await originalMethod.apply(this, args);
      } catch (error) {
        logger.error(`Error in ${componentName}.${propertyKey}`, error, {
          component: componentName,
          action: propertyKey,
        });
        throw error;
      }
    };

    return descriptor;
  };
}
