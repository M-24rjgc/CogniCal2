/**
 * 配置模块统一导出
 */

// 导出统一配置管理器（推荐使用）
export {
  UnifiedConfigManager,
  unifiedConfigManager,
  getUnifiedConfig,
  getUserConfig,
  getEnvConfig,
  updateUserConfig,
  isFeatureEnabled as unifiedIsFeatureEnabled,
  getThemeConfig as unifiedGetThemeConfig
} from './UnifiedConfigManager';
export type {
  UnifiedConfig,
  ConfigChangeEvent,
  ConfigChangeListener
} from './UnifiedConfigManager';

// 导出配置服务（向后兼容）
export { configService } from './ConfigService';
export type { AppConfig } from './ConfigService';

// 导出环境配置
export {
  EnvConfigService,
  envConfig,
  getConfig,
  getAppConfig,
  getApiConfig,
  getAiConfig,
  getDatabaseConfig,
  getNotificationConfig,
  getLoggingConfig,
  getDebugConfig,
  getFeaturesConfig,
  getSecurityConfig,
  getPerformanceConfig,
  getThemeConfig,
  getLanguageConfig,
  getStorageConfig,
  getBackupConfig,
  getUpdateConfig,
  getAnalyticsConfig,
  getErrorReportingConfig,
  getDevToolsConfig,
  isFeatureEnabled,
  isDevelopment,
  isProduction,
  isTest,
  isDebugMode,
  isPerformanceDebugEnabled,
  getConfigSummary,
} from './EnvConfig';

export type {
  EnvConfig,
  Environment,
  StorageType,
  UpdateChannel,
} from './EnvConfig';