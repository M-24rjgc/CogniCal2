use tauri_plugin_sql::{Migration, MigrationKind};
use reqwest::Client;
use serde_json::Value as JsonValue;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

mod errors;
use errors::{AppError, AppResult};

// 数据结构定义
#[derive(Debug, Serialize, Deserialize, Clone)]
struct ConversationMessage {
    id: Option<String>,
    session_id: String,
    role: String,
    content: String,
    timestamp: i64,
    user_context: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct UserPreference {
    key: String,
    value: String,
    user_id: Option<String>,
}

// 数据库迁移脚本
fn get_migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "create_initial_tables",
            sql: "
                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    description TEXT,
                    priority INTEGER DEFAULT 1,
                    energy_level INTEGER DEFAULT 1,
                    estimated_duration INTEGER DEFAULT 30,
                    due_date TEXT,
                    status TEXT DEFAULT 'pending',
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS schedules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_id INTEGER NOT NULL,
                    start_time DATETIME NOT NULL,
                    end_time DATETIME NOT NULL,
                    is_confirmed BOOLEAN DEFAULT FALSE,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (task_id) REFERENCES tasks (id)
                );

                CREATE TABLE IF NOT EXISTS user_preferences (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    key TEXT UNIQUE NOT NULL,
                    value TEXT NOT NULL,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                );

                -- 插入默认用户偏好
                INSERT OR IGNORE INTO user_preferences (key, value) VALUES 
                ('work_start_time', '09:00'),
                ('work_end_time', '18:00'),
                ('break_duration', '15'),
                ('lunch_start_time', '12:00'),
                ('lunch_duration', '60'),
                ('energy_peak_time', '10:00'),
                ('energy_low_time', '14:00');
            ",
            kind: MigrationKind::Up,
        }
    ]
}

// Tauri命令：智能解析任务（简单版本）
#[tauri::command]
async fn parse_natural_language(input: String) -> Result<serde_json::Value, String> {
    async fn inner(input: String) -> AppResult<serde_json::Value> {
        // 输入验证
        if input.trim().is_empty() {
            return Err(AppError::validation("输入不能为空"));
        }
        
        if input.len() > 1000 {
            return Err(AppError::validation("输入内容过长，请限制在1000字符以内"));
        }
        
        // 这里是一个简化的自然语言解析示例
        // 在实际应用中，这里会集成更复杂的AI模型
        
        let input_lower = input.to_lowercase();
        let mut priority = 1;
        let mut estimated_duration = 30;
        
        // 简单的关键词匹配
        if input_lower.contains("紧急") || input_lower.contains("重要") {
            priority = 3;
        } else if input_lower.contains("一般") {
            priority = 2;
        }
        
        // 时间估算
        if input_lower.contains("小时") {
            if let Some(pos) = input_lower.find("小时") {
                let before = &input_lower[..pos];
                if let Some(num_start) = before.rfind(char::is_numeric) {
                    if let Some(num_str) = before.get(num_start..num_start+1) {
                        if let Ok(hours) = num_str.parse::<i32>() {
                            if hours > 0 && hours <= 24 {
                                estimated_duration = hours * 60;
                            }
                        }
                    }
                }
            }
        } else if input_lower.contains("分钟") {
            if let Some(pos) = input_lower.find("分钟") {
                let before = &input_lower[..pos];
                if let Some(num_start) = before.rfind(char::is_numeric) {
                    if let Some(num_str) = before.get(num_start..num_start+2) {
                        if let Ok(minutes) = num_str.parse::<i32>() {
                            if minutes > 0 && minutes <= 1440 { // 最多24小时
                                estimated_duration = minutes;
                            }
                        }
                    }
                }
            }
        }
        
        // 能量等级估算（基于任务复杂度）
        let energy_level = if input_lower.contains("复杂") || input_lower.contains("困难") {
            3
        } else if input_lower.contains("简单") || input_lower.contains("容易") {
            1
        } else {
            2
        };
        
        let result = serde_json::json!({
            "title": input.trim(),
            "priority": priority,
            "energy_level": energy_level,
            "estimated_duration": estimated_duration,
            "suggestions": {
                "priority_reason": match priority {
                    3 => "检测到紧急或重要关键词",
                    2 => "检测到一般优先级关键词",
                    _ => "默认低优先级"
                },
                "energy_reason": match energy_level {
                    3 => "检测到复杂任务关键词",
                    1 => "检测到简单任务关键词",
                    _ => "默认中等能量需求"
                },
                "duration_reason": format!("基于关键词分析估算需要 {} 分钟", estimated_duration)
            }
        });
        
        Ok(result)
    }
    
    match inner(input).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:cognical.db", get_migrations())
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
        parse_natural_language,
        proxy_lmstudio,
        init_ai_database,
        save_conversation_message,
        get_recent_messages,
        clear_session_history,
        search_conversation_history,
        get_user_preference,
        set_user_preference,
        get_user_preferences,
        get_ai_memory,
        record_user_behavior,
        get_user_behavior_stats,
        update_ai_suggestion_status,
        cleanup_expired_data,
        save_behavior_patterns,
        load_behavior_patterns,
        save_user_context,
        save_ai_suggestion,
        get_ai_suggestions,
        save_learning_history
    ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// Tauri 命令：作为后端代理将请求转发到 LM Studio，避免 CORS/渲染器网络限制
#[tauri::command]
async fn proxy_lmstudio(method: String, path: String, body: Option<JsonValue>) -> Result<JsonValue, String> {
    async fn inner(method: String, path: String, body: Option<JsonValue>) -> AppResult<JsonValue> {
        let client = Client::new();
        
        // 验证URL格式
        let url = if path.starts_with("http") { 
            path 
        } else { 
            return Err(AppError::validation(format!("proxy_lmstudio 需要完整 URL，收到: {}", path)));
        };
        
        println!("[proxy_lmstudio] {} {}", method, url);
        if let Some(ref b) = body {
            println!("[proxy_lmstudio] Body: {}", serde_json::to_string(b).unwrap_or_else(|_| "<无法序列化>".to_string()));
        }

        let resp = match method.to_uppercase().as_str() {
            "GET" => {
                client.get(&url)
                    .timeout(std::time::Duration::from_secs(30))
                    .send()
                    .await?
            },
            "POST" => {
                let mut request = client.post(&url)
                    .timeout(std::time::Duration::from_secs(30))
                    .header("Content-Type", "application/json");
                
                if let Some(b) = body {
                    request = request.json(&b);
                }
                
                request.send().await?
            }
            "OPTIONS" => {
                // 处理CORS预检请求，直接返回成功响应
                return Ok(serde_json::json!({
                    "status": "ok",
                    "message": "CORS preflight handled"
                }));
            }
            _ => return Err(AppError::validation(format!("不支持的HTTP方法: {}", method)))
        };

        let status = resp.status();
        let txt = resp.text().await.map_err(|e| AppError::network(format!("读取响应失败: {}", e)))?;
        
        println!("[proxy_lmstudio] Response status: {}", status);
        
        if !status.is_success() {
            let mut error = AppError::AIService {
                message: format!("LM Studio请求失败: {}", txt),
                provider: Some("LM Studio".to_string()),
                error_code: Some(status.as_u16().to_string()),
            };
            
            // 根据状态码提供更具体的错误信息
            match status.as_u16() {
                404 => error = AppError::ai_service("LM Studio服务未找到，请检查服务是否启动"),
                500 => error = AppError::ai_service("LM Studio内部错误，请检查模型是否正确加载"),
                503 => error = AppError::ai_service("LM Studio服务不可用，请稍后重试"),
                _ => {}
            }
            
            println!("[proxy_lmstudio] Error: {}", error);
            return Err(error);
        }

        serde_json::from_str(&txt).map_err(|e| AppError::ai_service(format!("解析AI服务响应失败: {}", e)))
    }
    
    match inner(method, path, body).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

// AI数据库相关命令
#[tauri::command]
async fn init_ai_database() -> Result<String, String> {
    async fn inner() -> AppResult<String> {
        println!("[init_ai_database] 初始化AI数据库");
        // TODO: 实际的数据库初始化逻辑
        Ok("AI数据库初始化成功".to_string())
    }
    
    match inner().await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
async fn save_conversation_message(message: ConversationMessage) -> Result<String, String> {
    async fn inner(message: ConversationMessage) -> AppResult<String> {
        // 输入验证
        if message.content.trim().is_empty() {
            return Err(AppError::validation("消息内容不能为空"));
        }
        
        if message.content.len() > 10000 {
            return Err(AppError::validation("消息内容过长，请限制在10000字符以内"));
        }
        
        if message.role != "user" && message.role != "assistant" && message.role != "system" {
            return Err(AppError::validation("无效的消息角色，只支持 user、assistant 或 system"));
        }
        
        println!("[save_conversation_message] 保存对话消息: {:?}", message);
        // TODO: 实际的数据库保存逻辑
        Ok("消息保存成功".to_string())
    }
    
    match inner(message).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
async fn get_recent_messages(limit: Option<i32>) -> Result<Vec<ConversationMessage>, String> {
    async fn inner(limit: Option<i32>) -> AppResult<Vec<ConversationMessage>> {
        let limit = limit.unwrap_or(10);
        
        // 输入验证
        if limit <= 0 {
            return Err(AppError::validation("消息数量限制必须大于0"));
        }
        
        if limit > 1000 {
            return Err(AppError::validation("消息数量限制不能超过1000"));
        }
        
        println!("[get_recent_messages] 获取最近 {} 条消息", limit);
        
        // 返回模拟数据
        let messages = vec![
            ConversationMessage {
                id: Some("1".to_string()),
                session_id: "session_1".to_string(),
                role: "user".to_string(),
                content: "你好".to_string(),
                timestamp: chrono::Utc::now().timestamp(),
                user_context: None,
            },
            ConversationMessage {
                id: Some("2".to_string()),
                session_id: "session_1".to_string(),
                role: "assistant".to_string(),
                content: "你好！有什么可以帮助你的吗？".to_string(),
                timestamp: chrono::Utc::now().timestamp(),
                user_context: None,
            },
        ];
        
        // TODO: 实际的数据库查询逻辑
        Ok(messages.into_iter().take(limit as usize).collect())
    }
    
    match inner(limit).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
async fn clear_session_history(session_id: String) -> Result<String, String> {
    async fn inner(session_id: String) -> AppResult<String> {
        // 输入验证
        if session_id.trim().is_empty() {
            return Err(AppError::validation("会话ID不能为空"));
        }
        
        if session_id.len() > 100 {
            return Err(AppError::validation("会话ID过长"));
        }
        
        println!("[clear_session_history] 清除会话历史: session_id={}", session_id);
        // TODO: 实际的数据库清除逻辑
        Ok("会话历史清除成功".to_string())
    }
    
    match inner(session_id).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
async fn search_conversation_history(query: String, limit: Option<i32>) -> Result<Vec<ConversationMessage>, String> {
    async fn inner(query: String, limit: Option<i32>) -> AppResult<Vec<ConversationMessage>> {
        // 输入验证
        if query.trim().is_empty() {
            return Err(AppError::validation("搜索查询不能为空"));
        }
        
        if query.len() > 500 {
            return Err(AppError::validation("搜索查询过长，请限制在500字符以内"));
        }
        
        let limit = limit.unwrap_or(10);
        
        if limit <= 0 {
            return Err(AppError::validation("搜索结果数量限制必须大于0"));
        }
        
        if limit > 100 {
            return Err(AppError::validation("搜索结果数量限制不能超过100"));
        }
        
        println!("[search_conversation_history] 搜索对话历史: query={}, limit={:?}", query, limit);
        // TODO: 实际的搜索逻辑
        Ok(vec![])
    }
    
    match inner(query, limit).await {
        Ok(result) => Ok(result),
        Err(err) => Err(err.into()),
    }
}

#[tauri::command]
async fn get_user_preference(key: String, user_id: Option<String>) -> Result<Option<String>, String> {
    println!("[get_user_preference] 获取用户偏好: key={}, user_id={:?}", key, user_id);
    // 这里应该实现实际的数据库查询逻辑
    // 目前返回None
    Ok(None)
}

#[tauri::command]
async fn set_user_preference(key: String, value: String, user_id: Option<String>) -> Result<String, String> {
    println!("[set_user_preference] 设置用户偏好: key={}, value={}, user_id={:?}", key, value, user_id);
    // 这里应该实现实际的数据库保存逻辑
    Ok("用户偏好设置成功".to_string())
}

#[tauri::command]
async fn get_user_preferences(user_id: Option<String>) -> Result<HashMap<String, String>, String> {
    println!("[get_user_preferences] 获取所有用户偏好: user_id={:?}", user_id);
    // 这里应该实现实际的数据库查询逻辑
    // 目前返回空HashMap
    Ok(HashMap::new())
}

// ==================== AI记忆管理命令 ====================

#[tauri::command]
async fn get_ai_memory(query: String, user_id: String) -> Result<Vec<serde_json::Value>, String> {
    println!("获取AI记忆: query={}, user_id={}", query, user_id);
    // TODO: 实现实际的AI记忆查询逻辑
    Ok(vec![])
}

#[tauri::command]
async fn record_user_behavior(behavior: serde_json::Value) -> Result<(), String> {
    println!("记录用户行为: {:?}", behavior);
    // TODO: 实现实际的用户行为记录逻辑
    Ok(())
}

#[tauri::command]
async fn get_user_behavior_stats(user_id: String, days: Option<i32>) -> Result<serde_json::Value, String> {
    println!("获取用户行为统计: user_id={}, days={:?}", user_id, days);
    // TODO: 实现实际的用户行为统计逻辑
    Ok(serde_json::json!({
        "totalInteractions": 0,
        "averageSessionLength": 0,
        "preferredFeatures": []
    }))
}

#[tauri::command]
async fn update_ai_suggestion_status(suggestion_id: i32, status: String) -> Result<(), String> {
    println!("更新AI建议状态: suggestion_id={}, status={}", suggestion_id, status);
    // TODO: 实现实际的AI建议状态更新逻辑
    Ok(())
}

#[tauri::command]
async fn cleanup_expired_data(days: i32) -> Result<i32, String> {
    println!("清理过期数据: {} 天前的数据", days);
    // TODO: 实现实际的数据清理逻辑
    Ok(0)
}

// ==================== 个性化引擎命令 ====================

#[tauri::command]
async fn save_behavior_patterns(patterns: std::collections::HashMap<String, serde_json::Value>) -> Result<(), String> {
    println!("保存行为模式: {} 个模式", patterns.len());
    // TODO: 实现实际的行为模式保存逻辑
    Ok(())
}

#[tauri::command]
async fn load_behavior_patterns() -> Result<std::collections::HashMap<String, serde_json::Value>, String> {
    println!("加载行为模式");
    // TODO: 实现实际的行为模式加载逻辑
    Ok(std::collections::HashMap::new())
}

#[tauri::command]
async fn save_user_context(context: serde_json::Value) -> Result<(), String> {
    println!("保存用户上下文: {:?}", context);
    // TODO: 实现实际的用户上下文保存逻辑
    Ok(())
}

#[tauri::command]
async fn save_ai_suggestion(suggestion: serde_json::Value) -> Result<i32, String> {
    println!("保存AI建议: {:?}", suggestion);
    // TODO: 实现实际的AI建议保存逻辑
    Ok(1) // 返回建议ID
}

#[tauri::command]
async fn get_ai_suggestions(user_id: String, status: Option<String>) -> Result<Vec<serde_json::Value>, String> {
    println!("获取AI建议: user_id={}, status={:?}", user_id, status);
    // TODO: 实现实际的AI建议查询逻辑
    Ok(vec![])
}

#[tauri::command]
async fn save_learning_history(history: Vec<serde_json::Value>) -> Result<(), String> {
    println!("保存学习历史: {} 条记录", history.len());
    // TODO: 实现实际的学习历史保存逻辑
    Ok(())
}