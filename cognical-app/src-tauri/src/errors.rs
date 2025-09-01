use serde::{Deserialize, Serialize};
use std::fmt;

/// 应用错误类型枚举
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "details")]
pub enum AppError {
    /// 数据库相关错误
    Database {
        message: String,
        code: Option<String>,
        table: Option<String>,
    },
    /// 网络请求错误
    Network {
        message: String,
        status_code: Option<u16>,
        url: Option<String>,
    },
    /// 验证错误
    Validation {
        message: String,
        field: Option<String>,
        value: Option<String>,
    },
    /// 权限错误
    Permission {
        message: String,
        required_permission: String,
    },
    /// 配置错误
    Configuration {
        message: String,
        config_key: Option<String>,
    },
    /// AI服务错误
    AIService {
        message: String,
        provider: Option<String>,
        error_code: Option<String>,
    },
    /// 文件系统错误
    FileSystem {
        message: String,
        path: Option<String>,
        operation: Option<String>,
    },
    /// 序列化/反序列化错误
    Serialization {
        message: String,
        data_type: Option<String>,
    },
    /// 超时错误
    Timeout {
        message: String,
        operation: String,
        timeout_ms: u64,
    },
    /// 通用内部错误
    Internal {
        message: String,
        source: Option<String>,
    },
}

impl AppError {
    /// 创建数据库错误
    pub fn database(message: impl Into<String>) -> Self {
        Self::Database {
            message: message.into(),
            code: None,
            table: None,
        }
    }

    /// 创建网络错误
    pub fn network(message: impl Into<String>) -> Self {
        Self::Network {
            message: message.into(),
            status_code: None,
            url: None,
        }
    }

    /// 创建验证错误
    pub fn validation(message: impl Into<String>) -> Self {
        Self::Validation {
            message: message.into(),
            field: None,
            value: None,
        }
    }

    /// 创建权限错误
    pub fn permission(message: impl Into<String>, required_permission: impl Into<String>) -> Self {
        Self::Permission {
            message: message.into(),
            required_permission: required_permission.into(),
        }
    }

    /// 创建AI服务错误
    pub fn ai_service(message: impl Into<String>) -> Self {
        Self::AIService {
            message: message.into(),
            provider: None,
            error_code: None,
        }
    }

    /// 创建超时错误
    pub fn timeout(operation: impl Into<String>, timeout_ms: u64) -> Self {
        let op_string = operation.into();
        Self::Timeout {
            message: format!("操作 '{}' 超时 ({}ms)", op_string, timeout_ms),
            operation: op_string,
            timeout_ms,
        }
    }

    /// 创建内部错误
    pub fn internal(message: impl Into<String>) -> Self {
        Self::Internal {
            message: message.into(),
            source: None,
        }
    }

    /// 获取错误消息
    pub fn message(&self) -> &str {
        match self {
            Self::Database { message, .. } => message,
            Self::Network { message, .. } => message,
            Self::Validation { message, .. } => message,
            Self::Permission { message, .. } => message,
            Self::Configuration { message, .. } => message,
            Self::AIService { message, .. } => message,
            Self::FileSystem { message, .. } => message,
            Self::Serialization { message, .. } => message,
            Self::Timeout { message, .. } => message,
            Self::Internal { message, .. } => message,
        }
    }

    /// 获取错误类型名称
    pub fn error_type(&self) -> &'static str {
        match self {
            Self::Database { .. } => "Database",
            Self::Network { .. } => "Network",
            Self::Validation { .. } => "Validation",
            Self::Permission { .. } => "Permission",
            Self::Configuration { .. } => "Configuration",
            Self::AIService { .. } => "AIService",
            Self::FileSystem { .. } => "FileSystem",
            Self::Serialization { .. } => "Serialization",
            Self::Timeout { .. } => "Timeout",
            Self::Internal { .. } => "Internal",
        }
    }

    /// 判断错误是否可重试
    pub fn is_retryable(&self) -> bool {
        match self {
            Self::Network { .. } | Self::Timeout { .. } | Self::AIService { .. } => true,
            Self::Database { .. } => true, // 某些数据库错误可重试
            _ => false,
        }
    }

    /// 获取建议的重试延迟（毫秒）
    pub fn retry_delay_ms(&self) -> Option<u64> {
        if self.is_retryable() {
            match self {
                Self::Network { .. } => Some(1000),
                Self::Timeout { .. } => Some(2000),
                Self::AIService { .. } => Some(3000),
                Self::Database { .. } => Some(500),
                _ => Some(1000),
            }
        } else {
            None
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "[{}] {}", self.error_type(), self.message())
    }
}

impl std::error::Error for AppError {}

/// 应用结果类型别名
pub type AppResult<T> = Result<T, AppError>;

/// 错误转换宏
#[macro_export]
macro_rules! app_error {
    (database, $msg:expr) => {
        AppError::database($msg)
    };
    (network, $msg:expr) => {
        AppError::network($msg)
    };
    (validation, $msg:expr) => {
        AppError::validation($msg)
    };
    (permission, $msg:expr, $perm:expr) => {
        AppError::permission($msg, $perm)
    };
    (ai_service, $msg:expr) => {
        AppError::ai_service($msg)
    };
    (timeout, $op:expr, $ms:expr) => {
        AppError::timeout($op, $ms)
    };
    (internal, $msg:expr) => {
        AppError::internal($msg)
    };
}

/// 从标准错误类型转换
impl From<reqwest::Error> for AppError {
    fn from(err: reqwest::Error) -> Self {
        if err.is_timeout() {
            Self::timeout("HTTP请求", 30000)
        } else if err.is_connect() {
            Self::network(format!("连接失败: {}", err))
        } else {
            Self::network(format!("网络请求失败: {}", err))
        }
    }
}

impl From<serde_json::Error> for AppError {
    fn from(err: serde_json::Error) -> Self {
        Self::Serialization {
            message: format!("JSON序列化失败: {}", err),
            data_type: Some("JSON".to_string()),
        }
    }
}

impl From<std::io::Error> for AppError {
    fn from(err: std::io::Error) -> Self {
        Self::FileSystem {
            message: format!("文件系统操作失败: {}", err),
            path: None,
            operation: None,
        }
    }
}

/// 将AppError转换为Tauri命令返回的字符串错误
impl From<AppError> for String {
    fn from(err: AppError) -> Self {
        // 序列化为JSON字符串，前端可以解析
        serde_json::to_string(&err).unwrap_or_else(|_| err.to_string())
    }
}