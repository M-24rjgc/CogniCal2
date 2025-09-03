/**
 * 依赖注入容器
 * 解决ServiceLocator的循环依赖问题，提供类型安全的服务管理
 */

export type ServiceFactory<T = any> = (...deps: any[]) => T;
export type ServiceKey = string | symbol;

export interface ServiceDefinition<T = any> {
  factory: ServiceFactory<T>;
  dependencies?: ServiceKey[];
  singleton?: boolean;
  instance?: T;
}

export interface IServiceContainer {
  register<T>(key: ServiceKey, factory: ServiceFactory<T>, options?: {
    dependencies?: ServiceKey[];
    singleton?: boolean;
  }): void;
  get<T>(key: ServiceKey): T;
  has(key: ServiceKey): boolean;
  clear(): void;
}

/**
 * 依赖注入容器实现
 * 支持单例模式、依赖解析、循环依赖检测
 */
export class ServiceContainer implements IServiceContainer {
  private services = new Map<ServiceKey, ServiceDefinition>();
  private resolving = new Set<ServiceKey>();
  private logger?: any;

  constructor() {
    // 延迟初始化logger，避免循环依赖
    this.initLogger();
  }

  private async initLogger() {
    try {
      const { createComponentLogger } = await import('../logging');
      this.logger = createComponentLogger('ServiceContainer');
    } catch (error) {
      console.warn('ServiceContainer: 无法初始化logger', error);
    }
  }

  /**
   * 注册服务
   */
  register<T>(
    key: ServiceKey,
    factory: ServiceFactory<T>,
    options: {
      dependencies?: ServiceKey[];
      singleton?: boolean;
    } = {}
  ): void {
    const { dependencies = [], singleton = true } = options;

    if (this.services.has(key)) {
      this.logger?.warn(`服务 ${String(key)} 已存在，将被覆盖`);
    }

    this.services.set(key, {
      factory,
      dependencies,
      singleton,
      instance: undefined
    });

    this.logger?.debug(`注册服务: ${String(key)}`, {
      dependencies: dependencies.map(d => String(d)),
      singleton
    });
  }

  /**
   * 获取服务实例
   */
  get<T>(key: ServiceKey): T {
    const definition = this.services.get(key);
    if (!definition) {
      throw new Error(`服务 ${String(key)} 未注册`);
    }

    // 检查循环依赖
    if (this.resolving.has(key)) {
      const chain = Array.from(this.resolving).map(k => String(k)).join(' -> ');
      throw new Error(`检测到循环依赖: ${chain} -> ${String(key)}`);
    }

    // 如果是单例且已创建，直接返回
    if (definition.singleton && definition.instance) {
      return definition.instance;
    }

    // 开始解析
    this.resolving.add(key);

    try {
      // 解析依赖
      const dependencies = definition.dependencies?.map(depKey => this.get(depKey)) || [];
      
      // 创建实例
      const instance = definition.factory(...dependencies);
      
      // 如果是单例，缓存实例
      if (definition.singleton) {
        definition.instance = instance;
      }

      this.logger?.debug(`创建服务实例: ${String(key)}`);
      return instance;
    } finally {
      this.resolving.delete(key);
    }
  }

  /**
   * 检查服务是否已注册
   */
  has(key: ServiceKey): boolean {
    return this.services.has(key);
  }

  /**
   * 清空所有服务
   */
  clear(): void {
    this.services.clear();
    this.resolving.clear();
    this.logger?.debug('清空所有服务');
  }

  /**
   * 获取所有已注册的服务键
   */
  getRegisteredServices(): ServiceKey[] {
    return Array.from(this.services.keys());
  }

  /**
   * 获取服务依赖图（用于调试）
   */
  getDependencyGraph(): Record<string, string[]> {
    const graph: Record<string, string[]> = {};
    
    for (const [key, definition] of this.services) {
      graph[String(key)] = definition.dependencies?.map(d => String(d)) || [];
    }
    
    return graph;
  }
}

// 服务键常量
export const SERVICE_KEYS = {
  ENVIRONMENT: Symbol('environment'),
  DATABASE: Symbol('database'),
  ERROR_HANDLER: Symbol('errorHandler'),
  LOGGER_FACTORY: Symbol('loggerFactory'),
  CONFIG: Symbol('config'),
  NOTIFICATION: Symbol('notification'),
  RETRY: Symbol('retry')
} as const;

// 全局容器实例
export const serviceContainer = new ServiceContainer();

// 类型安全的服务获取器
export function getService<T>(key: ServiceKey): T {
  return serviceContainer.get<T>(key);
}

// 便捷的服务注册函数
export function registerService<T>(
  key: ServiceKey,
  factory: ServiceFactory<T>,
  options?: {
    dependencies?: ServiceKey[];
    singleton?: boolean;
  }
): void {
  serviceContainer.register(key, factory, options);
}