/**
 * 环境检测服务
 * 统一管理所有的环境检测逻辑，确保在整个应用中保持一致性
 */
import { ErrorHandlerService } from '../../services/ErrorHandlerService';

export interface EnvironmentInfo {
  isTauri: boolean;
  canUseSQLite: boolean;
  canUseNotifications: boolean;
  isDevMode: boolean;
  tauriDetails: {
    hasCore: boolean;
    hasInvoke: boolean;
    hasSQLPlugin: boolean;
    hasNotificationPlugin: boolean;
  };
}

export class EnvironmentService {
  private static _instance: EnvironmentService;
  private _environmentInfo: EnvironmentInfo | null = null;

  private constructor() {}

  static getInstance(): EnvironmentService {
    if (!EnvironmentService._instance) {
      EnvironmentService._instance = new EnvironmentService();
    }
    return EnvironmentService._instance;
  }

  /**
   * 获取环境信息（带缓存）
   */
  getEnvironmentInfo(): EnvironmentInfo {
    if (!this._environmentInfo) {
      this._environmentInfo = this.detectEnvironment();
    }
    return this._environmentInfo;
  }

  /**
   * 强制重新检测环境
   */
  refreshEnvironmentInfo(): EnvironmentInfo {
    this._environmentInfo = this.detectEnvironment();
    return this._environmentInfo;
  }

  /**
   * 异步检测Tauri环境（通过API调用）
   */
  async detectTauriEnvironmentAsync(): Promise<boolean> {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      
      const result = await ErrorHandlerService.handleTauriCommand(
        () => invoke('parse_natural_language', { input: 'test' }),
        {
          showNotification: false,
          logError: true,
          retryCount: 1,
          retryDelay: 100
        }
      );
      
      if (result !== null && this._environmentInfo) {
        this._environmentInfo = {
          ...this._environmentInfo,
          isTauri: true,
          canUseSQLite: true,
          canUseNotifications: true,
          tauriDetails: {
            ...this._environmentInfo.tauriDetails,
            hasCore: true,
            hasInvoke: true
          }
        };
      }
      return result !== null;
    } catch {
      return false;
    }
  }

  /**
   * 异步检测通知插件是否可用（Tauri v2 方式）
   * 成功动态导入并调用API则视为存在
   */
  async detectNotificationPluginAsync(): Promise<boolean> {
    try {
      const mod = await import('@tauri-apps/plugin-notification');
      // 试探性调用以确认可用
      const granted = await mod.isPermissionGranted().catch(() => false);
      if (this._environmentInfo) {
        this._environmentInfo = {
          ...this._environmentInfo,
          canUseNotifications: true,
          tauriDetails: {
            ...this._environmentInfo.tauriDetails,
            hasNotificationPlugin: true
          }
        };
      }
      return granted !== undefined; // 能调用即代表插件已加载
    } catch {
      if (this._environmentInfo) {
        this._environmentInfo = {
          ...this._environmentInfo,
          tauriDetails: {
            ...this._environmentInfo.tauriDetails,
            hasNotificationPlugin: false
          }
        };
      }
      return false;
    }
  }

  /**
   * 检测当前运行环境
   */
  private detectEnvironment(): EnvironmentInfo {
    // 基本检查
    const hasWindow = typeof window !== "undefined";
    const hasTauriObject = hasWindow && !!window.__TAURI__;

    let tauriDetails = {
      hasCore: false,
      hasInvoke: false,
      hasSQLPlugin: false,
      hasNotificationPlugin: false,
    };

    let isTauri = false;

    // 首先检查传统的__TAURI__对象
    if (hasTauriObject) {
      try {
        const tauri = (window as any).__TAURI__;

        // 检测核心功能
        tauriDetails.hasCore = !!tauri.core;
        tauriDetails.hasInvoke = typeof tauri.core?.invoke === "function";

        // 检测SQL插件
        tauriDetails.hasSQLPlugin = !!(tauri.sql || tauri.plugins?.sql);

        // 检测通知插件
        tauriDetails.hasNotificationPlugin = !!(
          tauri.notification || tauri.plugins?.notification
        );

        // 如果有核心功能，就认为是Tauri环境
        isTauri = tauriDetails.hasCore && tauriDetails.hasInvoke;
      } catch (error) {
        console.warn("检测Tauri功能时出错:", error);
      }
    }

    // 如果没有检测到__TAURI__对象，尝试其他方法检测Tauri环境
    if (!isTauri && hasWindow) {
      try {
        // 检查用户代理字符串中是否包含Tauri特征
        const userAgent = navigator.userAgent;
        const isTauriUA = userAgent.includes('Tauri') || 
                         userAgent.includes('tauri://') ||
                         // 检查是否在WebView中运行（Tauri使用WebView）
                         (userAgent.includes('Chrome') && !userAgent.includes('Edg') && !(window as any).chrome) ||
                         // 检查是否有Tauri特有的全局变量
                         !!(window as any).__TAURI_INTERNALS__;

        // 尝试检测Tauri API是否可用（同步检测）
        const hasTauriAPI = typeof (window as any).__TAURI_INVOKE__ === 'function' ||
                           typeof (window as any).ipc !== 'undefined';

        if (isTauriUA || hasTauriAPI) {
          isTauri = true;
          tauriDetails.hasCore = true;
          tauriDetails.hasInvoke = true;
        }
      } catch (error) {
        console.warn("备用Tauri检测失败:", error);
      }
    }

    const isDevMode =
      import.meta.env?.DEV || process.env.NODE_ENV === "development";

    const environmentInfo: EnvironmentInfo = {
      isTauri,
      canUseSQLite: isTauri,
      // 先根据大环境给出初值；Tauri 下后续用 detectNotificationPluginAsync 精确刷新
      canUseNotifications: isTauri || (hasWindow && "Notification" in window),
      isDevMode,
      tauriDetails,
    };

    // 输出详细的环境信息（仅在开发模式下）
    if (isDevMode) {
      console.group("🔍 环境检测结果");
      console.log("运行环境:", isTauri ? "Tauri桌面应用" : "网页浏览器");
      console.log("基本检查:", {
        hasWindow,
        hasTauriObject,
        userAgent: hasWindow ? navigator.userAgent : "N/A",
      });
      console.log("Tauri功能检测:", tauriDetails);
      console.log("功能支持:", {
        SQLite: environmentInfo.canUseSQLite,
        通知: environmentInfo.canUseNotifications,
      });
      console.groupEnd();
    }

    return environmentInfo;
  }

  /**
   * 快捷方法：检查是否为Tauri环境
   */
  isTauriEnvironment(): boolean {
    return this.getEnvironmentInfo().isTauri;
  }

  /**
   * 快捷方法：检查是否可以使用SQLite
   */
  canUseSQLite(): boolean {
    return this.getEnvironmentInfo().canUseSQLite;
  }

  /**
   * 快捷方法：检查是否可以使用通知
   */
  canUseNotifications(): boolean {
    return this.getEnvironmentInfo().canUseNotifications;
  }

  /**
   * 快捷方法：检查是否为开发模式
   */
  isDevMode(): boolean {
    return this.getEnvironmentInfo().isDevMode;
  }

  /**
   * 获取环境描述字符串
   */
  getEnvironmentDescription(): string {
    const info = this.getEnvironmentInfo();
    if (info.isTauri) {
      return "Tauri桌面应用";
    } else {
      return "网页浏览器";
    }
  }

  /**
   * 检查特定功能是否可用
   */
  checkFeatureSupport(
    feature: "sqlite" | "notifications" | "tauri-api"
  ): boolean {
    const info = this.getEnvironmentInfo();

    switch (feature) {
      case "sqlite":
        return info.canUseSQLite;
      case "notifications":
        return info.canUseNotifications;
      case "tauri-api":
        return info.isTauri;
      default:
        return false;
    }
  }
}

// 导出单例实例
export const environmentService = EnvironmentService.getInstance();

// 导出便捷函数（向后兼容）
export const canUseTauri = () => environmentService.isTauriEnvironment();
export const canUseSQLite = () => environmentService.canUseSQLite();
export const canUseNotifications = () =>
  environmentService.canUseNotifications();
