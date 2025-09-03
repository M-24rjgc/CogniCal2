/**
 * 环境检测服务
 * 统一管理所有的环境检测逻辑，确保在整个应用中保持一致性
 * 现在委托给UnifiedEnvironmentDetector来确保一致性
 * 已移除对ServiceLocator的循环依赖
 */
import { 
  unifiedEnvironmentDetector, 
  type DetailedEnvironmentInfo,
  type EnvironmentCapabilities 
} from './UnifiedEnvironmentDetector';
import { createComponentLogger } from '../logging';

// 保持向后兼容的接口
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
  private constructor() {}

  public static getInstance(): EnvironmentService {
    if (!EnvironmentService._instance) {
      EnvironmentService._instance = new EnvironmentService();
    }
    return EnvironmentService._instance;
  }

  /**
   * 获取环境信息（委托给统一检测器）
   */
  getEnvironmentInfo(): EnvironmentInfo {
    const detailedInfo = unifiedEnvironmentDetector.getEnvironmentInfo();
    return this.convertToLegacyFormat(detailedInfo);
  }

  /**
   * 强制重新检测环境
   */
  refreshEnvironmentInfo(): EnvironmentInfo {
    const detailedInfo = unifiedEnvironmentDetector.refreshEnvironmentInfo();
    return this.convertToLegacyFormat(detailedInfo);
  }

  /**
   * 将详细环境信息转换为旧格式（向后兼容）
   */
  private convertToLegacyFormat(detailedInfo: DetailedEnvironmentInfo): EnvironmentInfo {
    return {
      isTauri: detailedInfo.isTauri,
      canUseSQLite: detailedInfo.canUseSQLite,
      canUseNotifications: detailedInfo.canUseNotifications,
      isDevMode: detailedInfo.isDevMode,
      tauriDetails: {
        hasCore: detailedInfo.tauriDetails.hasCore,
        hasInvoke: detailedInfo.tauriDetails.hasInvoke,
        hasSQLPlugin: detailedInfo.tauriDetails.hasSQLPlugin,
        hasNotificationPlugin: detailedInfo.tauriDetails.hasNotificationPlugin
      }
    };
  }

  /**
   * 异步检测Tauri环境（委托给统一检测器）
   */
  async detectTauriEnvironmentAsync(): Promise<boolean> {
    return await unifiedEnvironmentDetector.detectTauriEnvironmentAsync();
  }

  /**
   * 异步检测通知插件是否可用（委托给统一检测器）
   * @deprecated 使用 unifiedEnvironmentDetector.detectNotificationPluginAsync() 代替
   */
  async detectNotificationPluginAsync(): Promise<boolean> {
    // 委托给统一检测器处理
    return await unifiedEnvironmentDetector.detectNotificationPluginAsync();
  }

  // 移除了私有的detectEnvironment方法，现在委托给UnifiedEnvironmentDetector

  /**
   * 快捷方法：检查是否为Tauri环境（委托给统一检测器）
   */
  isTauriEnvironment(): boolean {
    return unifiedEnvironmentDetector.isTauriEnvironment();
  }

  /**
   * 快捷方法：检查是否可以使用SQLite（委托给统一检测器）
   */
  canUseSQLite(): boolean {
    return unifiedEnvironmentDetector.canUseSQLite();
  }

  /**
   * 快捷方法：检查是否可以使用通知（委托给统一检测器）
   */
  canUseNotifications(): boolean {
    return unifiedEnvironmentDetector.canUseNotifications();
  }

  /**
   * 快捷方法：检查是否为开发模式（委托给统一检测器）
   */
  isDevMode(): boolean {
    return unifiedEnvironmentDetector.isDevMode();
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

// 导出便捷函数（向后兼容，现在直接使用统一检测器）
export const canUseTauri = () => unifiedEnvironmentDetector.isTauriEnvironment();
export const canUseSQLite = () => unifiedEnvironmentDetector.canUseSQLite();
export const canUseNotifications = () => unifiedEnvironmentDetector.canUseNotifications();
