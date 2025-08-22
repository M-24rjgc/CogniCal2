/**
 * 测试工具类
 * 提供应用测试所需的工具函数和模拟数据
 */

import { Task, TaskStatus, TaskPriority } from '../../types/Task';

/**
 * 生成测试任务数据
 */
export class TestDataGenerator {
  static generateTask(overrides: Partial<Task> = {}): Task {
    const now = new Date();
    const id = Math.floor(Math.random() * 10000);
    
    return {
      id,
      title: `测试任务 ${id}`,
      description: `这是一个测试任务的描述内容 ${id}`,
      status: 'pending' as TaskStatus,
      priority: 'medium' as TaskPriority,
      category: '工作',
      tags: ['测试', '开发'],
      dueDate: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(), // 明天
      estimatedTime: 60, // 1小时
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      ...overrides
    };
  }

  static generateTasks(count: number): Task[] {
    return Array.from({ length: count }, (_, index) => 
      this.generateTask({
        id: index + 1,
        title: `测试任务 ${index + 1}`,
        status: (['pending', 'in-progress', 'completed'] as TaskStatus[])[index % 3],
        priority: (['low', 'medium', 'high'] as TaskPriority[])[index % 3],
        category: ['工作', '学习', '生活'][index % 3]
      })
    );
  }

  static generateOverdueTasks(count: number): Task[] {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    
    return Array.from({ length: count }, (_, index) => 
      this.generateTask({
        id: 1000 + index,
        title: `逾期任务 ${index + 1}`,
        status: 'pending',
        dueDate: yesterday.toISOString()
      })
    );
  }

  static generateCompletedTasks(count: number): Task[] {
    const now = new Date();
    
    return Array.from({ length: count }, (_, index) => 
      this.generateTask({
        id: 2000 + index,
        title: `已完成任务 ${index + 1}`,
        status: 'completed',
        completedAt: now.toISOString()
      })
    );
  }
}

/**
 * 测试断言工具
 */
export class TestAssertions {
  static assertTaskValid(task: Task): void {
    if (!task.id || task.id <= 0) {
      throw new Error('任务ID无效');
    }
    
    if (!task.title || task.title.trim().length === 0) {
      throw new Error('任务标题不能为空');
    }
    
    if (!['pending', 'in-progress', 'completed', 'cancelled'].includes(task.status)) {
      throw new Error('任务状态无效');
    }
    
    if (!['low', 'medium', 'high'].includes(task.priority)) {
      throw new Error('任务优先级无效');
    }
    
    if (!task.createdAt || !task.updatedAt) {
      throw new Error('任务时间戳缺失');
    }
    
    if (task.dueDate && new Date(task.dueDate).toString() === 'Invalid Date') {
      throw new Error('任务截止日期格式无效');
    }
  }

  static assertTasksEqual(task1: Task, task2: Task): void {
    const keys: (keyof Task)[] = [
      'id', 'title', 'description', 'status', 'priority', 
      'category', 'dueDate', 'estimatedTime'
    ];
    
    for (const key of keys) {
      if (task1[key] !== task2[key]) {
        throw new Error(`任务字段 ${key} 不匹配: ${task1[key]} !== ${task2[key]}`);
      }
    }
  }

  static assertArrayNotEmpty<T>(array: T[], message: string = '数组不能为空'): void {
    if (!Array.isArray(array) || array.length === 0) {
      throw new Error(message);
    }
  }

  static assertNumberInRange(value: number, min: number, max: number, message?: string): void {
    if (value < min || value > max) {
      throw new Error(message || `数值 ${value} 不在范围 [${min}, ${max}] 内`);
    }
  }
}

/**
 * 性能测试工具
 */
export class PerformanceTestUtils {
  static async measureExecutionTime<T>(
    name: string, 
    fn: () => Promise<T> | T
  ): Promise<{ result: T; duration: number }> {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    const duration = end - start;
    
    console.log(`⏱️ ${name}: ${duration.toFixed(2)}ms`);
    
    return { result, duration };
  }

  static async measureMemoryUsage<T>(
    name: string,
    fn: () => Promise<T> | T
  ): Promise<{ result: T; memoryDelta: number }> {
    // 强制垃圾回收（如果可用）
    if (global.gc) {
      global.gc();
    }
    
    const beforeMemory = this.getMemoryUsage();
    const result = await fn();
    const afterMemory = this.getMemoryUsage();
    
    const memoryDelta = afterMemory - beforeMemory;
    console.log(`🧠 ${name}: ${(memoryDelta / 1024 / 1024).toFixed(2)}MB`);
    
    return { result, memoryDelta };
  }

  private static getMemoryUsage(): number {
    if ('memory' in performance) {
      return (performance as any).memory.usedJSHeapSize;
    }
    return 0;
  }

  static createLoadTest(
    name: string,
    fn: () => Promise<void> | void,
    iterations: number = 100
  ): () => Promise<void> {
    return async () => {
      console.log(`🚀 开始负载测试: ${name} (${iterations} 次迭代)`);
      
      const times: number[] = [];
      let errors = 0;
      
      for (let i = 0; i < iterations; i++) {
        try {
          const { duration } = await this.measureExecutionTime(`${name}-${i}`, fn);
          times.push(duration);
        } catch (error) {
          errors++;
          console.error(`❌ 迭代 ${i} 失败:`, error);
        }
      }
      
      if (times.length > 0) {
        const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
        const minTime = Math.min(...times);
        const maxTime = Math.max(...times);
        
        console.log(`📊 负载测试结果 - ${name}:`);
        console.log(`   平均时间: ${avgTime.toFixed(2)}ms`);
        console.log(`   最短时间: ${minTime.toFixed(2)}ms`);
        console.log(`   最长时间: ${maxTime.toFixed(2)}ms`);
        console.log(`   成功率: ${((iterations - errors) / iterations * 100).toFixed(2)}%`);
      }
    };
  }
}

/**
 * 模拟工具
 */
export class MockUtils {
  static mockLocalStorage(): Storage {
    const store: Record<string, string> = {};
    
    return {
      getItem: (key: string) => store[key] || null,
      setItem: (key: string, value: string) => { store[key] = value; },
      removeItem: (key: string) => { delete store[key]; },
      clear: () => { Object.keys(store).forEach(key => delete store[key]); },
      key: (index: number) => Object.keys(store)[index] || null,
      length: Object.keys(store).length
    };
  }

  static mockConsole(): Console {
    return {
      ...console,
      log: () => {},
      error: () => {},
      warn: () => {},
      info: () => {}
    };
  }

  static mockPerformance(): Performance {
    let now = 0;
    
    return {
      ...performance,
      now: () => now++,
      memory: {
        usedJSHeapSize: 1024 * 1024 * 10, // 10MB
        totalJSHeapSize: 1024 * 1024 * 50, // 50MB
        jsHeapSizeLimit: 1024 * 1024 * 100 // 100MB
      }
    } as any;
  }

  static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * 测试环境检测
 */
export class TestEnvironment {
  static isTestEnvironment(): boolean {
    return process.env.NODE_ENV === 'test' || 
           typeof (globalThis as any).jest !== 'undefined' ||
           typeof (globalThis as any).it !== 'undefined';
  }

  static isBrowserEnvironment(): boolean {
    return typeof window !== 'undefined' && typeof document !== 'undefined';
  }

  static isTauriEnvironment(): boolean {
    return typeof window !== 'undefined' && 
           typeof (window as any).__TAURI__ !== 'undefined';
  }

  static getEnvironmentInfo(): {
    isTest: boolean;
    isBrowser: boolean;
    isTauri: boolean;
    userAgent?: string;
    platform?: string;
  } {
    return {
      isTest: this.isTestEnvironment(),
      isBrowser: this.isBrowserEnvironment(),
      isTauri: this.isTauriEnvironment(),
      userAgent: this.isBrowserEnvironment() ? navigator.userAgent : undefined,
      platform: this.isBrowserEnvironment() ? navigator.platform : undefined
    };
  }
}