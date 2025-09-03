/**
 * 统一错误类型定义
 * 整合所有错误处理相关的类型和枚举
 */

// 错误类型枚举 - 统一所有现有的错误类型
export enum ErrorType {
  // 网络和API相关
  NETWORK = "NETWORK",
  API = "API",
  AI_SERVICE = "AI_SERVICE",

  // 权限和认证
  AUTH = "AUTH",
  PERMISSION = "PERMISSION",

  // 数据和存储
  DATABASE = "DATABASE",
  STORAGE = "STORAGE",
  SERIALIZATION = "SERIALIZATION",

  // 输入和验证
  VALIDATION = "VALIDATION",
  USER_INPUT = "USER_INPUT",

  // 系统和应用
  SYSTEM = "SYSTEM",
  INTERNAL = "INTERNAL",
  CONFIG = "CONFIG",

  // 文件和资源
  FILE_SYSTEM = "FILE_SYSTEM",

  // Tauri相关
  TAURI_CALL = "TAURI_CALL",

  // 通知系统
  NOTIFICATION = "NOTIFICATION",

  // 超时和性能
  TIMEOUT = "TIMEOUT",

  // 未知错误
  UNKNOWN = "UNKNOWN",
}

// 错误严重程度
export enum ErrorSeverity {
  LOW = "LOW", // 轻微错误，不影响核心功能
  MEDIUM = "MEDIUM", // 中等错误，影响部分功能
  HIGH = "HIGH", // 严重错误，影响主要功能
  CRITICAL = "CRITICAL", // 致命错误，应用无法正常运行
}

// 错误处理策略
export enum ErrorStrategy {
  RETRY = "RETRY", // 重试策略
  FALLBACK = "FALLBACK", // 降级策略
  NOTIFY = "NOTIFY", // 仅通知用户
  SILENT = "SILENT", // 静默处理
  CRASH = "CRASH", // 让应用崩溃
}

// 统一错误接口
export interface UnifiedError {
  id: string; // 错误唯一标识
  type: ErrorType; // 错误类型
  severity: ErrorSeverity; // 严重程度
  message: string; // 原始错误消息
  userMessage: string; // 用户友好消息
  timestamp: number; // 错误发生时间
  stack?: string; // 错误堆栈
  context?: Record<string, any>; // 错误上下文
  component?: string; // 发生错误的组件
  action?: string; // 发生错误的操作
  canRetry: boolean; // 是否可以重试
  retryCount?: number; // 已重试次数
  maxRetries?: number; // 最大重试次数
  suggestions: string[]; // 解决建议
  originalError?: Error; // 原始错误对象
}

// 错误处理配置
export interface ErrorHandlerConfig {
  enableLogging: boolean; // 启用日志记录
  enableToast: boolean; // 启用Toast通知
  enableConsoleLog: boolean; // 启用控制台日志
  enableRetry: boolean; // 启用自动重试
  enableFallback: boolean; // 启用降级策略
  maxErrorHistory: number; // 最大错误历史记录数
  reportToServer: boolean; // 上报到服务器
  serverEndpoint?: string; // 服务器端点
  retryDelayMs: number; // 重试延迟（毫秒）
  maxRetries: number; // 默认最大重试次数
}

// 错误恢复策略接口
export interface RecoveryStrategy {
  name: string; // 策略名称
  description: string; // 策略描述
  canApply: (error: UnifiedError) => boolean; // 是否适用
  execute: (error: UnifiedError) => Promise<any>; // 执行策略
  priority: number; // 优先级（数字越小优先级越高）
}

// 错误通知配置
export interface ErrorNotificationConfig {
  showToast: boolean; // 显示Toast
  toastDuration: number; // Toast持续时间
  showDetails: boolean; // 显示错误详情
  allowDismiss: boolean; // 允许手动关闭
  position: "top" | "bottom" | "center"; // 通知位置
}

// 错误统计信息
export interface ErrorStats {
  total: number; // 总错误数
  byType: Record<ErrorType, number>; // 按类型统计
  bySeverity: Record<ErrorSeverity, number>; // 按严重程度统计
  recent: UnifiedError[]; // 最近的错误
  mostFrequent: Array<{
    // 最频繁的错误
    type: ErrorType;
    count: number;
    lastOccurrence: number;
  }>;
}

// 错误处理结果
export interface ErrorHandlingResult {
  handled: boolean; // 是否已处理
  recovered: boolean; // 是否已恢复
  strategy?: string; // 使用的策略
  result?: any; // 处理结果
  error?: UnifiedError; // 处理后的错误信息
  recoveryData?: any; // 恢复数据
}

// 错误码映射
export const ERROR_CODES = {
  [ErrorType.NETWORK]: {
    CONNECTION_FAILED: "NET_001",
    TIMEOUT: "NET_002",
    DNS_ERROR: "NET_003",
    SSL_ERROR: "NET_004",
  },
  [ErrorType.API]: {
    INVALID_RESPONSE: "API_001",
    RATE_LIMIT: "API_002",
    UNAUTHORIZED: "API_003",
    SERVER_ERROR: "API_004",
  },
  [ErrorType.DATABASE]: {
    CONNECTION_FAILED: "DB_001",
    QUERY_ERROR: "DB_002",
    CONSTRAINT_VIOLATION: "DB_003",
    TRANSACTION_FAILED: "DB_004",
  },
  [ErrorType.VALIDATION]: {
    REQUIRED_FIELD: "VAL_001",
    INVALID_FORMAT: "VAL_002",
    OUT_OF_RANGE: "VAL_003",
    TYPE_MISMATCH: "VAL_004",
  },
  [ErrorType.PERMISSION]: {
    ACCESS_DENIED: "PERM_001",
    INSUFFICIENT_PRIVILEGES: "PERM_002",
    RESOURCE_LOCKED: "PERM_003",
  },
} as const;

// 用户友好错误消息映射
export const USER_FRIENDLY_MESSAGES = {
  [ErrorType.NETWORK]: {
    title: "网络连接问题",
    message: "无法连接到服务器，请检查网络连接",
    suggestions: ["检查网络连接", "稍后重试", "联系网络管理员"],
  },
  [ErrorType.API]: {
    title: "服务暂时不可用",
    message: "服务器正在维护或暂时不可用",
    suggestions: ["稍后重试", "刷新页面", "联系技术支持"],
  },
  [ErrorType.AI_SERVICE]: {
    title: "AI服务错误",
    message: "AI助手暂时无法响应",
    suggestions: ["稍后重试", "检查网络连接", "联系技术支持"],
  },
  [ErrorType.AUTH]: {
    title: "身份认证失败",
    message: "登录验证失败，请重新登录",
    suggestions: ["重新登录", "检查用户名密码", "联系管理员"],
  },
  [ErrorType.PERMISSION]: {
    title: "权限不足",
    message: "您没有执行此操作的权限",
    suggestions: ["联系管理员", "检查账户权限", "重新登录"],
  },
  [ErrorType.DATABASE]: {
    title: "数据访问错误",
    message: "无法访问或保存数据",
    suggestions: ["重试操作", "检查数据格式", "联系技术支持"],
  },
  [ErrorType.STORAGE]: {
    title: "存储错误",
    message: "无法保存或读取数据",
    suggestions: ["检查存储空间", "重试操作", "联系技术支持"],
  },
  [ErrorType.SERIALIZATION]: {
    title: "数据格式错误",
    message: "数据序列化或反序列化失败",
    suggestions: ["检查数据格式", "重试操作", "联系技术支持"],
  },
  [ErrorType.VALIDATION]: {
    title: "输入验证失败",
    message: "输入的信息格式不正确",
    suggestions: ["检查输入格式", "确认必填字段", "参考输入示例"],
  },
  [ErrorType.USER_INPUT]: {
    title: "输入错误",
    message: "输入的信息有误",
    suggestions: ["检查输入内容", "确认格式正确", "参考输入示例"],
  },
  [ErrorType.SYSTEM]: {
    title: "系统错误",
    message: "系统内部错误",
    suggestions: ["稍后重试", "刷新页面", "联系技术支持"],
  },
  [ErrorType.INTERNAL]: {
    title: "内部错误",
    message: "应用内部发生错误",
    suggestions: ["重新启动应用", "稍后重试", "联系技术支持"],
  },
  [ErrorType.CONFIG]: {
    title: "配置错误",
    message: "系统配置有误",
    suggestions: ["检查配置文件", "重启应用", "联系管理员"],
  },
  [ErrorType.FILE_SYSTEM]: {
    title: "文件系统错误",
    message: "文件读写失败",
    suggestions: ["检查文件权限", "确认文件存在", "联系技术支持"],
  },
  [ErrorType.TAURI_CALL]: {
    title: "系统调用失败",
    message: "系统接口调用失败",
    suggestions: ["重试操作", "重启应用", "联系技术支持"],
  },
  [ErrorType.NOTIFICATION]: {
    title: "通知错误",
    message: "消息通知发送失败",
    suggestions: ["检查通知设置", "重试操作", "联系技术支持"],
  },
  [ErrorType.TIMEOUT]: {
    title: "操作超时",
    message: "操作执行时间过长",
    suggestions: ["检查网络连接", "稍后重试", "联系技术支持"],
  },
  [ErrorType.UNKNOWN]: {
    title: "未知错误",
    message: "发生了未知错误",
    suggestions: ["重试操作", "刷新页面", "联系技术支持"],
  },
} as const;

// 默认错误处理配置
export const DEFAULT_ERROR_CONFIG: ErrorHandlerConfig = {
  enableLogging: true,
  enableToast: true,
  enableConsoleLog: process.env.NODE_ENV === "development",
  enableRetry: true,
  enableFallback: true,
  maxErrorHistory: 100,
  reportToServer: false,
  retryDelayMs: 1000,
  maxRetries: 3,
};

// 默认通知配置
export const DEFAULT_NOTIFICATION_CONFIG: ErrorNotificationConfig = {
  showToast: true,
  toastDuration: 5000,
  showDetails: process.env.NODE_ENV === "development",
  allowDismiss: true,
  position: "top",
};
