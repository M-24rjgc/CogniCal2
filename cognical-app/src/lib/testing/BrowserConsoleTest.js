/**
 * 浏览器控制台测试脚本
 * 可以直接在开发者工具控制台中运行
 */

// 等待页面和应用完全加载
async function waitForApp() {
  return new Promise((resolve) => {
    const checkApp = () => {
      if (window.useTaskStore && document.querySelector('[data-app-loaded="true"]')) {
        resolve(true);
      } else {
        setTimeout(checkApp, 100);
      }
    };
    checkApp();
  });
}

// 自动化测试核心功能
async function runAutomatedTests() {
  console.log('🚀 开始自动化功能测试...');
  
  try {
    // 等待应用加载
    await waitForApp();
    console.log('✅ 应用已加载');

    // 获取 Zustand store
    const { addTask, updateTask, deleteTask, tasks } = window.useTaskStore.getState();
    
    let testResults = {
      passed: 0,
      failed: 0,
      total: 0,
      failures: []
    };

    // 测试1: 任务创建
    testResults.total++;
    try {
      const initialCount = tasks.length;
      console.log('🧪 测试任务创建功能...');
      
      addTask({
        title: '自动测试任务',
        description: '这是自动化测试创建的任务',
        status: 'TODO',
        priority: 'MEDIUM',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
        estimatedTime: 60,
        tags: ['测试', '自动化']
      });
      
      const { tasks: updatedTasks } = window.useTaskStore.getState();
      const createdTask = updatedTasks.find(t => t.title === '自动测试任务');
      
      if (updatedTasks.length === initialCount + 1 && createdTask) {
        console.log('✅ 任务创建测试通过');
        testResults.passed++;
      } else {
        throw new Error('任务创建失败');
      }
    } catch (error) {
      console.error('❌ 任务创建测试失败:', error.message);
      testResults.failed++;
      testResults.failures.push('任务创建: ' + error.message);
    }

    // 测试2: 任务编辑
    testResults.total++;
    try {
      console.log('🧪 测试任务编辑功能...');
      
      const { tasks: currentTasks } = window.useTaskStore.getState();
      const testTask = currentTasks.find(t => t.title === '自动测试任务');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      updateTask(testTask.id, {
        title: '自动测试任务-已编辑',
        priority: 'HIGH',
        estimatedTime: 120
      });
      
      const { tasks: updatedTasks } = window.useTaskStore.getState();
      const editedTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (editedTask && editedTask.title === '自动测试任务-已编辑' && editedTask.priority === 'HIGH') {
        console.log('✅ 任务编辑测试通过');
        testResults.passed++;
      } else {
        throw new Error('任务编辑验证失败');
      }
    } catch (error) {
      console.error('❌ 任务编辑测试失败:', error.message);
      testResults.failed++;
      testResults.failures.push('任务编辑: ' + error.message);
    }

    // 测试3: 状态切换
    testResults.total++;
    try {
      console.log('🧪 测试任务状态切换功能...');
      
      const { tasks: currentTasks } = window.useTaskStore.getState();
      const testTask = currentTasks.find(t => t.title === '自动测试任务-已编辑');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      // TODO -> IN_PROGRESS -> COMPLETED
      updateTask(testTask.id, { status: 'IN_PROGRESS' });
      let { tasks } = window.useTaskStore.getState();
      let task = tasks.find(t => t.id === testTask.id);
      
      if (task.status !== 'IN_PROGRESS') {
        throw new Error('状态切换到进行中失败');
      }
      
      updateTask(testTask.id, { status: 'COMPLETED' });
      ({ tasks } = window.useTaskStore.getState());
      task = tasks.find(t => t.id === testTask.id);
      
      if (task.status !== 'COMPLETED') {
        throw new Error('状态切换到已完成失败');
      }
      
      console.log('✅ 任务状态切换测试通过');
      testResults.passed++;
    } catch (error) {
      console.error('❌ 任务状态切换测试失败:', error.message);
      testResults.failed++;
      testResults.failures.push('状态切换: ' + error.message);
    }

    // 测试4: 删除功能（重点测试）
    testResults.total++;
    try {
      console.log('🧪 测试任务删除功能...');
      
      const { tasks: currentTasks } = window.useTaskStore.getState();
      const initialCount = currentTasks.length;
      const testTask = currentTasks.find(t => t.title === '自动测试任务-已编辑');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      console.log('🗑️ 执行删除操作，任务ID:', testTask.id);
      deleteTask(testTask.id);
      
      const { tasks: updatedTasks } = window.useTaskStore.getState();
      const deletedTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (updatedTasks.length === initialCount - 1 && !deletedTask) {
        console.log('✅ 任务删除测试通过');
        testResults.passed++;
      } else {
        throw new Error('任务删除失败，任务仍然存在');
      }
    } catch (error) {
      console.error('❌ 任务删除测试失败:', error.message);
      testResults.failed++;
      testResults.failures.push('任务删除: ' + error.message);
    }

    // 测试5: 批量操作
    testResults.total++;
    try {
      console.log('🧪 测试批量操作功能...');
      
      // 创建多个测试任务
      for (let i = 1; i <= 3; i++) {
        addTask({
          title: `批量测试任务${i}`,
          description: '批量操作测试',
          status: 'TODO',
          priority: 'MEDIUM',
          estimatedTime: 30,
          tags: ['批量测试']
        });
      }
      
      const { tasks: currentTasks } = window.useTaskStore.getState();
      const batchTasks = currentTasks.filter(t => t.title.startsWith('批量测试任务'));
      
      if (batchTasks.length !== 3) {
        throw new Error(`批量创建失败，期望3个，实际${batchTasks.length}个`);
      }
      
      // 批量更新状态
      batchTasks.forEach(task => {
        updateTask(task.id, { status: 'IN_PROGRESS' });
      });
      
      // 批量删除
      batchTasks.forEach(task => {
        deleteTask(task.id);
      });
      
      const { tasks: finalTasks } = window.useTaskStore.getState();
      const remainingBatchTasks = finalTasks.filter(t => t.title.startsWith('批量测试任务'));
      
      if (remainingBatchTasks.length === 0) {
        console.log('✅ 批量操作测试通过');
        testResults.passed++;
      } else {
        throw new Error('批量删除失败，仍有剩余任务');
      }
    } catch (error) {
      console.error('❌ 批量操作测试失败:', error.message);
      testResults.failed++;
      testResults.failures.push('批量操作: ' + error.message);
    }

    // 输出测试结果
    console.log('\n📊 自动化测试完成！');
    console.log('='.repeat(50));
    console.log(`📋 总测试数: ${testResults.total}`);
    console.log(`✅ 通过: ${testResults.passed}`);
    console.log(`❌ 失败: ${testResults.failed}`);
    console.log(`📈 成功率: ${((testResults.passed / testResults.total) * 100).toFixed(2)}%`);
    
    if (testResults.failed > 0) {
      console.log('\n❌ 失败详情:');
      testResults.failures.forEach(failure => {
        console.log(`   • ${failure}`);
      });
    } else {
      console.log('\n🎉 所有测试都通过了！应用功能正常！');
    }

    return testResults;

  } catch (error) {
    console.error('💥 测试执行失败:', error);
    return { passed: 0, failed: 1, total: 1, failures: [error.message] };
  }
}

// 导出到全局作用域，方便在控制台中调用
window.runAutomatedTests = runAutomatedTests;

console.log(`
🤖 自动化测试脚本已加载！

使用方法:
1. 确保应用已完全加载
2. 在控制台中运行: runAutomatedTests()
3. 等待测试完成并查看结果

测试将验证以下功能:
✓ 任务创建
✓ 任务编辑  
✓ 状态切换
✓ 任务删除 (重点修复功能)
✓ 批量操作

现在可以运行测试了！
`);
