/**
 * 综合测试套件
 * 提供应用各个模块的测试用例
 */

import {
  TestDataGenerator,
  TestAssertions,
  PerformanceTestUtils,
} from "./TestUtils";
import { unifiedErrorHandler as errorHandler } from "../error/UnifiedErrorHandler";
import { ErrorType, ErrorSeverity } from "../error/ErrorTypes";
import { taskCache, searchCache, statsCache } from "../cache/TaskCache";
import { performanceMonitor } from "../performance/PerformanceMonitor";
import { Task } from "../../types/Task";

export interface TestResult {
  name: string;
  passed: boolean;
  duration: number;
  error?: string;
  details?: any;
}

export interface TestSuiteResult {
  suiteName: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  duration: number;
  results: TestResult[];
}

export class TestSuite {
  private results: TestResult[] = [];

  constructor(private suiteName: string) {}

  /**
   * 运行单个测试
   */
  async runTest(
    name: string,
    testFn: () => Promise<void> | void
  ): Promise<TestResult> {
    console.log(`🧪 运行测试: ${name}`);

    const start = performance.now();
    let passed = false;
    let error: string | undefined;
    let details: any;

    try {
      await testFn();
      passed = true;
      console.log(`✅ ${name} - 通过`);
    } catch (e) {
      passed = false;
      error = e instanceof Error ? e.message : String(e);
      console.error(`❌ ${name} - 失败: ${error}`);
    }

    const duration = performance.now() - start;

    const result: TestResult = {
      name,
      passed,
      duration,
      error,
      details,
    };

    this.results.push(result);
    return result;
  }

  /**
   * 获取测试套件结果
   */
  getResults(): TestSuiteResult {
    const totalTests = this.results.length;
    const passedTests = this.results.filter((r) => r.passed).length;
    const failedTests = totalTests - passedTests;
    const duration = this.results.reduce((sum, r) => sum + r.duration, 0);

    return {
      suiteName: this.suiteName,
      totalTests,
      passedTests,
      failedTests,
      duration,
      results: [...this.results],
    };
  }

  /**
   * 清理测试结果
   */
  clear(): void {
    this.results = [];
  }
}

/**
 * 任务管理测试套件
 */
export class TaskManagementTestSuite extends TestSuite {
  constructor() {
    super("任务管理测试");
  }

  async runAllTests(): Promise<TestSuiteResult> {
    // 测试任务创建
    await this.runTest("任务创建测试", async () => {
      const task = TestDataGenerator.generateTask({
        title: "测试任务创建",
        description: "这是一个测试任务",
      });

      TestAssertions.assertTaskValid(task);

      if (task.title !== "测试任务创建") {
        throw new Error("任务标题不匹配");
      }
    });

    // 测试任务验证
    await this.runTest("任务验证测试", async () => {
      const validTask = TestDataGenerator.generateTask();
      TestAssertions.assertTaskValid(validTask);

      // 测试无效任务
      try {
        const invalidTask = { ...validTask, id: 0 };
        TestAssertions.assertTaskValid(invalidTask as Task);
        throw new Error("应该抛出验证错误");
      } catch (error) {
        if (!(error as Error).message.includes("任务ID无效")) {
          throw error;
        }
      }
    });

    // 测试批量任务生成
    await this.runTest("批量任务生成测试", async () => {
      const tasks = TestDataGenerator.generateTasks(10);
      TestAssertions.assertArrayNotEmpty(tasks, "任务数组不能为空");

      if (tasks.length !== 10) {
        throw new Error(`期望生成10个任务，实际生成${tasks.length}个`);
      }

      tasks.forEach((task) => TestAssertions.assertTaskValid(task));
    });

    // 测试逾期任务
    await this.runTest("逾期任务测试", async () => {
      const overdueTasks = TestDataGenerator.generateOverdueTasks(5);
      TestAssertions.assertArrayNotEmpty(overdueTasks);

      overdueTasks.forEach((task) => {
        if (!task.dueDate || new Date(task.dueDate) >= new Date()) {
          throw new Error("逾期任务的截止日期应该在过去");
        }
      });
    });

    return this.getResults();
  }
}

/**
 * 缓存系统测试套件
 */
export class CacheTestSuite extends TestSuite {
  constructor() {
    super("缓存系统测试");
  }

  async runAllTests(): Promise<TestSuiteResult> {
    // 测试基本缓存操作
    await this.runTest("基本缓存操作测试", async () => {
      const key = "test-key";
      const data = { message: "测试数据" };

      // 设置缓存
      taskCache.set(key, data);

      // 获取缓存
      const cached = taskCache.get(key);
      if (!cached || (cached as any).message !== (data as any).message) {
        throw new Error("缓存数据不匹配");
      }

      // 检查缓存存在
      if (!taskCache.has(key)) {
        throw new Error("缓存应该存在");
      }

      // 删除缓存
      taskCache.delete(key);
      if (taskCache.has(key)) {
        throw new Error("缓存应该已被删除");
      }
    });

    // 测试缓存统计
    await this.runTest("缓存统计测试", async () => {
      taskCache.clear();

      // 添加一些测试数据
      for (let i = 0; i < 5; i++) {
        taskCache.set(`test-${i}`, { value: i });
      }

      const stats = taskCache.getStats();
      if (stats.size !== 5) {
        throw new Error(`期望缓存大小为5，实际为${stats.size}`);
      }

      taskCache.clear();
    });

    return this.getResults();
  }
}

/**
 * 错误处理测试套件
 */
export class ErrorHandlingTestSuite extends TestSuite {
  constructor() {
    super("错误处理测试");
  }

  async runAllTests(): Promise<TestSuiteResult> {
    // 测试错误创建和处理
    await this.runTest("错误处理测试", async () => {
      const originalStats = errorHandler.getErrorStats();
      const originalErrorCount = originalStats.total;

      // 创建一个测试错误
      const error = new Error("测试错误");
      const result = await errorHandler.handleError(error, {
        component: "TestSuite",
        action: "errorHandlingTest",
        additionalContext: {
          type: ErrorType.SYSTEM,
          severity: ErrorSeverity.MEDIUM,
          testContext: true,
        },
      });

      if (!result.error || !result.error.id || !result.error.timestamp) {
        throw new Error("错误对象缺少必要字段");
      }

      if (result.error.type !== ErrorType.SYSTEM) {
        throw new Error("错误类型不匹配");
      }

      const newErrorCount = errorHandler.getErrorHistory().length;
      if (newErrorCount !== originalErrorCount + 1) {
        throw new Error("错误历史记录未正确更新");
      }
    });

    // 测试异步错误处理
    await this.runTest("异步错误处理测试", async () => {
      const originalStats = errorHandler.getErrorStats();
      const originalErrorCount = originalStats.total;

      // 测试成功的异步操作
      const successResult = await errorHandler.safeExecute(
        async () => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          return "成功结果";
        },
        {
          component: "TestSuite",
          action: "successTest",
        }
      );

      if (successResult !== "成功结果") {
        throw new Error("异步操作结果不正确");
      }

      // 测试失败的异步操作
      try {
        await errorHandler.safeExecute(
          async () => {
            throw new Error("异步操作失败");
          },
          {
            component: "TestSuite",
            action: "failTest",
          }
        );
        throw new Error("应该抛出错误");
      } catch (error) {
        // 预期的错误
      }

      const newErrorCount = errorHandler.getErrorHistory().length;
      if (newErrorCount !== originalErrorCount + 1) {
        throw new Error("异步错误未正确记录");
      }
    });

    // 测试错误统计
    await this.runTest("错误统计测试", async () => {
      errorHandler.clearErrorHistory();

      // 创建不同类型的错误
      await errorHandler.handleError(new Error("网络错误"), {
        component: "ErrorHandlingTestSuite",
        action: "network error test",
      });
      await errorHandler.handleError(new Error("数据库错误"), {
        component: "ErrorHandlingTestSuite",
        action: "database error test",
      });
      await errorHandler.handleError(new Error("验证错误"), {
        component: "ErrorHandlingTestSuite",
        action: "validation error test",
      });

      const stats = errorHandler.getErrorStats();

      if (stats.total !== 3) {
        throw new Error(`期望总错误数为3，实际为${stats.total}`);
      }

      if (stats.byType[ErrorType.NETWORK] !== 1) {
        throw new Error("网络错误统计不正确");
      }

      if (stats.bySeverity[ErrorSeverity.HIGH] !== 1) {
        throw new Error("高严重性错误统计不正确");
      }
    });

    return this.getResults();
  }
}

/**
 * 性能测试套件
 */
export class PerformanceTestSuite extends TestSuite {
  constructor() {
    super("性能测试");
  }

  async runAllTests(): Promise<TestSuiteResult> {
    // 测试性能监控
    await this.runTest("性能监控测试", async () => {
      const testOperation = () => {
        // 模拟一些计算
        let sum = 0;
        for (let i = 0; i < 1000; i++) {
          sum += i;
        }
        return sum;
      };

      const result = performanceMonitor.measureTime("测试操作", testOperation);

      if (result !== 499500) {
        // 0+1+2+...+999 = 499500
        throw new Error("测试操作结果不正确");
      }
    });

    // 测试内存监控
    await this.runTest("内存监控测试", async () => {
      performanceMonitor.monitorMemory();

      const report = performanceMonitor.getPerformanceReport();

      if (typeof report.memoryUsage !== "number") {
        throw new Error("内存使用率应该是数字");
      }
    });

    // 测试渲染监控
    await this.runTest("渲染监控测试", async () => {
      // 先清理之前的数据，确保测试环境干净
      performanceMonitor.configure({ sampleRate: 1.0 }); // 确保100%采样

      // 记录一个渲染时间
      performanceMonitor.monitorRender("TestComponent", 15.5);

      // 等待一小段时间确保数据被记录
      await new Promise((resolve) => setTimeout(resolve, 10));

      const report = performanceMonitor.getPerformanceReport();

      if (report.averageRenderTime <= 0) {
        throw new Error("平均渲染时间应该大于0");
      }
    });

    return this.getResults();
  }
}

/**
 * 集成测试套件
 */
export class IntegrationTestSuite extends TestSuite {
  constructor() {
    super("集成测试");
  }

  async runAllTests(): Promise<TestSuiteResult> {
    // 测试任务存储和缓存集成
    await this.runTest("任务存储缓存集成测试", async () => {
      const task = TestDataGenerator.generateTask({
        title: "集成测试任务",
      });

      // 模拟缓存任务
      const cacheKey = `task:${task.id}`;
      taskCache.set(cacheKey, task);

      // 从缓存获取任务
      const cachedTask = taskCache.get(cacheKey);

      if (!cachedTask) {
        throw new Error("任务应该在缓存中");
      }

      TestAssertions.assertTasksEqual(task as Task, cachedTask as Task);
    });

    // 测试错误处理和性能监控集成
    await this.runTest("错误处理性能监控集成测试", async () => {
      const originalErrorCount = errorHandler.getErrorHistory().length;

      // 确保性能监控采样率为100%
      performanceMonitor.configure({ sampleRate: 1.0 });

      // 使用性能监控包装的错误操作
      await performanceMonitor.measureAsyncTime("错误操作", async () => {
        try {
          // 添加一些实际的异步操作时间
          await new Promise((resolve) => setTimeout(resolve, 5));
          throw new Error("集成测试错误");
        } catch (error) {
          await errorHandler.handleError(error as Error, {
            component: "IntegrationTestSuite",
            action: "error handling test",
          });
        }
      });

      const stats = errorHandler.getErrorStats();
      if (stats.total !== originalErrorCount + 1) {
        throw new Error("错误未正确记录");
      }

      // 等待一小段时间确保性能数据被记录
      await new Promise((resolve) => setTimeout(resolve, 10));

      const report = performanceMonitor.getPerformanceReport();
      if (report.averageOperationTime <= 0) {
        throw new Error("操作时间应该被记录");
      }
    });

    return this.getResults();
  }
}

/**
 * 测试运行器
 */
export class TestRunner {
  private suites: TestSuite[] = [];

  addSuite(suite: TestSuite): void {
    this.suites.push(suite);
  }

  async runAllSuites(): Promise<TestSuiteResult[]> {
    console.log("🚀 开始运行所有测试套件...");

    const results: TestSuiteResult[] = [];

    for (const suite of this.suites) {
      console.log(`\n📋 运行测试套件: ${suite["suiteName"]}`);

      let suiteResult: TestSuiteResult;

      if (suite instanceof TaskManagementTestSuite) {
        suiteResult = await suite.runAllTests();
      } else if (suite instanceof CacheTestSuite) {
        suiteResult = await suite.runAllTests();
      } else if (suite instanceof ErrorHandlingTestSuite) {
        suiteResult = await suite.runAllTests();
      } else if (suite instanceof PerformanceTestSuite) {
        suiteResult = await suite.runAllTests();
      } else if (suite instanceof IntegrationTestSuite) {
        suiteResult = await suite.runAllTests();
      } else {
        suiteResult = suite.getResults();
      }

      results.push(suiteResult);

      console.log(
        `✅ ${suiteResult.suiteName}: ${suiteResult.passedTests}/${suiteResult.totalTests} 通过`
      );
    }

    this.printSummary(results);
    return results;
  }

  private printSummary(results: TestSuiteResult[]): void {
    const totalTests = results.reduce((sum, r) => sum + r.totalTests, 0);
    const totalPassed = results.reduce((sum, r) => sum + r.passedTests, 0);
    const totalFailed = results.reduce((sum, r) => sum + r.failedTests, 0);
    const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

    console.log("\n📊 测试总结:");
    console.log(`   总测试数: ${totalTests}`);
    console.log(`   通过: ${totalPassed}`);
    console.log(`   失败: ${totalFailed}`);
    console.log(`   成功率: ${((totalPassed / totalTests) * 100).toFixed(2)}%`);
    console.log(`   总耗时: ${totalDuration.toFixed(2)}ms`);

    if (totalFailed > 0) {
      console.log("\n❌ 失败的测试:");
      results.forEach((suite) => {
        suite.results
          .filter((test) => !test.passed)
          .forEach((test) => {
            console.log(`   ${suite.suiteName} > ${test.name}: ${test.error}`);
          });
      });
    }
  }
}

/**
 * 创建并运行所有测试
 */
export async function runAllTests(): Promise<TestSuiteResult[]> {
  const runner = new TestRunner();

  // 添加所有测试套件
  runner.addSuite(new TaskManagementTestSuite());
  runner.addSuite(new CacheTestSuite());
  runner.addSuite(new ErrorHandlingTestSuite());
  runner.addSuite(new PerformanceTestSuite());
  runner.addSuite(new IntegrationTestSuite());

  return await runner.runAllSuites();
}
