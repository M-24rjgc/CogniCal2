/**
 * 任务图表测试脚本
 * 用于验证任务数据是否正确显示在图表中
 */

function runTaskChartTest() {
  console.log("=== 任务图表测试开始 ===");

  // 1. 检查当前任务数据
  const store = (window as any).useTaskStore?.getState();
  if (!store) {
    console.error("无法访问任务存储");
    return;
  }

  const tasks = store.tasks;
  console.log("当前任务总数:", tasks.length);
  console.log("任务列表:", tasks);

  // 2. 创建测试任务
  console.log("\n=== 创建测试任务 ===");
  createTestTasksWithChart();

  // 3. 验证图表数据处理
  setTimeout(() => {
    console.log("\n=== 验证图表数据 ===");
    validateChartData();
  }, 1000);
}

function createTestTasksWithChart() {
  const store = (window as any).useTaskStore?.getState();
  if (!store) {
    console.error("无法访问任务存储");
    return;
  }

  const now = new Date().toISOString();

  // 创建两个测试任务
  const testTask1 = {
    title: "图表测试任务1",
    description: "用于测试图表显示的任务",
    priority: "medium" as const,
    category: "测试",
    status: "pending" as const,
  };

  const testTask2 = {
    title: "图表测试任务2",
    description: "用于测试图表显示的任务",
    priority: "high" as const,
    category: "测试",
    status: "pending" as const,
  };

  console.log("创建测试任务1...");
  store
    .addTask(testTask1)
    .then((task1: any) => {
      console.log("测试任务1创建成功:", task1);

      console.log("创建测试任务2...");
      return store.addTask(testTask2);
    })
    .then((task2: any) => {
      console.log("测试任务2创建成功:", task2);

      // 完成第二个任务
      console.log("完成测试任务2...");
      return store.completeTask(task2.id);
    })
    .then(() => {
      console.log("测试任务2已完成");

      // 等待一下然后验证数据
      setTimeout(() => {
        validateChartData();
      }, 500);
    })
    .catch((error: any) => {
      console.error("创建测试任务失败:", error);
    });
}

function validateChartData() {
  const store = (window as any).useTaskStore?.getState();
  if (!store) {
    console.error("无法访问任务存储");
    return;
  }

  const tasks = store.tasks;
  console.log("验证时的任务总数:", tasks.length);

  // 模拟TaskTimelineChart的数据处理逻辑
  const today = new Date().toISOString().split("T")[0];
  console.log("今天的日期:", today);

  const todayCreated = tasks.filter((t: any) => {
    const taskCreatedDate = t.createdAt ? t.createdAt.split("T")[0] : null;
    const match = taskCreatedDate === today;
    if (match) {
      console.log("今天创建的任务:", t.title, t.createdAt);
    }
    return match;
  });

  const todayCompleted = tasks.filter((t: any) => {
    const taskCompletedDate = t.completedAt
      ? t.completedAt.split("T")[0]
      : null;
    const match = t.status === "completed" && taskCompletedDate === today;
    if (match) {
      console.log("今天完成的任务:", t.title, t.completedAt);
    }
    return match;
  });

  console.log(
    `图表应该显示: 今天创建 ${todayCreated.length} 个任务，完成 ${todayCompleted.length} 个任务`
  );

  // 检查具体的任务数据
  tasks.forEach((task: any, index: number) => {
    console.log(`任务 ${index + 1}:`, {
      id: task.id,
      title: task.title,
      status: task.status,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
    });
  });

  // 生成图表数据（最近7天）
  console.log("\n=== 最近7天图表数据 ===");
  const chartData = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];

    const created = tasks.filter((t: any) => {
      const taskCreatedDate = t.createdAt ? t.createdAt.split("T")[0] : null;
      return taskCreatedDate === dateStr;
    }).length;

    const completed = tasks.filter((t: any) => {
      const taskCompletedDate = t.completedAt
        ? t.completedAt.split("T")[0]
        : null;
      return t.status === "completed" && taskCompletedDate === dateStr;
    }).length;

    chartData.push({
      date: dateStr,
      created,
      completed,
      display: `${date.getMonth() + 1}/${date.getDate()}`,
    });

    console.log(
      `${dateStr} (${
        date.getMonth() + 1
      }/${date.getDate()}): 创建 ${created}，完成 ${completed}`
    );
  }

  return chartData;
}

// 清理测试数据
function cleanupTestData() {
  const store = (window as any).useTaskStore?.getState();
  if (!store) {
    console.error("无法访问任务存储");
    return;
  }

  const tasks = store.tasks;
  const testTasks = tasks.filter((t: any) => t.title.includes("图表测试"));

  console.log(`发现 ${testTasks.length} 个测试任务，开始清理...`);

  testTasks.forEach((task: any) => {
    store
      .deleteTask(task.id)
      .then(() => {
        console.log(`已删除测试任务: ${task.title}`);
      })
      .catch((error: any) => {
        console.error(`删除测试任务失败: ${task.title}`, error);
      });
  });
}

// 暴露到全局对象
(window as any).runTaskChartTest = runTaskChartTest;
(window as any).validateChartData = validateChartData;
(window as any).cleanupTestData = cleanupTestData;

console.log("任务图表测试脚本已加载");
console.log("可用的测试函数:");
console.log("- runTaskChartTest(): 运行完整的图表测试");
console.log("- validateChartData(): 验证当前的图表数据");
console.log("- cleanupTestData(): 清理测试数据");

export { runTaskChartTest, validateChartData, cleanupTestData };
