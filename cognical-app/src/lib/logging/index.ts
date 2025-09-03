// 导出主要的日志功能
export { Logger, logger, log, logPerformance, logErrors, LogLevel } from './Logger';
export type { LogContext } from './Logger';

// 导出统一日志服务
export { LoggerService, loggerService, logError, logWarning, logInfo, logDebug } from './LoggerService';
export type { LoggerConfig } from './LoggerService';

// 导出类型定义
export type {
  LogEntry,
  PerformanceMetrics,
  ErrorReport,
  UserActionLog,
  SystemEventLog,
  DatabaseLog,
  ApiLog,
  LogTransport,
  LogFilter,
  LogQueryResult,
  LogStatistics
} from './types';

// 导出便捷的日志方法
import { log, LogContext } from './Logger';

export const {
  error,
  warn,
  info,
  debug,
  performance: logPerf,
  userAction,
  systemEvent,
  database,
  api
} = log;

// 创建带组件上下文的日志器
export function createComponentLogger(component: string) {
  return {
    error: (message: string, error?: Error | unknown, context?: Omit<LogContext, 'component'>) => 
      log.error(message, error, { ...context, component }),
    warn: (message: string, context?: Omit<LogContext, 'component'>) => 
      log.warn(message, { ...context, component }),
    info: (message: string, context?: Omit<LogContext, 'component'>) => 
      log.info(message, { ...context, component }),
    debug: (message: string, context?: Omit<LogContext, 'component'>) => 
      log.debug(message, { ...context, component }),
    performance: (name: string, duration: number, context?: Omit<LogContext, 'component'>) => 
      log.performance(name, duration, { ...context, component }),
    userAction: (action: string, context?: Omit<LogContext, 'component'>) => 
      log.userAction(action, { ...context, component }),
    systemEvent: (event: string, context?: Omit<LogContext, 'component'>) => 
      log.systemEvent(event, { ...context, component }),
    database: (operation: string, context?: Omit<LogContext, 'component'>) => 
      log.database(operation, { ...context, component }),
    api: (method: string, url: string, statusCode?: number, context?: Omit<LogContext, 'component'>) => 
      log.api(method, url, statusCode, { ...context, component })
  };
}

// 创建带用户上下文的日志器
export function createUserLogger(userId: string) {
  return {
    error: (message: string, error?: Error | unknown, context?: Omit<LogContext, 'userId'>) => 
      log.error(message, error, { ...context, userId }),
    warn: (message: string, context?: Omit<LogContext, 'userId'>) => 
      log.warn(message, { ...context, userId }),
    info: (message: string, context?: Omit<LogContext, 'userId'>) => 
      log.info(message, { ...context, userId }),
    debug: (message: string, context?: Omit<LogContext, 'userId'>) => 
      log.debug(message, { ...context, userId }),
    performance: (name: string, duration: number, context?: Omit<LogContext, 'userId'>) => 
      log.performance(name, duration, { ...context, userId }),
    userAction: (action: string, context?: Omit<LogContext, 'userId'>) => 
      log.userAction(action, { ...context, userId }),
    systemEvent: (event: string, context?: Omit<LogContext, 'userId'>) => 
      log.systemEvent(event, { ...context, userId }),
    database: (operation: string, context?: Omit<LogContext, 'userId'>) => 
      log.database(operation, { ...context, userId }),
    api: (method: string, url: string, statusCode?: number, context?: Omit<LogContext, 'userId'>) => 
      log.api(method, url, statusCode, { ...context, userId })
  };
}

// 性能监控工具
export class PerformanceTracker {
  private startTime: number;
  private name: string;
  private context?: LogContext;
  
  constructor(name: string, context?: LogContext) {
    this.name = name;
    this.context = context;
    this.startTime = Date.now();
  }
  
  public end(): number {
    const duration = Date.now() - this.startTime;
    log.performance(this.name, duration, this.context);
    return duration;
  }
  
  public static track<T>(name: string, fn: () => T, context?: LogContext): T {
    const tracker = new PerformanceTracker(name, context);
    try {
      const result = fn();
      tracker.end();
      return result;
    } catch (error) {
      tracker.end();
      throw error;
    }
  }
  
  public static async trackAsync<T>(name: string, fn: () => Promise<T>, context?: LogContext): Promise<T> {
    const tracker = new PerformanceTracker(name, context);
    try {
      const result = await fn();
      tracker.end();
      return result;
    } catch (error) {
      tracker.end();
      throw error;
    }
  }
}

// 错误边界日志
export function logErrorBoundary(error: Error, errorInfo: { componentStack: string }) {
  log.error('React Error Boundary caught an error', error, {
    component: 'ErrorBoundary',
    action: 'componentDidCatch',
    metadata: {
      componentStack: errorInfo.componentStack
    }
  });
}

// 控制台日志替换函数（用于迁移）
export function replaceConsoleLog() {
  const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug
  };
  
  console.log = (...args: any[]) => {
    log.info(args.join(' '));
  };
  
  console.error = (...args: any[]) => {
    log.error(args.join(' '));
  };
  
  console.warn = (...args: any[]) => {
    log.warn(args.join(' '));
  };
  
  console.info = (...args: any[]) => {
    log.info(args.join(' '));
  };
  
  console.debug = (...args: any[]) => {
    log.debug(args.join(' '));
  };
  
  return originalConsole;
}

// 恢复原始控制台
export function restoreConsoleLog(originalConsole: any) {
  console.log = originalConsole.log;
  console.error = originalConsole.error;
  console.warn = originalConsole.warn;
  console.info = originalConsole.info;
  console.debug = originalConsole.debug;
}