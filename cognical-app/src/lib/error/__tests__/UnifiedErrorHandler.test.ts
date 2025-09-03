import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { UnifiedErrorHandler } from '../UnifiedErrorHandler';
import { ErrorType, ErrorSeverity } from '../ErrorTypes';

// 模拟logger
vi.mock('../../logging/Logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

describe('UnifiedErrorHandler', () => {
  let errorHandler: UnifiedErrorHandler;
  let consoleErrorSpy: any;
  let consoleWarnSpy: any;

  beforeEach(() => {
    // 重置单例实例
    (UnifiedErrorHandler as any).instance = undefined;
    errorHandler = UnifiedErrorHandler.getInstance();
    
    // 模拟console方法
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    
    // 清理错误历史
    errorHandler.clearErrorHistory();
  });

  afterEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy.mockRestore();
    consoleWarnSpy.mockRestore();
  });

  describe('单例模式', () => {
    it('应该返回同一个实例', () => {
      const instance1 = UnifiedErrorHandler.getInstance();
      const instance2 = UnifiedErrorHandler.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('应该接受配置参数', () => {
      const config = { enableToast: false, maxErrorHistory: 50 };
      const instance = UnifiedErrorHandler.getInstance(config);
      expect(instance).toBeInstanceOf(UnifiedErrorHandler);
    });
  });

  describe('错误处理', () => {
    it('应该处理标准Error对象', async () => {
      const error = new Error('测试错误');
      const result = await errorHandler.handleError(error);
      
      expect(result.handled).toBe(true);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('测试错误');
      expect(result.error?.type).toBe(ErrorType.UNKNOWN);
    });

    it('应该处理字符串错误', async () => {
      const result = await errorHandler.handleError('字符串错误');
      
      expect(result.handled).toBe(true);
      expect(result.error?.message).toBe('字符串错误');
    });

    it('应该正确分析网络错误类型', async () => {
      const networkError = new Error('fetch failed');
      const result = await errorHandler.handleError(networkError);
      
      expect(result.error?.type).toBe(ErrorType.NETWORK);
    });

    it('应该正确分析数据库错误类型', async () => {
      const dbError = new Error('database connection failed');
      const result = await errorHandler.handleError(dbError);
      
      expect(result.error?.type).toBe(ErrorType.DATABASE);
    });

    it('应该包含上下文信息', async () => {
      const error = new Error('测试错误');
      const context = {
        component: 'TestComponent',
        action: 'testAction',
        additionalContext: { userId: '123' }
      };
      
      const result = await errorHandler.handleError(error, context);
      
      expect(result.error?.component).toBe('TestComponent');
      expect(result.error?.action).toBe('testAction');
      expect(result.error?.context?.userId).toBe('123');
    });
  });

  describe('异步错误处理', () => {
    it('应该处理成功的异步操作', async () => {
      const successOperation = async () => 'success';
      const result = await errorHandler.handleAsyncError(successOperation);
      
      expect(result).toBe('success');
    });

    it('应该处理失败的异步操作', async () => {
      const failOperation = async () => {
        throw new Error('异步操作失败');
      };
      
      const result = await errorHandler.handleAsyncError(failOperation, {
        component: 'AsyncTest',
        maxRetries: 1
      });
      
      expect(result).toBeNull();
    });

    it('应该支持重试机制', async () => {
      let attemptCount = 0;
      const retryOperation = async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('需要重试');
        }
        return 'success after retry';
      };
      
      const result = await errorHandler.handleAsyncError(retryOperation, {
        maxRetries: 3
      });
      
      expect(result).toBe('success after retry');
      expect(attemptCount).toBe(3);
    });

    it('应该支持fallback函数', async () => {
      const failOperation = async () => {
        throw new Error('操作失败');
      };
      
      const fallback = async () => 'fallback result';
      
      const result = await errorHandler.handleAsyncError(failOperation, {
        fallback,
        maxRetries: 1
      });
      
      expect(result).toBe('fallback result');
    });
  });

  describe('错误统计', () => {
    it('应该记录错误统计信息', async () => {
      await errorHandler.handleError(new Error('错误1'));
      await errorHandler.handleError(new Error('fetch failed'));
      await errorHandler.handleError(new Error('database error'));
      
      const stats = errorHandler.getErrorStats();
      
      expect(stats.total).toBe(3);
      expect(stats.byType[ErrorType.NETWORK]).toBe(1);
      expect(stats.byType[ErrorType.DATABASE]).toBe(1);
      expect(stats.byType[ErrorType.UNKNOWN]).toBe(1);
    });

    it('应该限制错误历史记录数量', async () => {
      errorHandler.updateConfig({ maxErrorHistory: 2 });
      
      await errorHandler.handleError(new Error('错误1'));
      await errorHandler.handleError(new Error('错误2'));
      await errorHandler.handleError(new Error('错误3'));
      
      const stats = errorHandler.getErrorStats();
      expect(stats.recent.length).toBe(2);
    });
  });

  describe('配置管理', () => {
    it('应该支持配置更新', () => {
      const newConfig = {
        enableToast: false,
        enableRetry: false,
        maxErrorHistory: 50
      };
      
      errorHandler.updateConfig(newConfig);
      
      // 验证配置是否生效（通过行为验证）
      expect(() => errorHandler.updateConfig(newConfig)).not.toThrow();
    });
  });

  describe('恢复策略', () => {
    it('应该支持注册恢复策略', () => {
      const strategy = {
        name: 'test-strategy',
        description: '测试恢复策略',
        canApply: () => true,
        execute: vi.fn().mockResolvedValue('recovered'),
        priority: 1
      };
      
      expect(() => errorHandler.registerRecoveryStrategy(strategy)).not.toThrow();
    });
  });

  describe('Toast服务集成', () => {
    it('应该支持设置Toast服务', () => {
      const mockToastService = {
        toast: vi.fn()
      };
      
      expect(() => errorHandler.setToastService(mockToastService)).not.toThrow();
    });
  });

  describe('错误清理', () => {
    it('应该能够清理错误历史', async () => {
      await errorHandler.handleError(new Error('测试错误'));
      
      let stats = errorHandler.getErrorStats();
      expect(stats.total).toBe(1);
      
      errorHandler.clearErrorHistory();
      
      stats = errorHandler.getErrorStats();
      expect(stats.total).toBe(0);
      expect(stats.recent.length).toBe(0);
    });
  });
});