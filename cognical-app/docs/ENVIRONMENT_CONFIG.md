# 环境配置指南

本文档介绍 CogniCal 应用的环境配置系统，包括如何设置和使用环境变量。

## 快速开始

1. 复制 `.env.example` 文件为 `.env`：
   ```bash
   cp .env.example .env
   ```

2. 根据你的需求修改 `.env` 文件中的配置值

3. 重启开发服务器以应用新的配置

## 配置分类

### 应用基础配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_APP_ENV` | `development` | 应用环境 (development/production/test) |
| `VITE_APP_NAME` | `CogniCal` | 应用名称 |
| `VITE_APP_VERSION` | `1.0.0` | 应用版本 |

### API 配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_API_BASE_URL` | `http://localhost:3000` | API 基础 URL |
| `VITE_API_TIMEOUT` | `10000` | API 请求超时时间 (毫秒) |

### AI 服务配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_AI_SERVICE_URL` | `https://api.openai.com/v1` | AI 服务 URL |
| `VITE_AI_API_KEY` | `` | AI API 密钥 |
| `VITE_AI_MODEL` | `gpt-3.5-turbo` | AI 模型名称 |
| `VITE_AI_MAX_TOKENS` | `2000` | AI 最大令牌数 |

### 数据库配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_DB_NAME` | `cognical.db` | 数据库文件名 |
| `VITE_DB_VERSION` | `1` | 数据库版本 |

### 通知配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_NOTIFICATION_ENABLED` | `true` | 是否启用通知 |
| `VITE_NOTIFICATION_SOUND_ENABLED` | `true` | 是否启用通知声音 |

### 日志配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_LOG_LEVEL` | `info` | 日志级别 (error/warn/info/debug) |
| `VITE_LOG_FILE_ENABLED` | `true` | 是否启用文件日志 |
| `VITE_LOG_CONSOLE_ENABLED` | `true` | 是否启用控制台日志 |

### 调试配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_DEBUG_MODE` | `false` | 是否启用调试模式 |
| `VITE_DEBUG_PERFORMANCE` | `false` | 是否启用性能调试 |

### 功能开关

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_FEATURE_AI_ASSISTANT` | `true` | 是否启用 AI 助手 |
| `VITE_FEATURE_SMART_SUGGESTIONS` | `true` | 是否启用智能建议 |
| `VITE_FEATURE_ADVANCED_SEARCH` | `true` | 是否启用高级搜索 |
| `VITE_FEATURE_ANALYTICS` | `false` | 是否启用分析功能 |

### 安全配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_SECURITY_CSP_ENABLED` | `true` | 是否启用 CSP |
| `VITE_SECURITY_HTTPS_ONLY` | `false` | 是否仅允许 HTTPS |

### 性能配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_PERFORMANCE_CACHE_ENABLED` | `true` | 是否启用缓存 |
| `VITE_PERFORMANCE_LAZY_LOADING` | `true` | 是否启用懒加载 |

### 主题配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_DEFAULT_THEME` | `light` | 默认主题 |
| `VITE_THEME_SYSTEM_PREFERENCE` | `true` | 是否跟随系统主题 |

### 语言配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_DEFAULT_LANGUAGE` | `zh-CN` | 默认语言 |
| `VITE_LANGUAGE_AUTO_DETECT` | `true` | 是否自动检测语言 |

### 存储配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_STORAGE_TYPE` | `auto` | 存储类型 (auto/sqlite/localStorage) |
| `VITE_STORAGE_ENCRYPTION` | `false` | 是否启用存储加密 |

### 备份配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_BACKUP_ENABLED` | `true` | 是否启用备份 |
| `VITE_BACKUP_INTERVAL` | `24` | 备份间隔 (小时) |
| `VITE_BACKUP_MAX_FILES` | `7` | 最大备份文件数 |

### 更新配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_AUTO_UPDATE_CHECK` | `true` | 是否自动检查更新 |
| `VITE_UPDATE_CHANNEL` | `stable` | 更新渠道 (stable/beta/alpha) |

### 分析配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_ANALYTICS_ENABLED` | `false` | 是否启用分析 |
| `VITE_ANALYTICS_TRACKING_ID` | `` | 分析跟踪 ID |

### 错误报告配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_ERROR_REPORTING_ENABLED` | `false` | 是否启用错误报告 |
| `VITE_ERROR_REPORTING_DSN` | `` | 错误报告 DSN |

### 开发工具配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `VITE_DEV_TOOLS_ENABLED` | `false` | 是否启用开发工具 |
| `VITE_DEV_MOCK_DATA` | `false` | 是否使用模拟数据 |

## 使用方法

### 在代码中使用环境配置

```typescript
import { envConfig, isFeatureEnabled, isDevelopment } from '@/lib/config';

// 获取完整配置
const config = envConfig.getConfig();

// 获取特定配置
const aiConfig = envConfig.getAiConfig();
const dbConfig = envConfig.getDatabaseConfig();

// 检查功能是否启用
if (isFeatureEnabled('aiAssistant')) {
  // 启用 AI 助手功能
}

// 检查环境
if (isDevelopment()) {
  // 开发环境特定逻辑
}
```

### 在组件中使用

```typescript
import React from 'react';
import { envConfig } from '@/lib/config';

const MyComponent: React.FC = () => {
  const themeConfig = envConfig.getThemeConfig();
  const debugMode = envConfig.isDebugMode();

  return (
    <div className={`theme-${themeConfig.default}`}>
      {debugMode && <div>调试模式已启用</div>}
      {/* 组件内容 */}
    </div>
  );
};
```

### 条件渲染功能

```typescript
import React from 'react';
import { isFeatureEnabled } from '@/lib/config';

const App: React.FC = () => {
  return (
    <div>
      {isFeatureEnabled('aiAssistant') && <AIAssistant />}
      {isFeatureEnabled('advancedSearch') && <AdvancedSearch />}
      {isFeatureEnabled('analytics') && <Analytics />}
    </div>
  );
};
```

## 环境特定配置

### 开发环境 (.env.development)

```env
VITE_APP_ENV=development
VITE_DEBUG_MODE=true
VITE_DEBUG_PERFORMANCE=true
VITE_LOG_LEVEL=debug
VITE_DEV_TOOLS_ENABLED=true
VITE_DEV_MOCK_DATA=true
```

### 生产环境 (.env.production)

```env
VITE_APP_ENV=production
VITE_DEBUG_MODE=false
VITE_DEBUG_PERFORMANCE=false
VITE_LOG_LEVEL=warn
VITE_SECURITY_CSP_ENABLED=true
VITE_SECURITY_HTTPS_ONLY=true
VITE_ANALYTICS_ENABLED=true
VITE_ERROR_REPORTING_ENABLED=true
```

### 测试环境 (.env.test)

```env
VITE_APP_ENV=test
VITE_DEBUG_MODE=true
VITE_LOG_LEVEL=error
VITE_DEV_MOCK_DATA=true
VITE_ANALYTICS_ENABLED=false
VITE_ERROR_REPORTING_ENABLED=false
```

## 最佳实践

### 1. 敏感信息处理

- 永远不要将包含敏感信息的 `.env` 文件提交到版本控制系统
- 使用 `.env.example` 文件作为模板
- 在生产环境中使用环境变量或安全的配置管理系统

### 2. 配置验证

环境配置服务会自动验证配置的有效性：

```typescript
// 配置验证会检查：
// - 必需字段是否存在
// - 数值是否在有效范围内
// - 枚举值是否有效
// - 依赖关系是否正确
```

### 3. 功能开关

使用功能开关来控制功能的启用/禁用：

```typescript
// 在发布新功能时，可以先设置为 false
VITE_FEATURE_NEW_FEATURE=false

// 在功能稳定后，设置为 true
VITE_FEATURE_NEW_FEATURE=true
```

### 4. 环境隔离

为不同环境使用不同的配置文件：

```
.env.development    # 开发环境
.env.staging        # 预发布环境
.env.production     # 生产环境
.env.test          # 测试环境
```

### 5. 配置文档

- 保持配置文档的更新
- 为每个配置项提供清晰的说明
- 包含示例值和有效范围

## 故障排除

### 配置未生效

1. 检查环境变量名是否正确（必须以 `VITE_` 开头）
2. 重启开发服务器
3. 检查 `.env` 文件是否在正确的位置
4. 检查配置值的格式是否正确

### 配置验证失败

查看控制台日志，环境配置服务会输出详细的验证错误信息。

### 功能未启用

检查相关的功能开关是否设置为 `true`。

## 相关文件

- `.env.example` - 环境配置模板
- `src/lib/config/EnvConfig.ts` - 环境配置服务
- `src/lib/config/ConfigService.ts` - 应用配置服务
- `src/lib/config/index.ts` - 配置模块导出

## 更多信息

- [Vite 环境变量文档](https://vitejs.dev/guide/env-and-mode.html)
- [Tauri 配置文档](https://tauri.app/v1/api/config/)