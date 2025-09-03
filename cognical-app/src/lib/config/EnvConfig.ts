/**
 * 环境配置管理服务
 * 统一管理应用的环境变量和配置
 */

import { createComponentLogger, LogLevel } from '../logging';
import { getAppVersion } from '../utils/version';

const logger = createComponentLogger('EnvConfig');

// 环境类型
export type Environment = 'development' | 'production' | 'test';

// 存储类型
export type StorageType = 'auto' | 'sqlite' | 'localStorage';

// 更新渠道
export type UpdateChannel = 'stable' | 'beta' | 'alpha';

// 环境配置接口
export interface EnvConfig {
  // 应用环境
  app: {
    env: Environment;
    name: string;
    version: string;
  };

  // API 配置
  api: {
    baseUrl: string;
    timeout: number;
  };

  // AI 服务配置
  ai: {
    serviceUrl: string;
    apiKey: string;
    model: string;
    maxTokens: number;
  };

  // 数据库配置
  database: {
    name: string;
    version: number;
  };

  // 通知配置
  notification: {
    enabled: boolean;
    soundEnabled: boolean;
  };

  // 日志配置
  logging: {
    level: LogLevel;
    fileEnabled: boolean;
    consoleEnabled: boolean;
  };

  // 调试配置
  debug: {
    mode: boolean;
    performance: boolean;
  };

  // 功能开关
  features: {
    aiAssistant: boolean;
    smartSuggestions: boolean;
    advancedSearch: boolean;
    analytics: boolean;
  };

  // 安全配置
  security: {
    cspEnabled: boolean;
    httpsOnly: boolean;
  };

  // 性能配置
  performance: {
    cacheEnabled: boolean;
    lazyLoading: boolean;
  };

  // 主题配置
  theme: {
    default: string;
    systemPreference: boolean;
  };

  // 语言配置
  language: {
    default: string;
    autoDetect: boolean;
  };

  // 存储配置
  storage: {
    type: StorageType;
    encryption: boolean;
  };

  // 备份配置
  backup: {
    enabled: boolean;
    interval: number;
    maxFiles: number;
  };

  // 更新配置
  update: {
    autoCheck: boolean;
    channel: UpdateChannel;
  };

  // 分析配置
  analytics: {
    enabled: boolean;
    trackingId: string;
  };

  // 错误报告
  errorReporting: {
    enabled: boolean;
    dsn: string;
  };

  // 开发工具
  devTools: {
    enabled: boolean;
    mockData: boolean;
  };
}

/**
 * 环境配置管理类
 */
export class EnvConfigService {
  private static instance: EnvConfigService;
  private config: EnvConfig;

  private constructor() {
    this.config = this.loadConfig();
    this.validateConfig();
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): EnvConfigService {
    if (!EnvConfigService.instance) {
      EnvConfigService.instance = new EnvConfigService();
    }
    return EnvConfigService.instance;
  }

  /**
   * 加载环境配置
   */
  private loadConfig(): EnvConfig {
    try {
      return {
        app: {
          env: this.getEnvVar('VITE_APP_ENV', 'development') as Environment,
          name: this.getEnvVar('VITE_APP_NAME', 'CogniCal'),
          version: this.getEnvVar('VITE_APP_VERSION', getAppVersion()),
        },
        api: {
          baseUrl: this.getEnvVar('VITE_API_BASE_URL', 'http://localhost:3000'),
          timeout: parseInt(this.getEnvVar('VITE_API_TIMEOUT', '10000')),
        },
        ai: {
          serviceUrl: this.getEnvVar('VITE_AI_SERVICE_URL', 'https://api.openai.com/v1'),
          apiKey: this.getEnvVar('VITE_AI_API_KEY', ''),
          model: this.getEnvVar('VITE_AI_MODEL', 'gpt-3.5-turbo'),
          maxTokens: parseInt(this.getEnvVar('VITE_AI_MAX_TOKENS', '2000')),
        },
        database: {
          name: this.getEnvVar('VITE_DB_NAME', 'cognical.db'),
          version: parseInt(this.getEnvVar('VITE_DB_VERSION', '1')),
        },
        notification: {
          enabled: this.getBooleanEnvVar('VITE_NOTIFICATION_ENABLED', true),
          soundEnabled: this.getBooleanEnvVar('VITE_NOTIFICATION_SOUND_ENABLED', true),
        },
        logging: {
          level: this.getEnvVar('VITE_LOG_LEVEL', 'info') as LogLevel,
          fileEnabled: this.getBooleanEnvVar('VITE_LOG_FILE_ENABLED', true),
          consoleEnabled: this.getBooleanEnvVar('VITE_LOG_CONSOLE_ENABLED', true),
        },
        debug: {
          mode: this.getBooleanEnvVar('VITE_DEBUG_MODE', false),
          performance: this.getBooleanEnvVar('VITE_DEBUG_PERFORMANCE', false),
        },
        features: {
          aiAssistant: this.getBooleanEnvVar('VITE_FEATURE_AI_ASSISTANT', true),
          smartSuggestions: this.getBooleanEnvVar('VITE_FEATURE_SMART_SUGGESTIONS', true),
          advancedSearch: this.getBooleanEnvVar('VITE_FEATURE_ADVANCED_SEARCH', true),
          analytics: this.getBooleanEnvVar('VITE_FEATURE_ANALYTICS', false),
        },
        security: {
          cspEnabled: this.getBooleanEnvVar('VITE_SECURITY_CSP_ENABLED', true),
          httpsOnly: this.getBooleanEnvVar('VITE_SECURITY_HTTPS_ONLY', false),
        },
        performance: {
          cacheEnabled: this.getBooleanEnvVar('VITE_PERFORMANCE_CACHE_ENABLED', true),
          lazyLoading: this.getBooleanEnvVar('VITE_PERFORMANCE_LAZY_LOADING', true),
        },
        theme: {
          default: this.getEnvVar('VITE_DEFAULT_THEME', 'light'),
          systemPreference: this.getBooleanEnvVar('VITE_THEME_SYSTEM_PREFERENCE', true),
        },
        language: {
          default: this.getEnvVar('VITE_DEFAULT_LANGUAGE', 'zh-CN'),
          autoDetect: this.getBooleanEnvVar('VITE_LANGUAGE_AUTO_DETECT', true),
        },
        storage: {
          type: this.getEnvVar('VITE_STORAGE_TYPE', 'auto') as StorageType,
          encryption: this.getBooleanEnvVar('VITE_STORAGE_ENCRYPTION', false),
        },
        backup: {
          enabled: this.getBooleanEnvVar('VITE_BACKUP_ENABLED', true),
          interval: parseInt(this.getEnvVar('VITE_BACKUP_INTERVAL', '24')),
          maxFiles: parseInt(this.getEnvVar('VITE_BACKUP_MAX_FILES', '7')),
        },
        update: {
          autoCheck: this.getBooleanEnvVar('VITE_AUTO_UPDATE_CHECK', true),
          channel: this.getEnvVar('VITE_UPDATE_CHANNEL', 'stable') as UpdateChannel,
        },
        analytics: {
          enabled: this.getBooleanEnvVar('VITE_ANALYTICS_ENABLED', false),
          trackingId: this.getEnvVar('VITE_ANALYTICS_TRACKING_ID', ''),
        },
        errorReporting: {
          enabled: this.getBooleanEnvVar('VITE_ERROR_REPORTING_ENABLED', false),
          dsn: this.getEnvVar('VITE_ERROR_REPORTING_DSN', ''),
        },
        devTools: {
          enabled: this.getBooleanEnvVar('VITE_DEV_TOOLS_ENABLED', false),
          mockData: this.getBooleanEnvVar('VITE_DEV_MOCK_DATA', false),
        },
      };
    } catch (error) {
      logger.error('加载环境配置失败', { error });
      return this.getDefaultConfig();
    }
  }

  /**
   * 获取环境变量
   */
  private getEnvVar(key: string, defaultValue: string): string {
    return import.meta.env[key] || defaultValue;
  }

  /**
   * 获取布尔类型环境变量
   */
  private getBooleanEnvVar(key: string, defaultValue: boolean): boolean {
    const value = import.meta.env[key];
    if (value === undefined) return defaultValue;
    return value === 'true' || value === '1';
  }

  /**
   * 获取默认配置
   */
  private getDefaultConfig(): EnvConfig {
    return {
      app: {
        env: 'development',
        name: 'CogniCal',
        version: getAppVersion(),
      },
      api: {
        baseUrl: 'http://localhost:3000',
        timeout: 10000,
      },
      ai: {
        serviceUrl: 'https://api.openai.com/v1',
        apiKey: '',
        model: 'gpt-3.5-turbo',
        maxTokens: 2000,
      },
      database: {
        name: 'cognical.db',
        version: 1,
      },
      notification: {
        enabled: true,
        soundEnabled: true,
      },
      logging: {
        level: LogLevel.INFO,
        fileEnabled: true,
        consoleEnabled: true,
      },
      debug: {
        mode: false,
        performance: false,
      },
      features: {
        aiAssistant: true,
        smartSuggestions: true,
        advancedSearch: true,
        analytics: false,
      },
      security: {
        cspEnabled: true,
        httpsOnly: false,
      },
      performance: {
        cacheEnabled: true,
        lazyLoading: true,
      },
      theme: {
        default: 'light',
        systemPreference: true,
      },
      language: {
        default: 'zh-CN',
        autoDetect: true,
      },
      storage: {
        type: 'auto',
        encryption: false,
      },
      backup: {
        enabled: true,
        interval: 24,
        maxFiles: 7,
      },
      update: {
        autoCheck: true,
        channel: 'stable',
      },
      analytics: {
        enabled: false,
        trackingId: '',
      },
      errorReporting: {
        enabled: false,
        dsn: '',
      },
      devTools: {
        enabled: false,
        mockData: false,
      },
    };
  }

  /**
   * 验证配置
   */
  private validateConfig(): void {
    const errors: string[] = [];

    // 验证必需的配置
    if (!this.config.app.name) {
      errors.push('应用名称不能为空');
    }

    if (!this.config.app.version) {
      errors.push('应用版本不能为空');
    }

    if (this.config.api.timeout <= 0) {
      errors.push('API超时时间必须大于0');
    }

    if (this.config.ai.maxTokens <= 0) {
      errors.push('AI最大令牌数必须大于0');
    }

    if (this.config.database.version <= 0) {
      errors.push('数据库版本必须大于0');
    }

    if (this.config.backup.interval <= 0) {
      errors.push('备份间隔必须大于0');
    }

    if (this.config.backup.maxFiles <= 0) {
      errors.push('最大备份文件数必须大于0');
    }

    // 验证枚举值
    const validEnvs: Environment[] = ['development', 'production', 'test'];
    if (!validEnvs.includes(this.config.app.env)) {
      errors.push(`无效的环境类型: ${this.config.app.env}`);
    }

    const validLogLevels: LogLevel[] = [LogLevel.ERROR, LogLevel.WARN, LogLevel.INFO, LogLevel.DEBUG];
    if (!validLogLevels.includes(this.config.logging.level)) {
      errors.push(`无效的日志级别: ${this.config.logging.level}`);
    }

    const validStorageTypes: StorageType[] = ['auto', 'sqlite', 'localStorage'];
    if (!validStorageTypes.includes(this.config.storage.type)) {
      errors.push(`无效的存储类型: ${this.config.storage.type}`);
    }

    const validUpdateChannels: UpdateChannel[] = ['stable', 'beta', 'alpha'];
    if (!validUpdateChannels.includes(this.config.update.channel)) {
      errors.push(`无效的更新渠道: ${this.config.update.channel}`);
    }

    if (errors.length > 0) {
      logger.warn('环境配置验证发现问题', { metadata: { errors } });
    } else {
      logger.info('环境配置验证通过');
    }
  }

  /**
   * 获取完整配置
   */
  public getConfig(): EnvConfig {
    return { ...this.config };
  }

  /**
   * 获取应用配置
   */
  public getAppConfig() {
    return { ...this.config.app };
  }

  /**
   * 获取API配置
   */
  public getApiConfig() {
    return { ...this.config.api };
  }

  /**
   * 获取AI配置
   */
  public getAiConfig() {
    return { ...this.config.ai };
  }

  /**
   * 获取数据库配置
   */
  public getDatabaseConfig() {
    return { ...this.config.database };
  }

  /**
   * 获取通知配置
   */
  public getNotificationConfig() {
    return { ...this.config.notification };
  }

  /**
   * 获取日志配置
   */
  public getLoggingConfig() {
    return { ...this.config.logging };
  }

  /**
   * 获取调试配置
   */
  public getDebugConfig() {
    return { ...this.config.debug };
  }

  /**
   * 获取功能开关配置
   */
  public getFeaturesConfig() {
    return { ...this.config.features };
  }

  /**
   * 获取安全配置
   */
  public getSecurityConfig() {
    return { ...this.config.security };
  }

  /**
   * 获取性能配置
   */
  public getPerformanceConfig() {
    return { ...this.config.performance };
  }

  /**
   * 获取主题配置
   */
  public getThemeConfig() {
    return { ...this.config.theme };
  }

  /**
   * 获取语言配置
   */
  public getLanguageConfig() {
    return { ...this.config.language };
  }

  /**
   * 获取存储配置
   */
  public getStorageConfig() {
    return { ...this.config.storage };
  }

  /**
   * 获取备份配置
   */
  public getBackupConfig() {
    return { ...this.config.backup };
  }

  /**
   * 获取更新配置
   */
  public getUpdateConfig() {
    return { ...this.config.update };
  }

  /**
   * 获取分析配置
   */
  public getAnalyticsConfig() {
    return { ...this.config.analytics };
  }

  /**
   * 获取错误报告配置
   */
  public getErrorReportingConfig() {
    return { ...this.config.errorReporting };
  }

  /**
   * 获取开发工具配置
   */
  public getDevToolsConfig() {
    return { ...this.config.devTools };
  }

  /**
   * 检查功能是否启用
   */
  public isFeatureEnabled(feature: keyof EnvConfig['features']): boolean {
    return this.config.features[feature];
  }

  /**
   * 检查是否为开发环境
   */
  public isDevelopment(): boolean {
    return this.config.app.env === 'development';
  }

  /**
   * 检查是否为生产环境
   */
  public isProduction(): boolean {
    return this.config.app.env === 'production';
  }

  /**
   * 检查是否为测试环境
   */
  public isTest(): boolean {
    return this.config.app.env === 'test';
  }

  /**
   * 检查调试模式是否启用
   */
  public isDebugMode(): boolean {
    return this.config.debug.mode;
  }

  /**
   * 检查性能调试是否启用
   */
  public isPerformanceDebugEnabled(): boolean {
    return this.config.debug.performance;
  }

  /**
   * 获取配置摘要（用于日志记录）
   */
  public getConfigSummary(): Record<string, any> {
    return {
      environment: this.config.app.env,
      version: this.config.app.version,
      debugMode: this.config.debug.mode,
      logLevel: this.config.logging.level,
      storageType: this.config.storage.type,
      featuresEnabled: Object.entries(this.config.features)
        .filter(([, enabled]) => enabled)
        .map(([feature]) => feature),
    };
  }
}

// 导出单例实例
export const envConfig = EnvConfigService.getInstance();

// 导出便捷方法
export const {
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
} = envConfig;