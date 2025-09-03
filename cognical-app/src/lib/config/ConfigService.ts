import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
// import { Store } from '@tauri-apps/plugin-store';
// 暂时注释掉 Store 导入，使用 localStorage 作为备选方案
import { canUseTauri } from '../utils';
import { createComponentLogger } from '../logging';
import { serviceLocator } from '../services/ServiceLocator';

// 应用配置接口
export interface AppConfig {
  // 外观设置
  theme: 'light' | 'dark' | 'system';
  fontSize: 'small' | 'medium' | 'large';
  language: 'zh-CN' | 'en-US';
  
  // 通知设置
  notificationsEnabled: boolean;
  reminderTime: number; // 提前多少分钟提醒
  soundEnabled: boolean;
  
  // 隐私设置
  collectAnonymousStats: boolean;
  autoCheckUpdates: boolean;
  
  // 其他设置
  startWithSystem: boolean;
  minimizeToTray: boolean;
  
  // 数据库相关设置
  lastBackupDate?: string;
  lastImportDate?: string;
  lastDataClearDate?: string;
  lastDatabaseTestDate?: string;
  lastDataMigrationDate?: string;
}

// 默认配置
export const defaultConfig: AppConfig = {
  theme: 'light',
  fontSize: 'medium',
  language: 'zh-CN',
  notificationsEnabled: true,
  reminderTime: 15,
  soundEnabled: true,
  collectAnonymousStats: false,
  autoCheckUpdates: true,
  startWithSystem: false,
  minimizeToTray: true
};

/**
 * 配置服务类 - 负责管理应用配置
 * 支持Tauri环境和浏览器环境
 */
class ConfigService {
  private store: any | null = null;
  private config: AppConfig = { ...defaultConfig };
  private readonly CONFIG_KEY = 'app_config';
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private logger = createComponentLogger('ConfigService');
  
  constructor() {
    this.initPromise = this.init();
  }
  
  /**
   * 初始化配置服务
   * 从存储中加载配置，如果没有则使用默认配置
   */
  async init(): Promise<void> {
    if (this.isInitialized) return;
    
    try {
      if (canUseTauri()) {
        // 在Tauri环境中使用tauri-plugin-store
        try {
          // this.store = new Store('.settings.dat');
          // 暂时使用 localStorage 作为备选方案
          this.store = null;
          const storedConfig = await this.store.get(this.CONFIG_KEY);
          
          if (storedConfig) {
            // 验证配置完整性，确保所有必要字段都存在
            this.config = this.validateConfig(storedConfig);
          }
        } catch (e) {
          console.error('Tauri存储初始化失败:', e);
          // 如果Tauri存储初始化失败，回退到使用localStorage
          this.loadFromLocalStorage();
        }
      } else {
        // 在浏览器环境中使用localStorage
        this.loadFromLocalStorage();
      }
      
      this.isInitialized = true;
      console.log('配置服务初始化完成:', this.config);
      
      // 应用初始配置
      this.applyTheme(this.config.theme);
      this.applyFontSize(this.config.fontSize);
    } catch (error) {
      console.error('初始化配置服务失败:', error);
      // 即使初始化失败，也确保使用默认配置
      this.config = { ...defaultConfig };
      this.isInitialized = true;
    }
  }
  
  /**
   * 从localStorage加载配置
   */
  private loadFromLocalStorage(): void {
    try {
      const storedConfig = localStorage.getItem(this.CONFIG_KEY);
      
      if (storedConfig) {
        const parsedConfig = JSON.parse(storedConfig);
        // 验证配置完整性
        this.config = this.validateConfig(parsedConfig);
      }
    } catch (e) {
      this.logger.error('从localStorage加载配置失败', { error: e });
      // 使用默认配置
      this.config = { ...defaultConfig };
    }
  }
  
  /**
   * 验证配置完整性，确保所有必要字段都存在
   * 如果缺少字段，则使用默认值填充
   */
  private validateConfig(config: Partial<AppConfig>): AppConfig {
    // 创建一个包含所有默认值的新配置对象
    const validatedConfig = { ...defaultConfig };
    
    // 遍历传入的配置，只复制有效的字段
    Object.keys(defaultConfig).forEach(key => {
      const typedKey = key as keyof AppConfig;
      if (config[typedKey] !== undefined) {
        // 类型检查
        const defaultValue = defaultConfig[typedKey];
        const configValue = config[typedKey];
        
        // 确保类型匹配
        if (typeof defaultValue === typeof configValue) {
          (validatedConfig[typedKey] as any) = configValue;
        } else {
          console.warn(`配置项 ${key} 类型不匹配，使用默认值`);
        }
      }
    });
    
    return validatedConfig;
  }
  
  /**
   * 获取完整配置
   * 如果配置服务尚未初始化，则等待初始化完成
   */
  async getConfig(): Promise<AppConfig> {
    if (!this.isInitialized) {
      await this.initPromise;
    }
    return { ...this.config };
  }
  
  /**
   * 更新配置
   * @param newConfig 要更新的配置项
   * @returns 更新后的完整配置
   */
  async updateConfig(newConfig: Partial<AppConfig>): Promise<AppConfig> {
    if (!this.isInitialized) {
      await this.initPromise;
    }
    
    // 验证新配置项
    const validatedNewConfig: Partial<AppConfig> = {};
    Object.keys(newConfig).forEach(key => {
      const typedKey = key as keyof AppConfig;
      if (typedKey in defaultConfig) {
        const defaultValue = defaultConfig[typedKey];
        const newValue = newConfig[typedKey];
        
        // 确保类型匹配
        if (typeof defaultValue === typeof newValue) {
          (validatedNewConfig[typedKey] as any) = newValue;
        } else {
          console.warn(`配置项 ${key} 类型不匹配，已忽略`);
        }
      } else {
        console.warn(`未知配置项 ${key}，已忽略`);
      }
    });
    
    // 更新配置
    this.config = { ...this.config, ...validatedNewConfig };
    
    try {
      // 保存配置
      await this.saveConfig();
      
      // 应用配置变更
      if (validatedNewConfig.theme) {
        this.applyTheme(validatedNewConfig.theme);
      }
      
      if (validatedNewConfig.fontSize) {
        this.applyFontSize(validatedNewConfig.fontSize);
      }
      
      if (validatedNewConfig.startWithSystem !== undefined && canUseTauri()) {
        await this.setAutoLaunch(validatedNewConfig.startWithSystem);
      }
      
      console.log('配置已更新:', this.config);
    } catch (error) {
      console.error('更新配置失败:', error);
      // 配置更新失败时抛出异常，让调用者知道
      throw new Error(`更新配置失败: ${error instanceof Error ? error.message : String(error)}`);
    }
    
    return { ...this.config };
  }
  
  /**
   * 保存配置到存储
   */
  private async saveConfig(): Promise<void> {
    try {
      if (canUseTauri() && this.store) {
        await this.store.set(this.CONFIG_KEY, this.config);
        await this.store.save();
      } else {
        localStorage.setItem(this.CONFIG_KEY, JSON.stringify(this.config));
      }
    } catch (error) {
      console.error('保存配置失败:', error);
      throw error;
    }
  }
  
  /**
   * 重置配置为默认值
   */
  async resetConfig(): Promise<AppConfig> {
    this.config = { ...defaultConfig };
    
    try {
      // 保存默认配置
      await this.saveConfig();
      
      // 应用默认配置
      this.applyTheme(this.config.theme);
      this.applyFontSize(this.config.fontSize);
      
      console.log('配置已重置为默认值');
    } catch (error) {
      console.error('重置配置失败:', error);
      throw new Error(`重置配置失败: ${error instanceof Error ? error.message : String(error)}`);
    }
    
    return { ...this.config };
  }
  
  /**
   * 应用主题
   * @param theme 主题类型
   */
  private applyTheme(theme: 'light' | 'dark' | 'system') {
    try {
      const root = document.documentElement;
      
      if (theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', prefersDark);
        
        // 移除之前的监听器（如果有）
        try {
          const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
          const listener = (e: MediaQueryListEvent) => {
            root.classList.toggle('dark', e.matches);
          };
          
          // 移除所有旧的监听器
          mediaQuery.removeEventListener('change', listener);
          
          // 添加新的监听器
          mediaQuery.addEventListener('change', listener);
        } catch (e) {
          console.warn('无法监听系统主题变化:', e);
        }
      } else {
        root.classList.toggle('dark', theme === 'dark');
      }
    } catch (error) {
      console.error('应用主题失败:', error);
    }
  }
  
  /**
   * 应用字体大小
   * @param size 字体大小
   */
  private applyFontSize(size: 'small' | 'medium' | 'large') {
    try {
      const root = document.documentElement;
      
      // 移除所有字体大小类
      root.classList.remove('text-size-small', 'text-size-medium', 'text-size-large');
      
      // 添加选定的字体大小类
      root.classList.add(`text-size-${size}`);
    } catch (error) {
      console.error('应用字体大小失败:', error);
    }
  }
  
  /**
   * 设置开机自启动（仅Tauri环境）
   * @param enabled 是否启用
   */
  private async setAutoLaunch(enabled: boolean): Promise<void> {
    if (!canUseTauri()) return;
    
    return await serviceLocator.getErrorHandler().handleTauriCommand(
      () => invoke('plugin:autostart|enable', { enabled }),
      {
        fallback: () => undefined,
        retryCount: 2,
        retryDelay: 500
      }
    );
  }
}

// 导出类和单例实例
export { ConfigService };
export const configService = new ConfigService();