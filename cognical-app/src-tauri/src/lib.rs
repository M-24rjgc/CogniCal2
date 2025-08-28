use tauri_plugin_sql::{Migration, MigrationKind};
use reqwest::Client;
use serde_json::Value as JsonValue;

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
                        estimated_duration = hours * 60;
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
                        estimated_duration = minutes;
                    }
                }
            }
        }
    }
    
    Ok(serde_json::json!({
        "title": input.trim(),
        "priority": priority,
        "estimated_duration": estimated_duration,
        "suggestions": {
            "priority_reason": match priority {
                3 => "检测到紧急或重要关键词",
                2 => "检测到一般优先级关键词",
                _ => "默认优先级"
            },
            "duration_reason": format!("估算时长: {} 分钟", estimated_duration)
        }
    }))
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
            proxy_lmstudio
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// Tauri 命令：作为后端代理将请求转发到 LM Studio，避免 CORS/渲染器网络限制
#[tauri::command]
async fn proxy_lmstudio(method: String, path: String, body: Option<JsonValue>) -> Result<JsonValue, String> {
    let client = Client::new();
    // 从 path 构建完整 URL（前端应传入完整或相对路径）
    let url = if path.starts_with("http") { path } else { return Err("proxy_lmstudio 需要完整 URL".into()) };

    let resp = match method.to_uppercase().as_str() {
        "GET" => client.get(&url).send().await.map_err(|e| e.to_string())?,
        "POST" => {
            if let Some(b) = body {
                client.post(&url).json(&b).send().await.map_err(|e| e.to_string())?
            } else {
                client.post(&url).send().await.map_err(|e| e.to_string())?
            }
        }
        "OPTIONS" => {
            // 处理CORS预检请求，直接返回成功响应
            return Ok(serde_json::json!({
                "status": "ok",
                "message": "CORS preflight handled"
            }));
        }
        _ => return Err("Unsupported method".into())
    };

    let status = resp.status();
    let txt = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("LM Studio 后端代理请求失败: {} - {}", status.as_u16(), txt));
    }

    serde_json::from_str(&txt).map_err(|e| e.to_string())
}