/**
 * 服务注册配置
 * 定义所有服务的工厂函数和依赖关系，解决循环依赖问题
 */

import { serviceContainer, SERVICE_KEYS, type ServiceFactory } from './ServiceContainer';
import { createComponentLogger } from '../logging';
import { loggerService, log } from '../logging';
import { unifiedEnvironmentDetector } from '../environment/UnifiedEnvironmentDetector';
import { unifiedErrorHandler } from '../error/UnifiedErrorHandler';
import { ErrorHandlerService } from './ErrorHandlerService';
import { DatabaseService } from '../db/DatabaseService';
import { configService } from '../config/ConfigService';
import { tauriNotificationService } from '../notifications/TauriNotificationService';
import { RetryService } from './RetryService';

/**
 * 注册所有应用服务
 * 必须在应用启动时调用，且在使用任何服务之前
 */
export function registerAllServices(): void {
  const logger = createComponentLogger('ServiceRegistry');
  logger.info('开始注册应用服务...');

  // 1. 注册日志服务（无依赖）
  serviceContainer.register(
    SERVICE_KEYS.LOGGER_FACTORY,
    () => {
      return {
        createLogger: (component?: string) => loggerService.getComponentLogger(component ?? 'App'),
        log,
        loggerService
      };
    },
    { singleton: true }
  );

  // 2. 注册环境服务（无依赖）
  serviceContainer.register(
    SERVICE_KEYS.ENVIRONMENT,
    () => {
      // 使用统一环境检测器，并提供向后兼容的接口包装，避免循环依赖
      return {
        // 基础能力
        getEnvironmentInfo: () => unifiedEnvironmentDetector.getEnvironmentInfo(),
        refreshEnvironmentInfo: () => unifiedEnvironmentDetector.refreshEnvironmentInfo(),
        isTauriEnvironment: () => unifiedEnvironmentDetector.isTauriEnvironment(),
        canUseSQLite: () => unifiedEnvironmentDetector.canUseSQLite(),
        canUseNotifications: () => unifiedEnvironmentDetector.canUseNotifications(),
        isDevMode: () => unifiedEnvironmentDetector.isDevMode(),
        getPlatform: () => unifiedEnvironmentDetector.getPlatform(),
        detectTauriEnvironmentAsync: () => unifiedEnvironmentDetector.detectTauriEnvironmentAsync(),
        detectNotificationPluginAsync: () => unifiedEnvironmentDetector.detectNotificationPluginAsync(),
        // 兼容旧接口
        getEnvironmentDescription: () => {
          const info = unifiedEnvironmentDetector.getEnvironmentInfo();
          return info.isTauri ? 'Tauri桌面应用' : '网页浏览器';
        },
        checkFeatureSupport: (feature: 'sqlite' | 'notifications' | 'tauri-api') => {
          const info = unifiedEnvironmentDetector.getEnvironmentInfo();
          switch (feature) {
            case 'sqlite':
              return info.canUseSQLite;
            case 'notifications':
              return info.canUseNotifications;
            case 'tauri-api':
              return info.isTauri;
            default:
              return false;
          }
        }
      };
    },
    { singleton: true }
  );

  // 3. 注册错误处理服务（依赖日志）- 使用统一错误处理系统
  serviceContainer.register(
    SERVICE_KEYS.ERROR_HANDLER,
    (loggerFactory) => {
      // 返回统一错误处理系统的实例，保持向后兼容
      // 为了向后兼容，包装统一错误处理器
      return new ErrorHandlerService(); // 已经内部使用统一错误处理系统
    },
    { 
      dependencies: [SERVICE_KEYS.LOGGER_FACTORY],
      singleton: true 
    }
  );

  // 4. 注册数据库服务（依赖环境服务）
  serviceContainer.register(
    SERVICE_KEYS.DATABASE,
    (environmentService) => {
      return DatabaseService.getInstance();
    },
    { 
      dependencies: [SERVICE_KEYS.ENVIRONMENT],
      singleton: true 
    }
  );

  // 5. 注册配置服务（依赖环境服务）
  serviceContainer.register(
    SERVICE_KEYS.CONFIG,
    (environmentService) => {
      return configService;
    },
    { 
      dependencies: [SERVICE_KEYS.ENVIRONMENT],
      singleton: true 
    }
  );

  // 6. 注册通知服务（依赖环境服务和配置服务）
  serviceContainer.register(
    SERVICE_KEYS.NOTIFICATION,
    (environmentService, configService) => {
      return tauriNotificationService;
    },
    { 
      dependencies: [SERVICE_KEYS.ENVIRONMENT, SERVICE_KEYS.CONFIG],
      singleton: true 
    }
  );

  // 7. 注册重试服务（依赖日志）
  serviceContainer.register(
    SERVICE_KEYS.RETRY,
    (loggerFactory) => {
      return new RetryService();
    },
    { 
      dependencies: [SERVICE_KEYS.LOGGER_FACTORY],
      singleton: true 
    }
  );

  logger.info('所有服务注册完成', {
    action: 'register_services',
    metadata: {
      services: serviceContainer.getRegisteredServices().map(k => String(k)),
      dependencyGraph: serviceContainer.getDependencyGraph()
    }
  });
}

/**
 * 验证服务注册的完整性
 */
export function validateServiceRegistry(): boolean {
  const logger = createComponentLogger('ServiceRegistry');
  
  try {
    // 尝试获取所有关键服务
    const criticalServices = [
      SERVICE_KEYS.ENVIRONMENT,
      SERVICE_KEYS.DATABASE,
      SERVICE_KEYS.ERROR_HANDLER,
      SERVICE_KEYS.LOGGER_FACTORY
    ];

    for (const serviceKey of criticalServices) {
      if (!serviceContainer.has(serviceKey)) {
        logger.error(`关键服务未注册: ${String(serviceKey)}`);
        return false;
      }
    }

    // 尝试实例化所有服务（检查依赖关系）
    for (const serviceKey of criticalServices) {
      try {
        serviceContainer.get(serviceKey);
        logger.debug(`服务验证成功: ${String(serviceKey)}`);
      } catch (error) {
        logger.error(`服务验证失败: ${String(serviceKey)}`, error);
        return false;
      }
    }

    logger.info('服务注册验证通过');
    return true;
  } catch (error) {
    logger.error('服务注册验证失败', error);
    return false;
  }
}

/**
 * 获取服务依赖图的可视化表示
 */
export function getServiceDependencyVisualization(): string {
  const graph = serviceContainer.getDependencyGraph();
  const lines: string[] = ['服务依赖关系图:'];
  
  for (const [service, dependencies] of Object.entries(graph)) {
    if (dependencies.length === 0) {
      lines.push(`  ${service} (无依赖)`);
    } else {
      lines.push(`  ${service} -> [${dependencies.join(', ')}]`);
    }
  }
  
  return lines.join('\n');
}