use tauri_plugin_sql::{Migration, MigrationKind};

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
    let mut energy_level = 1;
    let mut estimated_duration = 30;
    
    // 简单的关键词匹配
    if input_lower.contains("紧急") || input_lower.contains("重要") {
        priority = 3;
    } else if input_lower.contains("一般") {
        priority = 2;
    }
    
    if input_lower.contains("需要专注") || input_lower.contains("复杂") {
        energy_level = 3;
    } else if input_lower.contains("简单") || input_lower.contains("轻松") {
        energy_level = 1;
    } else {
        energy_level = 2;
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
        "energy_level": energy_level,
        "estimated_duration": estimated_duration,
        "suggestions": {
            "priority_reason": match priority {
                3 => "检测到紧急或重要关键词",
                2 => "检测到一般优先级关键词",
                _ => "默认优先级"
            },
            "energy_reason": match energy_level {
                3 => "检测到需要高专注度的关键词",
                1 => "检测到简单任务关键词",
                _ => "中等精力需求"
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
        .invoke_handler(tauri::generate_handler![
            parse_natural_language
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}