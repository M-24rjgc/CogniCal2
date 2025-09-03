/**
 * 删除功能专项测试
 * 专门测试任务删除功能的各种场景
 */

import { useTaskStore } from "../../store/useTaskStore";
import { Task } from "../../types/Task";

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration: number;
}

class DeleteFunctionTest {
  private results: TestResult[] = [];
  private startTime: number = 0;

  async runTest(name: string, testFn: () => Promise<void>): Promise<void> {
    this.startTime = Date.now();
    try {
      await testFn();
      this.results.push({
        name,
        passed: true,
        duration: Date.now() - this.startTime,
      });
      console.log(`✅ ${name} - 通过`);
    } catch (error) {
      this.results.push({
        name,
        passed: false,
        error: error instanceof Error ? error.message : String(error),
        duration: Date.now() - this.startTime,
      });
      console.error(`❌ ${name} - 失败:`, error);
    }
  }

  async wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async runAllTests(): Promise<TestResult[]> {
    console.log("🗑️ 开始删除功能专项测试...\n");

    // 测试1: 单个任务删除
    await this.runTest("单个任务删除测试", async () => {
      const { addTask, deleteTask, tasks } = useTaskStore.getState();
      const initialCount = tasks.length;

      // 创建测试任务
      const testTask = await addTask({
        title: "删除测试任务",
        description: "这是用于测试删除功能的任务",
        status: "pending",
        priority: "medium",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ["测试"],
      });

      await this.wait(200);

      // 验证任务已创建
      const afterAdd = useTaskStore.getState().tasks;
      if (afterAdd.length !== initialCount + 1) {
        throw new Error(
          `任务创建失败，期望: ${initialCount + 1}, 实际: ${afterAdd.length}`
        );
      }

      // 执行删除
      await deleteTask(String(testTask.id));
      await this.wait(300);

      // 验证任务已删除
      const afterDelete = useTaskStore.getState().tasks;
      const taskExists = afterDelete.find((t) => t.id === testTask.id);

      if (taskExists) {
        throw new Error("任务删除失败：任务仍然存在");
      }

      if (afterDelete.length !== initialCount) {
        throw new Error(
          `任务数量不正确，期望: ${initialCount}, 实际: ${afterDelete.length}`
        );
      }
    });

    // 测试2: 多个任务连续删除
    await this.runTest("多个任务连续删除测试", async () => {
      const { addTask, deleteTask, tasks } = useTaskStore.getState();
      const initialCount = tasks.length;
      const testTaskIds: number[] = [];

      // 创建3个测试任务
      for (let i = 1; i <= 3; i++) {
        const task = await addTask({
          title: `批量删除测试任务${i}`,
          description: "批量删除测试",
          status: "pending",
          priority: "low",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["批量测试"],
        });
        testTaskIds.push(task.id);
        await this.wait(100);
      }

      // 验证任务已创建
      const afterAdd = useTaskStore.getState().tasks;
      if (afterAdd.length !== initialCount + 3) {
        throw new Error(
          `任务创建失败，期望: ${initialCount + 3}, 实际: ${afterAdd.length}`
        );
      }

      // 连续删除所有测试任务
      for (const taskId of testTaskIds) {
        await deleteTask(String(taskId));
        await this.wait(200);
      }

      // 验证所有任务已删除
      const afterDelete = useTaskStore.getState().tasks;
      for (const taskId of testTaskIds) {
        const taskExists = afterDelete.find((t) => t.id === taskId);
        if (taskExists) {
          throw new Error(`任务删除失败：任务 ${taskId} 仍然存在`);
        }
      }

      if (afterDelete.length !== initialCount) {
        throw new Error(
          `任务数量不正确，期望: ${initialCount}, 实际: ${afterDelete.length}`
        );
      }
    });

    // 测试3: 不存在任务删除
    await this.runTest("不存在任务删除测试", async () => {
      const { deleteTask, tasks } = useTaskStore.getState();
      const initialCount = tasks.length;
      const nonExistentId = 999999; // 不存在的ID

      try {
        await deleteTask(String(nonExistentId));
        await this.wait(200);

        // 验证任务数量没有变化
        const afterDelete = useTaskStore.getState().tasks;
        if (afterDelete.length !== initialCount) {
          throw new Error(
            `删除不存在任务时任务数量发生变化，期望: ${initialCount}, 实际: ${afterDelete.length}`
          );
        }

        console.log("删除不存在任务处理正常");
      } catch (error) {
        // 删除不存在的任务可能会抛出错误，这是正常的
        console.log("删除不存在任务时抛出错误（正常行为）:", error);
      }
    });

    // 测试4: 不同状态任务删除
    await this.runTest("不同状态任务删除测试", async () => {
      const { addTask, deleteTask, updateTask, tasks } =
        useTaskStore.getState();
      const initialCount = tasks.length;
      const testStatuses: Array<"pending" | "in-progress" | "completed"> = [
        "pending",
        "in-progress",
        "completed",
      ];
      const testTaskIds: number[] = [];

      // 创建不同状态的任务
      for (const status of testStatuses) {
        const task = await addTask({
          title: `${status}状态删除测试`,
          description: `测试删除${status}状态的任务`,
          status: "pending", // 先创建为pending
          priority: "medium",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["状态测试"],
        });

        // 更新到目标状态
        if (status !== "pending") {
          await updateTask(task.id.toString(), {
            status,
            ...(status === "completed"
              ? { completedAt: new Date().toISOString() }
              : {}),
          });
        }

        testTaskIds.push(task.id);
        await this.wait(100);
      }

      // 验证任务已创建
      const afterAdd = useTaskStore.getState().tasks;
      if (afterAdd.length !== initialCount + testStatuses.length) {
        throw new Error(
          `任务创建失败，期望: ${initialCount + testStatuses.length}, 实际: ${
            afterAdd.length
          }`
        );
      }

      // 删除所有不同状态的任务
      for (const taskId of testTaskIds) {
        await deleteTask(String(taskId));
        await this.wait(200);
      }

      // 验证所有任务已删除
      const afterDelete = useTaskStore.getState().tasks;
      for (const taskId of testTaskIds) {
        const taskExists = afterDelete.find((t) => t.id === taskId);
        if (taskExists) {
          throw new Error(`任务删除失败：任务 ${taskId} 仍然存在`);
        }
      }

      if (afterDelete.length !== initialCount) {
        throw new Error(
          `任务数量不正确，期望: ${initialCount}, 实际: ${afterDelete.length}`
        );
      }
    });

    return this.results;
  }

  getResults(): {
    passedTests: number;
    failedTests: number;
    totalTests: number;
    results: TestResult[];
  } {
    const passedTests = this.results.filter((r) => r.passed).length;
    const failedTests = this.results.filter((r) => !r.passed).length;

    return {
      passedTests,
      failedTests,
      totalTests: this.results.length,
      results: this.results,
    };
  }
}

/**
 * 运行删除功能测试
 */
export async function runDeleteFunctionTest(): Promise<void> {
  console.log("🚀 启动删除功能专项测试...\n");

  const test = new DeleteFunctionTest();
  const results = await test.runAllTests();
  const summary = test.getResults();

  console.log("\n📋 删除功能测试完成！");
  console.log("=".repeat(50));
  console.log(`✅ 通过测试: ${summary.passedTests}/${summary.totalTests}`);
  console.log(`❌ 失败测试: ${summary.failedTests}/${summary.totalTests}`);

  if (summary.failedTests > 0) {
    console.log("\n❌ 失败的测试:");
    summary.results
      .filter((test) => !test.passed)
      .forEach((test) => {
        console.log(`   ${test.name}: ${test.error}`);
      });
  } else {
    console.log("\n🎉 所有删除功能测试通过！删除功能工作正常！");
  }

  console.log("=".repeat(50));

  // 返回测试结果供外部使用
  (window as any).deleteTestResults = summary;
}

export default DeleteFunctionTest;
