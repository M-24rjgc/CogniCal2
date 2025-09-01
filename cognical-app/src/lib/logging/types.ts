// 日志级别枚举
export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug'
}

// 日志上下文接口
export interface LogContext {
  component?: string;
  action?: string;
  userId?: string;
  taskId?: string;
  duration?: number;
  metadata?: Record<string, any>;
}

// 日志条目接口
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  component?: string;
  action?: string;
  userId?: string;
  taskId?: string;
  duration?: number;
  metadata?: Record<string, any>;
  stack?: string;
}

// 性能监控接口
export interface PerformanceMetrics {
  name: string;
  duration: number;
  timestamp: string;
  component?: string;
  metadata?: Record<string, any>;
}

// 错误报告接口
export interface ErrorReport {
  message: string;
  error: Error | unknown;
  component?: string;
  action?: string;
  timestamp: string;
  userId?: string;
  metadata?: Record<string, any>;
}

// 用户操作日志接口
export interface UserActionLog {
  action: string;
  userId?: string;
  timestamp: string;
  component?: string;
  metadata?: Record<string, any>;
}

// 系统事件日志接口
export interface SystemEventLog {
  event: string;
  timestamp: string;
  component?: string;
  metadata?: Record<string, any>;
}

// 数据库操作日志接口
export interface DatabaseLog {
  operation: string;
  table?: string;
  recordId?: string;
  duration?: number;
  timestamp: string;
  metadata?: Record<string, any>;
}

// API调用日志接口
export interface ApiLog {
  method: string;
  url: string;
  statusCode?: number;
  duration?: number;
  timestamp: string;
  metadata?: Record<string, any>;
}

// 日志配置接口
export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  maxFileSize: number;
  maxFiles: number;
  logDirectory: string;
}

// 日志传输器接口
export interface LogTransport {
  name: string;
  level: LogLevel;
  enabled: boolean;
  format?: string;
}

// 日志过滤器接口
export interface LogFilter {
  level?: LogLevel;
  component?: string;
  action?: string;
  startTime?: Date;
  endTime?: Date;
}

// 日志查询结果接口
export interface LogQueryResult {
  logs: LogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

// 日志统计接口
export interface LogStatistics {
  totalLogs: number;
  errorCount: number;
  warnCount: number;
  infoCount: number;
  debugCount: number;
  timeRange: {
    start: Date;
    end: Date;
  };
  topComponents: Array<{
    component: string;
    count: number;
  }>;
  topActions: Array<{
    action: string;
    count: number;
  }>;
}