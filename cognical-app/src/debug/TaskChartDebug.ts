/**
 * 任务图表调试工具
 * 用于检查任务数据和图表显示逻辑
 */

// 调试函数：检查任务数据
export function debugTaskData() {
  console.log("=== 任务图表调试 ===");

  // 从localStorage获取任务数据
  const tasksJson = localStorage.getItem("tasks");
  const tasks = tasksJson ? JSON.parse(tasksJson) : [];

  console.log("总任务数量:", tasks.length);
  console.log("任务列表:", tasks);

  // 检查每个任务的关键字段
  tasks.forEach((task: any, index: number) => {
    console.log(`任务 ${index + 1}:`, {
      id: task.id,
      title: task.title,
      status: task.status,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
      updatedAt: task.updatedAt,
    });
  });

  // 获取今天的日期字符串
  const today = new Date().toISOString().split("T")[0];
  console.log("今天的日期:", today);

  // 检查今天创建的任务
  const todayCreated = tasks.filter(
    (t: any) => t.createdAt && t.createdAt.startsWith(today)
  );
  console.log("今天创建的任务:", todayCreated.length, todayCreated);

  // 检查今天完成的任务
  const todayCompleted = tasks.filter(
    (t: any) =>
      t.status === "completed" &&
      t.completedAt &&
      t.completedAt.startsWith(today)
  );
  console.log("今天完成的任务:", todayCompleted.length, todayCompleted);

  // 生成最近7天的图表数据
  console.log("\n=== 最近7天图表数据 ===");
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split("T")[0];

    const created = tasks.filter(
      (t: any) => t.createdAt && t.createdAt.startsWith(dateStr)
    ).length;

    const completed = tasks.filter(
      (t: any) =>
        t.status === "completed" &&
        t.completedAt &&
        t.completedAt.startsWith(dateStr)
    ).length;

    console.log(`${dateStr} (${date.getMonth() + 1}/${date.getDate()}):`, {
      created,
      completed,
    });
  }

  return { tasks, todayCreated, todayCompleted };
}

// 浏览器控制台调试函数
(window as any).debugTaskChart = debugTaskData;

console.log("任务图表调试工具已加载，在控制台运行 debugTaskChart() 来检查数据");
