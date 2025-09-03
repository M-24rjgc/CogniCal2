/**
 * 统一环境检测器
 * 解决environmentService和utils中环境检测逻辑不一致的问题
 * 提供统一的、可靠的环境检测API
 */

export interface EnvironmentCapabilities {
  isTauri: boolean;
  canUseSQLite: boolean;
  canUseNotifications: boolean;
  isDevMode: boolean;
  platform: 'tauri' | 'browser';
}

export interface TauriDetails {
  hasCore: boolean;
  hasInvoke: boolean;
  hasSQLPlugin: boolean;
  hasNotificationPlugin: boolean;
  hasInternals: boolean;
}

export interface DetailedEnvironmentInfo extends EnvironmentCapabilities {
  tauriDetails: TauriDetails;
  userAgent?: string;
  hasWindow: boolean;
}

/**
 * 统一环境检测器类
 * 单例模式，确保全局一致性
 */
class UnifiedEnvironmentDetector {
  private static instance: UnifiedEnvironmentDetector;
  private _cachedInfo: DetailedEnvironmentInfo | null = null;
  private _lastDetectionTime = 0;
  private readonly CACHE_DURATION = 5000; // 5秒缓存

  private constructor() {}

  public static getInstance(): UnifiedEnvironmentDetector {
    if (!UnifiedEnvironmentDetector.instance) {
      UnifiedEnvironmentDetector.instance = new UnifiedEnvironmentDetector();
    }
    return UnifiedEnvironmentDetector.instance;
  }

  /**
   * 获取环境信息（带缓存）
   */
  public getEnvironmentInfo(): DetailedEnvironmentInfo {
    const now = Date.now();
    if (this._cachedInfo && (now - this._lastDetectionTime) < this.CACHE_DURATION) {
      return this._cachedInfo;
    }

    this._cachedInfo = this.detectEnvironment();
    this._lastDetectionTime = now;
    return this._cachedInfo;
  }

  /**
   * 强制重新检测环境
   */
  public refreshEnvironmentInfo(): DetailedEnvironmentInfo {
    this._cachedInfo = null;
    this._lastDetectionTime = 0;
    return this.getEnvironmentInfo();
  }

  /**
   * 检查是否为Tauri环境
   */
  public isTauriEnvironment(): boolean {
    return this.getEnvironmentInfo().isTauri;
  }

  /**
   * 检查是否可以使用SQLite
   */
  public canUseSQLite(): boolean {
    return this.getEnvironmentInfo().canUseSQLite;
  }

  /**
   * 检查是否可以使用通知
   */
  public canUseNotifications(): boolean {
    return this.getEnvironmentInfo().canUseNotifications;
  }

  /**
   * 检查是否为开发模式
   */
  public isDevMode(): boolean {
    return this.getEnvironmentInfo().isDevMode;
  }

  /**
   * 获取平台类型
   */
  public getPlatform(): 'tauri' | 'browser' {
    return this.getEnvironmentInfo().platform;
  }

  /**
   * 异步检测Tauri环境（通过API调用）
   */
  public async detectTauriEnvironmentAsync(): Promise<boolean> {
    try {
      // 首先检查同步检测结果
      if (this.isTauriEnvironment()) {
        return true;
      }

      // 尝试动态导入和调用Tauri API
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('parse_natural_language', { input: 'test' });
      
      // 如果成功，更新缓存信息
      if (this._cachedInfo) {
        this._cachedInfo = {
          ...this._cachedInfo,
          isTauri: true,
          canUseSQLite: true,
          canUseNotifications: true,
          platform: 'tauri',
          tauriDetails: {
            ...this._cachedInfo.tauriDetails,
            hasCore: true,
            hasInvoke: true
          }
        };
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 异步检测通知插件是否可用（Tauri v2 方式）
   */
  public async detectNotificationPluginAsync(): Promise<boolean> {
    try {
      const mod = await import('@tauri-apps/plugin-notification');
      // 试探性调用以确认可用
      const granted = await mod.isPermissionGranted().catch(() => false);
      
      // 更新缓存
      if (this._cachedInfo) {
        this._cachedInfo = {
          ...this._cachedInfo,
          canUseNotifications: true,
          tauriDetails: {
            ...this._cachedInfo.tauriDetails,
            hasNotificationPlugin: true
          }
        };
      }
      
      return granted !== undefined; // 能调用即代表插件已加载
    } catch {
      // 更新缓存
      if (this._cachedInfo) {
        this._cachedInfo = {
          ...this._cachedInfo,
          tauriDetails: {
            ...this._cachedInfo.tauriDetails,
            hasNotificationPlugin: false
          }
        };
      }
      return false;
    }
  }

  /**
   * 核心环境检测逻辑
   */
  private detectEnvironment(): DetailedEnvironmentInfo {
    const hasWindow = typeof window !== 'undefined';
    const userAgent = hasWindow ? navigator.userAgent : undefined;
    
    // 初始化Tauri详情
    const tauriDetails: TauriDetails = {
      hasCore: false,
      hasInvoke: false,
      hasSQLPlugin: false,
      hasNotificationPlugin: false,
      hasInternals: false
    };

    let isTauri = false;

    if (hasWindow) {
      // 检查传统的__TAURI__对象
      const hasTauriObject = !!window.__TAURI__;
      if (hasTauriObject) {
        try {
          const tauri = (window as any).__TAURI__;
          
          tauriDetails.hasCore = !!tauri.core;
          tauriDetails.hasInvoke = typeof tauri.core?.invoke === 'function';
          tauriDetails.hasSQLPlugin = !!(tauri.sql || tauri.plugins?.sql);
          tauriDetails.hasNotificationPlugin = !!(tauri.notification || tauri.plugins?.notification);
          
          isTauri = tauriDetails.hasCore && tauriDetails.hasInvoke;
        } catch (error) {
          console.warn('检测Tauri功能时出错:', error);
        }
      }

      // 检查Tauri内部对象
      tauriDetails.hasInternals = !!(window as any).__TAURI_INTERNALS__;
      if (tauriDetails.hasInternals && !isTauri) {
        isTauri = true;
        tauriDetails.hasCore = true;
        tauriDetails.hasInvoke = true;
      }

      // 备用检测方法
      if (!isTauri && userAgent) {
        const isTauriUA = userAgent.includes('Tauri') || 
                         userAgent.includes('tauri://') ||
                         // 检查WebView特征（Tauri使用WebView）
                         (userAgent.includes('Chrome') && 
                          !userAgent.includes('Edg') && 
                          !(window as any).chrome);
        
        const hasTauriAPI = typeof (window as any).__TAURI_INVOKE__ === 'function' ||
                           typeof (window as any).ipc !== 'undefined';
        
        if (isTauriUA || hasTauriAPI) {
          isTauri = true;
          tauriDetails.hasCore = true;
          tauriDetails.hasInvoke = true;
        }
      }
    }

    // 检测开发模式
    const isDevMode = import.meta.env?.DEV || 
                     process.env.NODE_ENV === 'development' ||
                     (hasWindow && window.location.hostname === 'localhost');

    // 构建环境信息
    const environmentInfo: DetailedEnvironmentInfo = {
      isTauri,
      canUseSQLite: isTauri, // SQLite只在Tauri环境下可用
      canUseNotifications: isTauri || (hasWindow && 'Notification' in window),
      isDevMode,
      platform: isTauri ? 'tauri' : 'browser',
      tauriDetails,
      userAgent,
      hasWindow
    };

    // 开发模式下输出详细信息
    if (isDevMode) {
      console.group('🔍 统一环境检测结果');
      console.log('平台:', environmentInfo.platform);
      console.log('Tauri环境:', environmentInfo.isTauri);
      console.log('SQLite支持:', environmentInfo.canUseSQLite);
      console.log('通知支持:', environmentInfo.canUseNotifications);
      console.log('Tauri详情:', tauriDetails);
      console.log('用户代理:', userAgent);
      console.groupEnd();
    }

    return environmentInfo;
  }

  /**
   * 获取简化的环境能力信息
   */
  public getCapabilities(): EnvironmentCapabilities {
    const info = this.getEnvironmentInfo();
    return {
      isTauri: info.isTauri,
      canUseSQLite: info.canUseSQLite,
      canUseNotifications: info.canUseNotifications,
      isDevMode: info.isDevMode,
      platform: info.platform
    };
  }

  /**
   * 清除缓存（用于测试）
   */
  public clearCache(): void {
    this._cachedInfo = null;
    this._lastDetectionTime = 0;
  }
}

// 导出单例实例
export const unifiedEnvironmentDetector = UnifiedEnvironmentDetector.getInstance();

// 导出便捷函数
export const isTauriEnvironment = () => unifiedEnvironmentDetector.isTauriEnvironment();
export const canUseSQLite = () => unifiedEnvironmentDetector.canUseSQLite();
export const canUseNotifications = () => unifiedEnvironmentDetector.canUseNotifications();
export const isDevMode = () => unifiedEnvironmentDetector.isDevMode();
export const getPlatform = () => unifiedEnvironmentDetector.getPlatform();
export const getEnvironmentInfo = () => unifiedEnvironmentDetector.getEnvironmentInfo();
export const getEnvironmentCapabilities = () => unifiedEnvironmentDetector.getCapabilities();