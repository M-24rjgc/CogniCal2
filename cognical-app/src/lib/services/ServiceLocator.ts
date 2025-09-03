/**
 * 服务定位器兼容层
 * 保持向后兼容性，内部使用新的ServiceContainer
 * 解决循环依赖问题
 */

import { serviceContainer, SERVICE_KEYS } from './ServiceContainer';
import { createComponentLogger } from '../logging';
import { environmentService } from '../environment/EnvironmentService';
import { DatabaseService } from '../db/DatabaseService';
import { errorHandlerService } from './ErrorHandlerService';
import { log } from '../logging';
import { loggerService } from '../logging/LoggerService';

// 服务定位器对外暴露的能力（保持原有接口）
export interface IServiceLocator {
  // 环境服务（单例）
  getEnvironment: () => any;
  // 数据库服务（懒加载单例）
  getDatabase: () => any;
  // 错误处理服务（单例）
  getErrorHandler: () => any;
  // 日志工厂与默认日志器
  getLogger: (component?: string) => ReturnType<typeof createComponentLogger>;
  log: any;
  // 日志服务
  getLoggerService: () => any;
}

/**
 * 兼容性服务定位器实现
 * 内部委托给ServiceContainer，保持API兼容性
 */
export const serviceLocator: IServiceLocator = {
  getEnvironment: () => {
    try {
      return serviceContainer.get(SERVICE_KEYS.ENVIRONMENT);
    } catch (error) {
      // 如果服务容器未初始化，回退到直接导入
      console.warn('ServiceContainer未初始化，回退到直接导入environmentService');
      return environmentService;
    }
  },

  getDatabase: () => {
    try {
      return serviceContainer.get(SERVICE_KEYS.DATABASE);
    } catch (error) {
      // 回退到直接获取DatabaseService实例
      console.warn('ServiceContainer未初始化，回退到直接获取DatabaseService');
      return DatabaseService.getInstance();
    }
  },

  getErrorHandler: () => {
    try {
      // 返回已迁移到统一错误处理系统的 ErrorHandlerService
      return serviceContainer.get(SERVICE_KEYS.ERROR_HANDLER);
    } catch (error) {
      // 回退到直接导入（已迁移到统一错误处理系统）
      console.warn('ServiceContainer未初始化，回退到直接导入errorHandlerService');
      return errorHandlerService;
    }
  },

  getLogger: (component?: string) => {
    try {
      const loggerFactory = serviceContainer.get(SERVICE_KEYS.LOGGER_FACTORY) as {
        createLogger: (component?: string) => ReturnType<typeof createComponentLogger>;
        log: any;
        loggerService: any;
      };
      return loggerFactory.createLogger(component ?? 'App');
    } catch (error) {
      // 回退到直接创建
      return createComponentLogger(component ?? 'App');
    }
  },

  get log() {
    try {
      const loggerFactory = serviceContainer.get(SERVICE_KEYS.LOGGER_FACTORY) as {
        createLogger: (component?: string) => ReturnType<typeof createComponentLogger>;
        log: any;
        loggerService: any;
      };
      return loggerFactory.log;
    } catch (error) {
      // 回退到直接导入
      return log;
    }
  },

  getLoggerService: () => {
    try {
      const loggerFactory = serviceContainer.get(SERVICE_KEYS.LOGGER_FACTORY) as {
        createLogger: (component?: string) => ReturnType<typeof createComponentLogger>;
        log: any;
        loggerService: any;
      };
      return loggerFactory.loggerService;
    } catch (error) {
      // 回退到直接导入
      return loggerService;
    }
  }
};

/**
 * 检查ServiceContainer是否已正确初始化
 */
export function isServiceContainerInitialized(): boolean {
  try {
    return serviceContainer.has(SERVICE_KEYS.ENVIRONMENT) &&
           serviceContainer.has(SERVICE_KEYS.DATABASE) &&
           serviceContainer.has(SERVICE_KEYS.ERROR_HANDLER) &&
           serviceContainer.has(SERVICE_KEYS.LOGGER_FACTORY);
  } catch (error) {
    return false;
  }
}

/**
 * 获取服务容器状态信息（用于调试）
 */
export function getServiceLocatorStatus(): {
  containerInitialized: boolean;
  registeredServices: string[];
  dependencyGraph: Record<string, string[]>;
} {
  const containerInitialized = isServiceContainerInitialized();
  
  return {
    containerInitialized,
    registeredServices: containerInitialized 
      ? serviceContainer.getRegisteredServices().map(k => String(k))
      : [],
    dependencyGraph: containerInitialized 
      ? serviceContainer.getDependencyGraph()
      : {}
  };
}