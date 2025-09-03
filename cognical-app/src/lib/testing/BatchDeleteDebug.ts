/**
 * 批量删除功能调试脚本
 * 专门用于诊断批量删除功能的问题
 */

import { useTaskStore } from "../../store/useTaskStore";
import { Task } from "../../types/Task";
import { showConfirmDialog } from "../dialog/ConfirmationDialog";

interface DebugStep {
  step: string;
  status: "pending" | "success" | "error";
  message: string;
  data?: any;
  timestamp: string;
}

class BatchDeleteDebugger {
  private steps: DebugStep[] = [];

  private log(
    step: string,
    status: "pending" | "success" | "error",
    message: string,
    data?: any
  ) {
    const debugStep: DebugStep = {
      step,
      status,
      message,
      data,
      timestamp: new Date().toISOString(),
    };

    this.steps.push(debugStep);

    const icon = status === "success" ? "✅" : status === "error" ? "❌" : "⏳";
    console.log(`${icon} [${step}] ${message}`, data ? data : "");
  }

  async debugBatchDelete(): Promise<void> {
    console.log("🔍 开始批量删除功能调试...\n");

    try {
      // 步骤1: 初始化状态检查
      this.log("INIT", "pending", "检查初始状态");
      const { tasks, addTask, deleteTask } = useTaskStore.getState();
      const initialTaskCount = tasks.length;
      this.log("INIT", "success", `初始任务数量: ${initialTaskCount}`, {
        tasks: tasks.map((t) => ({ id: t.id, title: t.title })),
      });

      // 步骤2: 创建测试任务
      this.log("CREATE_TASKS", "pending", "创建测试任务");
      const testTasks: Task[] = [];

      for (let i = 1; i <= 3; i++) {
        const newTask = await addTask({
          title: `批量删除调试任务${i}`,
          description: `调试任务 ${i}`,
          status: "pending",
          priority: "medium",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["调试", "批量删除"],
        });
        testTasks.push(newTask);
        this.log("CREATE_TASKS", "success", `创建任务${i}成功`, {
          id: newTask.id,
          title: newTask.title,
        });
      }

      // 等待状态更新 - 增加等待时间以确保SQLite事务完成
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // 步骤3: 验证任务创建
      this.log("VERIFY_CREATE", "pending", "验证任务创建");
      const { tasks: tasksAfterCreate } = useTaskStore.getState();
      const expectedCount = initialTaskCount + 3;

      if (tasksAfterCreate.length === expectedCount) {
        this.log(
          "VERIFY_CREATE",
          "success",
          `任务创建验证成功: ${tasksAfterCreate.length}/${expectedCount}`
        );
      } else {
        this.log(
          "VERIFY_CREATE",
          "error",
          `任务创建验证失败: ${tasksAfterCreate.length}/${expectedCount}`
        );
        return;
      }

      // 步骤4: 模拟全选操作
      this.log("SELECT_ALL", "pending", "模拟全选操作");
      const selectedTaskIds = testTasks.map((task) => task.id);
      this.log(
        "SELECT_ALL",
        "success",
        `选中任务IDs: [${selectedTaskIds.join(", ")}]`,
        { selectedTaskIds }
      );

      // 步骤5: 测试确认对话框
      this.log("CONFIRM_DIALOG", "pending", "测试确认对话框");
      try {
        // 这里我们直接返回true来模拟用户确认
        const confirmed = true; // await showConfirmDialog(`确定要删除选中的 ${selectedTaskIds.length} 个任务吗？此操作无法撤销。`, '批量删除任务');
        this.log("CONFIRM_DIALOG", "success", `确认对话框结果: ${confirmed}`);

        if (!confirmed) {
          this.log("BATCH_DELETE", "error", "用户取消删除操作");
          return;
        }
      } catch (error) {
        this.log("CONFIRM_DIALOG", "error", "确认对话框异常", error);
        return;
      }

      // 步骤6: 执行批量删除
      this.log("BATCH_DELETE", "pending", "开始批量删除");

      try {
        // 使用Promise.all进行批量删除
        await Promise.all(
          selectedTaskIds.map(async (id) => {
            this.log("DELETE_SINGLE", "pending", `删除任务 ${id}`);
            await deleteTask(id.toString());
            this.log("DELETE_SINGLE", "success", `任务 ${id} 删除成功`);
          })
        );

        this.log("BATCH_DELETE", "success", "批量删除完成");
      } catch (error) {
        this.log("BATCH_DELETE", "error", "批量删除失败", error);
        return;
      }

      // 等待状态更新
      await new Promise((resolve) => setTimeout(resolve, 500));

      // 步骤7: 验证删除结果
      this.log("VERIFY_DELETE", "pending", "验证删除结果");
      const { tasks: tasksAfterDelete } = useTaskStore.getState();

      // 检查任务数量是否正确
      if (tasksAfterDelete.length === initialTaskCount) {
        this.log(
          "VERIFY_DELETE",
          "success",
          `删除验证成功: 任务数量回到初始值 ${tasksAfterDelete.length}`
        );
      } else {
        this.log(
          "VERIFY_DELETE",
          "error",
          `删除验证失败: 期望 ${initialTaskCount}, 实际 ${tasksAfterDelete.length}`
        );
      }

      // 检查删除的任务是否还存在
      const remainingTestTasks = tasksAfterDelete.filter((task) =>
        selectedTaskIds.includes(task.id)
      );

      if (remainingTestTasks.length === 0) {
        this.log("VERIFY_DELETE", "success", "所有测试任务都已被删除");
      } else {
        this.log(
          "VERIFY_DELETE",
          "error",
          `还有 ${remainingTestTasks.length} 个测试任务未被删除`,
          {
            remainingTasks: remainingTestTasks.map((t) => ({
              id: t.id,
              title: t.title,
            })),
          }
        );
      }
    } catch (error) {
      this.log("GENERAL_ERROR", "error", "调试过程出现异常", error);
    }

    // 输出调试报告
    this.generateReport();
  }

  private generateReport(): void {
    console.log("\n" + "=".repeat(60));
    console.log("🔍 批量删除调试报告");
    console.log("=".repeat(60));

    const successSteps = this.steps.filter(
      (s) => s.status === "success"
    ).length;
    const errorSteps = this.steps.filter((s) => s.status === "error").length;
    const totalSteps = this.steps.length;

    console.log(
      `📊 总步骤: ${totalSteps}, 成功: ${successSteps}, 失败: ${errorSteps}`
    );
    console.log(
      `📈 成功率: ${((successSteps / totalSteps) * 100).toFixed(2)}%`
    );

    console.log("\n📋 详细步骤:");
    this.steps.forEach((step, index) => {
      const icon =
        step.status === "success"
          ? "✅"
          : step.status === "error"
          ? "❌"
          : "⏳";
      console.log(`${index + 1}. ${icon} [${step.step}] ${step.message}`);
      if (step.data) {
        console.log(`   数据: ${JSON.stringify(step.data, null, 2)}`);
      }
    });

    // 问题诊断
    console.log("\n🔧 问题诊断:");
    const errors = this.steps.filter((s) => s.status === "error");
    if (errors.length === 0) {
      console.log("✅ 没有发现问题，批量删除功能正常工作");
    } else {
      console.log("❌ 发现以下问题:");
      errors.forEach((error, index) => {
        console.log(`   ${index + 1}. [${error.step}] ${error.message}`);
        if (error.data) {
          console.log(`      详情: ${JSON.stringify(error.data, null, 2)}`);
        }
      });
    }

    console.log("=".repeat(60));
  }

  // 模拟TaskList中的handleBatchAction函数
  async simulateHandleBatchAction(selectedTasks: Set<number>): Promise<void> {
    console.log("\n🎭 模拟 TaskList.handleBatchAction 函数");

    const selectedTaskIds = Array.from(selectedTasks);
    this.log(
      "SIMULATE_BATCH",
      "pending",
      `模拟批量删除 ${selectedTaskIds.length} 个任务`
    );

    try {
      const { deleteTask } = useTaskStore.getState();

      // 模拟确认对话框 - 直接返回true
      const confirmed = true;
      this.log("SIMULATE_CONFIRM", "success", `确认对话框: ${confirmed}`);

      if (confirmed) {
        this.log("SIMULATE_DELETE", "pending", "开始执行批量删除");
        await Promise.all(selectedTaskIds.map((id) => deleteTask(String(id))));
        this.log("SIMULATE_DELETE", "success", "批量删除执行完毕");
      }
    } catch (error) {
      this.log("SIMULATE_BATCH", "error", "模拟批量操作失败", error);
    }
  }

  getSteps(): DebugStep[] {
    return this.steps;
  }
}

/**
 * 运行批量删除调试
 */
export async function runBatchDeleteDebug(): Promise<DebugStep[]> {
  const debug = new BatchDeleteDebugger();
  await debug.debugBatchDelete();
  return debug.getSteps();
}

/**
 * 快速测试批量删除功能
 */
export async function quickBatchDeleteTest(): Promise<boolean> {
  console.log("⚡ 快速批量删除测试");

  try {
    const { tasks, addTask, deleteTask } = useTaskStore.getState();
    const initialCount = tasks.length;

    // 创建2个测试任务
    const task1 = await addTask({
      title: "快速测试任务1",
      description: "快速测试",
      status: "pending",
      priority: "low",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const task2 = await addTask({
      title: "快速测试任务2",
      description: "快速测试",
      status: "pending",
      priority: "low",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await new Promise((resolve) => setTimeout(resolve, 200));

    // 批量删除
    await Promise.all([deleteTask(String(task1.id)), deleteTask(String(task2.id))]);

    await new Promise((resolve) => setTimeout(resolve, 200));

    // 验证结果
    const { tasks: finalTasks } = useTaskStore.getState();
    const success = finalTasks.length === initialCount;

    console.log(success ? "✅ 快速测试通过" : "❌ 快速测试失败");
    console.log(
      `初始任务数: ${initialCount}, 最终任务数: ${finalTasks.length}`
    );

    return success;
  } catch (error) {
    console.error("❌ 快速测试异常:", error);
    return false;
  }
}

// 导出到全局（开发环境）
if (typeof window !== "undefined") {
  (window as any).runBatchDeleteDebug = runBatchDeleteDebug;
  (window as any).quickBatchDeleteTest = quickBatchDeleteTest;
}

export default BatchDeleteDebugger;
