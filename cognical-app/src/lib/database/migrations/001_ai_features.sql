-- AI助手智能化功能数据库迁移脚本
-- 创建支持上下文记忆、个性化学习和智能任务创建的表结构

-- 对话历史表
CREATE TABLE IF NOT EXISTS conversation_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    metadata TEXT, -- JSON格式存储额外信息
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引提高查询性能
CREATE INDEX IF NOT EXISTS idx_conversation_session ON conversation_history(session_id);
CREATE INDEX IF NOT EXISTS idx_conversation_timestamp ON conversation_history(timestamp);
CREATE INDEX IF NOT EXISTS idx_conversation_role ON conversation_history(role);

-- 用户偏好表
CREATE TABLE IF NOT EXISTS user_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT DEFAULT 'default_user',
    preference_key TEXT NOT NULL,
    preference_value TEXT NOT NULL,
    preference_type TEXT DEFAULT 'string', -- string, number, boolean, json
    category TEXT DEFAULT 'general', -- ai, tasks, ui, notifications
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, preference_key)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_user_preferences_user ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_category ON user_preferences(category);

-- AI记忆表（用于存储上下文和学习数据）
CREATE TABLE IF NOT EXISTS ai_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    memory_type TEXT NOT NULL, -- context, pattern, preference, insight
    memory_key TEXT NOT NULL,
    memory_value TEXT NOT NULL, -- JSON格式存储复杂数据
    confidence_score REAL DEFAULT 0.5, -- 0.0 到 1.0
    usage_count INTEGER DEFAULT 0,
    last_accessed DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME, -- 可选的过期时间
    tags TEXT, -- 逗号分隔的标签
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_ai_memory_type ON ai_memory(memory_type);
CREATE INDEX IF NOT EXISTS idx_ai_memory_key ON ai_memory(memory_key);
CREATE INDEX IF NOT EXISTS idx_ai_memory_confidence ON ai_memory(confidence_score);
CREATE INDEX IF NOT EXISTS idx_ai_memory_accessed ON ai_memory(last_accessed);

-- 扩展现有tasks表（如果存在）
-- 添加AI相关字段
ALTER TABLE tasks ADD COLUMN ai_generated BOOLEAN DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN ai_confidence REAL DEFAULT 0.0;
ALTER TABLE tasks ADD COLUMN ai_source TEXT; -- 记录AI创建任务的来源消息
ALTER TABLE tasks ADD COLUMN ai_metadata TEXT; -- JSON格式存储AI分析的额外信息

-- 用户行为统计表
CREATE TABLE IF NOT EXISTS user_behavior_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT DEFAULT 'default_user',
    behavior_type TEXT NOT NULL, -- task_creation, task_completion, ai_interaction, etc.
    behavior_data TEXT NOT NULL, -- JSON格式存储行为数据
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    session_id TEXT,
    context_data TEXT -- JSON格式存储上下文信息
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_behavior_user ON user_behavior_stats(user_id);
CREATE INDEX IF NOT EXISTS idx_behavior_type ON user_behavior_stats(behavior_type);
CREATE INDEX IF NOT EXISTS idx_behavior_timestamp ON user_behavior_stats(timestamp);
CREATE INDEX IF NOT EXISTS idx_behavior_session ON user_behavior_stats(session_id);

-- 智能建议表
CREATE TABLE IF NOT EXISTS ai_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT DEFAULT 'default_user',
    suggestion_type TEXT NOT NULL, -- task_scheduling, productivity, workflow, reminder
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    confidence_score REAL DEFAULT 0.5,
    estimated_impact TEXT, -- high, medium, low
    status TEXT DEFAULT 'pending', -- pending, accepted, rejected, expired
    metadata TEXT, -- JSON格式存储额外数据
    expires_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_suggestions_user ON ai_suggestions(user_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_type ON ai_suggestions(suggestion_type);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON ai_suggestions(status);
CREATE INDEX IF NOT EXISTS idx_suggestions_confidence ON ai_suggestions(confidence_score);

-- 插入默认用户偏好
INSERT OR IGNORE INTO user_preferences (preference_key, preference_value, preference_type, category, description) VALUES
('ai_voice_enabled', 'false', 'boolean', 'ai', '是否启用AI语音功能'),
('ai_context_memory', 'true', 'boolean', 'ai', '是否启用上下文记忆'),
('ai_task_creation', 'true', 'boolean', 'ai', '是否启用智能任务创建'),
('ai_personalization', 'true', 'boolean', 'ai', '是否启用个性化学习'),
('ai_voice_language', 'zh-CN', 'string', 'ai', '语音识别和合成语言'),
('ai_response_style', 'helpful', 'string', 'ai', 'AI回复风格：helpful, concise, detailed'),
('ai_suggestion_frequency', 'moderate', 'string', 'ai', '建议频率：low, moderate, high'),
('conversation_history_days', '30', 'number', 'ai', '对话历史保留天数'),
('max_context_messages', '10', 'number', 'ai', '上下文记忆最大消息数');

-- 创建触发器自动更新updated_at字段
CREATE TRIGGER IF NOT EXISTS update_conversation_history_timestamp 
    AFTER UPDATE ON conversation_history
    BEGIN
        UPDATE conversation_history SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_user_preferences_timestamp 
    AFTER UPDATE ON user_preferences
    BEGIN
        UPDATE user_preferences SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_ai_memory_timestamp 
    AFTER UPDATE ON ai_memory
    BEGIN
        UPDATE ai_memory SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

CREATE TRIGGER IF NOT EXISTS update_ai_suggestions_timestamp 
    AFTER UPDATE ON ai_suggestions
    BEGIN
        UPDATE ai_suggestions SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END;

-- 创建视图方便查询
CREATE VIEW IF NOT EXISTS recent_conversations AS
SELECT 
    session_id,
    role,
    content,
    timestamp,
    ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY timestamp DESC) as message_order
FROM conversation_history
WHERE timestamp >= datetime('now', '-7 days')
ORDER BY session_id, timestamp;

CREATE VIEW IF NOT EXISTS user_ai_stats AS
SELECT 
    user_id,
    COUNT(CASE WHEN behavior_type = 'ai_interaction' THEN 1 END) as ai_interactions,
    COUNT(CASE WHEN behavior_type = 'task_creation' THEN 1 END) as tasks_created,
    COUNT(CASE WHEN behavior_type = 'task_completion' THEN 1 END) as tasks_completed,
    MAX(timestamp) as last_activity,
    COUNT(DISTINCT DATE(timestamp)) as active_days
FROM user_behavior_stats
WHERE timestamp >= datetime('now', '-30 days')
GROUP BY user_id;

-- 数据清理存储过程（通过定期任务调用）
-- 清理过期的对话历史
-- DELETE FROM conversation_history WHERE timestamp < datetime('now', '-30 days');

-- 清理过期的AI记忆
-- DELETE FROM ai_memory WHERE expires_at IS NOT NULL AND expires_at < datetime('now');

-- 清理过期的建议
-- DELETE FROM ai_suggestions WHERE expires_at IS NOT NULL AND expires_at < datetime('now');

-- 清理旧的行为统计数据
-- DELETE FROM user_behavior_stats WHERE timestamp < datetime('now', '-90 days');