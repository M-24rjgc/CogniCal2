/**
 * 统一配置管理器
 * 整合 EnvConfig 和 ConfigService，提供统一的配置访问接口
 */

import { EnvConfigService } from './EnvConfig';
import { ConfigService, AppConfig } from './ConfigService';
import { createComponentLogger } from '../logging';
import { getAppVersion, getAppInfo } from '../utils/version';

const logger = createComponentLogger('UnifiedConfigManager');

/**
 * 统一配置接口
 */
export interface UnifiedConfig {
  // 应用基础信息
  app: {
    name: string;
    version: string;
    displayName: string;
    env: string;
  };
  
  // 用户配置（来自 ConfigService）
  user: AppConfig;
  
  // 环境配置（来自 EnvConfig）
  env: {
    api: any;
    ai: any;
    database: any;
    notification: any;
    logging: any;
    debug: any;
    features: any;
    security: any;
    performance: any;
    theme: any;
    language: any;
    storage: any;
    backup: any;
    update: any;
    analytics: any;
    errorReporting: any;
    devTools: any;
  };
}

/**
 * 配置变更事件
 */
export interface ConfigChangeEvent {
  type: 'user' | 'env';
  key: string;
  oldValue: any;
  newValue: any;
  timestamp: number;
}

/**
 * 配置变更监听器
 */
export type ConfigChangeListener = (event: ConfigChangeEvent) => void;

/**
 * 统一配置管理器类
 */
export class UnifiedConfigManager {
  private static instance: UnifiedConfigManager;
  private envConfigService: EnvConfigService;
  private configService: ConfigService;
  private listeners: ConfigChangeListener[] = [];
  private initialized = false;

  private constructor() {
    this.envConfigService = EnvConfigService.getInstance();
    this.configService = new ConfigService();
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): UnifiedConfigManager {
    if (!UnifiedConfigManager.instance) {
      UnifiedConfigManager.instance = new UnifiedConfigManager();
    }
    return UnifiedConfigManager.instance;
  }

  /**
   * 初始化配置管理器
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      logger.info('初始化统一配置管理器...');
      
      // 环境配置服务已经在构造时初始化
      
      // 用户配置服务已经在构造时初始化
      
      this.initialized = true;
      logger.info('统一配置管理器初始化完成');
    } catch (error) {
      logger.error('统一配置管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 获取完整的统一配置
   */
  public async getUnifiedConfig(): Promise<UnifiedConfig> {
    this.ensureInitialized();
    
    const appInfo = getAppInfo();
    const userConfig = await this.configService.getConfig();
    const envConfig = this.envConfigService.getConfig();

    return {
      app: {
        name: appInfo.name,
        version: appInfo.version,
        displayName: appInfo.displayName,
        env: envConfig.app.env
      },
      user: userConfig,
      env: {
        api: envConfig.api,
        ai: envConfig.ai,
        database: envConfig.database,
        notification: envConfig.notification,
        logging: envConfig.logging,
        debug: envConfig.debug,
        features: envConfig.features,
        security: envConfig.security,
        performance: envConfig.performance,
        theme: envConfig.theme,
        language: envConfig.language,
        storage: envConfig.storage,
        backup: envConfig.backup,
        update: envConfig.update,
        analytics: envConfig.analytics,
        errorReporting: envConfig.errorReporting,
        devTools: envConfig.devTools
      }
    };
  }

  /**
   * 获取应用信息
   */
  public getAppInfo() {
    const appInfo = getAppInfo();
    const envConfig = this.envConfigService.getConfig();
    
    return {
      name: appInfo.name,
      version: appInfo.version,
      displayName: appInfo.displayName,
      env: envConfig.app.env
    };
  }

  /**
   * 获取用户配置
   */
  public async getUserConfig(): Promise<AppConfig> {
    this.ensureInitialized();
    return await this.configService.getConfig();
  }

  /**
   * 更新用户配置
   */
  public async updateUserConfig(updates: Partial<AppConfig>): Promise<boolean> {
    this.ensureInitialized();
    
    const oldConfig = await this.configService.getConfig();
    const newConfig = await this.configService.updateConfig(updates);
    
    // 触发配置变更事件
    Object.keys(updates).forEach(key => {
      this.notifyConfigChange({
        type: 'user',
        key,
        oldValue: (oldConfig as any)[key],
        newValue: (updates as any)[key],
        timestamp: Date.now()
      });
    });
    
    return true;
  }

  /**
   * 获取环境配置
   */
  public getEnvConfig() {
    this.ensureInitialized();
    return this.envConfigService.getConfig();
  }

  /**
   * 获取特定的配置值
   */
  public async getConfigValue(path: string): Promise<any> {
    const config = await this.getUnifiedConfig();
    return this.getNestedValue(config, path);
  }

  /**
   * 检查功能是否启用
   */
  public isFeatureEnabled(featureName: string): boolean {
    const envConfig = this.getEnvConfig();
    return (envConfig.features as any)[featureName] === true;
  }

  /**
   * 获取主题配置（统一处理）
   */
  public async getThemeConfig() {
    const userConfig = await this.getUserConfig();
    const envConfig = this.getEnvConfig();
    
    return {
      current: userConfig.theme,
      default: envConfig.theme.default,
      systemPreference: envConfig.theme.systemPreference
    };
  }

  /**
   * 添加配置变更监听器
   */
  public addConfigChangeListener(listener: ConfigChangeListener): void {
    this.listeners.push(listener);
  }

  /**
   * 移除配置变更监听器
   */
  public removeConfigChangeListener(listener: ConfigChangeListener): void {
    const index = this.listeners.indexOf(listener);
    if (index > -1) {
      this.listeners.splice(index, 1);
    }
  }

  /**
   * 重置用户配置
   */
  public async resetUserConfig(): Promise<boolean> {
    this.ensureInitialized();
    
    try {
      await this.configService.resetConfig();
      return true;
    } catch (error) {
      logger.error('重置用户配置失败:', error);
      return false;
    }
  }

  /**
   * 验证配置
   */
  public async validateConfig(): Promise<{ isValid: boolean; errors: string[] }> {
    const errors: string[] = [];
    
    try {
      const config = await this.getUnifiedConfig();
      
      // 验证应用信息
      if (!config.app.version) {
        errors.push('应用版本信息缺失');
      }
      
      // 验证用户配置
      if (!['light', 'dark', 'system'].includes(config.user.theme)) {
        errors.push('无效的主题配置');
      }
      
      if (!['small', 'medium', 'large'].includes(config.user.fontSize)) {
        errors.push('无效的字体大小配置');
      }
      
      // 验证环境配置
      if (!config.env.api.baseUrl) {
        errors.push('API基础URL未配置');
      }
      
    } catch (error) {
      errors.push(`配置验证失败: ${error}`);
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 确保已初始化
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('UnifiedConfigManager 尚未初始化，请先调用 initialize() 方法');
    }
  }

  /**
   * 获取嵌套对象的值
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  /**
   * 通知配置变更
   */
  private notifyConfigChange(event: ConfigChangeEvent): void {
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        logger.error('配置变更监听器执行失败:', error);
      }
    });
  }
}

// 导出单例实例
export const unifiedConfigManager = UnifiedConfigManager.getInstance();

// 导出便捷函数
export const getUnifiedConfig = async () => await unifiedConfigManager.getUnifiedConfig();
export const getUserConfig = async () => await unifiedConfigManager.getUserConfig();
export const getEnvConfig = () => unifiedConfigManager.getEnvConfig();
export const updateUserConfig = async (updates: Partial<AppConfig>) => await unifiedConfigManager.updateUserConfig(updates);
export const isFeatureEnabled = (featureName: string) => unifiedConfigManager.isFeatureEnabled(featureName);
export const getThemeConfig = async () => await unifiedConfigManager.getThemeConfig();