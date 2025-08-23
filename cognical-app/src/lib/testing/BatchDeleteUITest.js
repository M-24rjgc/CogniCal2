/**
 * 批量删除功能测试脚本
 * 在浏览器控制台运行此脚本来测试批量删除功能
 */

// 等待应用加载完成
function waitForApp() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const maxAttempts = 30;
    
    const checkApp = () => {
      attempts++;
      
      if (window.useTaskStore && document.querySelector('.container, [data-testid="task-list"]')) {
        console.log('✅ 应用已加载完成');
        resolve(true);
      } else if (attempts >= maxAttempts) {
        reject(new Error('应用加载超时'));
      } else {
        setTimeout(checkApp, 500);
      }
    };
    
    checkApp();
  });
}

// 创建多个测试任务
async function createMultipleTestTasks(count = 3) {
  console.log(`📝 创建 ${count} 个测试任务...`);
  
  if (!window.useTaskStore) {
    throw new Error('无法访问任务存储');
  }
  
  const { addTask } = window.useTaskStore.getState();
  const testTasks = [];
  
  for (let i = 1; i <= count; i++) {
    const task = await addTask({
      title: `批量删除测试任务 ${i}`,
      description: `这是第 ${i} 个用于测试批量删除功能的任务`,
      status: 'pending',
      priority: 'medium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: ['批量测试', `任务${i}`]
    });
    
    testTasks.push(task);
    console.log(`✅ 创建任务 ${i}: ID=${task.id}, 标题="${task.title}"`);
  }
  
  return testTasks;
}

// 模拟批量删除操作
async function simulateBatchDelete(taskIds) {
  console.log('🗑️ 开始模拟批量删除...');
  console.log('选中的任务IDs:', taskIds);
  
  if (!window.useTaskStore) {
    throw new Error('无法访问任务存储');
  }
  
  const { deleteTask, tasks: beforeTasks } = window.useTaskStore.getState();
  console.log('删除前任务数量:', beforeTasks.length);
  
  try {
    // 模拟TaskList中的批量删除逻辑
    console.log('🔄 执行批量删除操作...');
    
    // 顺序删除每个任务
    for (const taskId of taskIds) {
      console.log(`删除任务 ${taskId}...`);
      await deleteTask(taskId);
      console.log(`任务 ${taskId} 删除成功`);
      
      // 稍微等待一下让状态更新
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('✅ 批量删除执行完毕');
    
    // 等待状态更新
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 验证删除结果
    const { tasks: afterTasks } = window.useTaskStore.getState();
    console.log('删除后任务数量:', afterTasks.length);
    
    // 检查是否还有待删除的任务
    const remainingTestTasks = afterTasks.filter(task => taskIds.includes(task.id));
    
    if (remainingTestTasks.length === 0) {
      console.log('🎉 批量删除成功！所有选中的任务都已被删除');
      return true;
    } else {
      console.error('❌ 批量删除失败！还有以下任务未被删除:');
      remainingTestTasks.forEach(task => {
        console.error(`  - ID: ${task.id}, 标题: "${task.title}"`);
      });
      return false;
    }
    
  } catch (error) {
    console.error('❌ 批量删除过程中发生错误:', error);
    return false;
  }
}

// 完整的批量删除功能测试
async function testBatchDeleteFunction() {
  console.log('🧪 开始批量删除功能测试...\n');
  
  try {
    // 等待应用加载
    console.log('⏳ 等待应用加载...');
    await waitForApp();
    
    // 获取初始状态
    const { tasks: initialTasks } = window.useTaskStore.getState();
    const initialCount = initialTasks.length;
    console.log(`📊 初始任务数量: ${initialCount}`);
    
    // 创建测试任务
    const testTasks = await createMultipleTestTasks(3);
    const testTaskIds = testTasks.map(task => task.id);
    
    // 验证任务创建
    const { tasks: afterCreate } = window.useTaskStore.getState();
    console.log(`📊 创建后任务数量: ${afterCreate.length} (期望: ${initialCount + 3})`);
    
    if (afterCreate.length !== initialCount + 3) {
      throw new Error(`任务创建验证失败: 期望 ${initialCount + 3}, 实际 ${afterCreate.length}`);
    }
    
    // 执行批量删除测试
    const deleteSuccess = await simulateBatchDelete(testTaskIds);
    
    // 最终验证
    const { tasks: finalTasks } = window.useTaskStore.getState();
    console.log(`📊 最终任务数量: ${finalTasks.length} (期望: ${initialCount})`);
    
    if (deleteSuccess && finalTasks.length === initialCount) {
      console.log('\n🎉 批量删除功能测试完全通过！');
      console.log('='.repeat(50));
      console.log('✅ 任务创建: 正常');
      console.log('✅ 批量删除: 正常');
      console.log('✅ 数据一致性: 正常');
      console.log('='.repeat(50));
      return true;
    } else {
      console.log('\n❌ 批量删除功能测试失败！');
      console.log('='.repeat(50));
      console.log(`❌ 最终任务数量不正确: ${finalTasks.length}/${initialCount}`);
      console.log('='.repeat(50));
      return false;
    }
    
  } catch (error) {
    console.error('\n💥 测试过程中发生异常:', error);
    console.log('='.repeat(50));
    console.log('❌ 测试状态: 异常终止');
    console.log(`📝 错误信息: ${error.message}`);
    console.log('='.repeat(50));
    return false;
  }
}

// 测试UI元素可见性
function testUIElements() {
  console.log('🖱️ 检查UI元素...');
  
  // 检查全选checkbox
  const selectAllCheckbox = document.querySelector('input[type="checkbox"]');
  console.log('全选checkbox:', selectAllCheckbox ? '✅ 找到' : '❌ 未找到');
  
  // 检查批量操作按钮
  const deleteButton = document.querySelector('button[variant="destructive"]') || 
                      document.querySelector('button:has(svg)') ||
                      Array.from(document.querySelectorAll('button')).find(btn => 
                        btn.textContent && btn.textContent.includes('删除')
                      );
  console.log('删除按钮:', deleteButton ? '✅ 找到' : '❌ 未找到');
  
  // 检查任务列表
  const taskItems = document.querySelectorAll('[data-task-id], .task-item, .space-y-3 > div');
  console.log(`任务项数量: ${taskItems.length}`);
  
  return {
    selectAllCheckbox: !!selectAllCheckbox,
    deleteButton: !!deleteButton,
    taskCount: taskItems.length
  };
}

// 导出到全局
window.testBatchDeleteFunction = testBatchDeleteFunction;
window.createMultipleTestTasks = createMultipleTestTasks;
window.simulateBatchDelete = simulateBatchDelete;
window.testUIElements = testUIElements;

// 提供使用说明
console.log('🚀 批量删除测试脚本已加载');
console.log('可用的测试函数:');
console.log('- testBatchDeleteFunction(): 完整的批量删除功能测试');
console.log('- createMultipleTestTasks(count): 创建多个测试任务');
console.log('- simulateBatchDelete(taskIds): 模拟批量删除操作');
console.log('- testUIElements(): 检查UI元素可见性');

// 自动运行测试
if (window.useTaskStore) {
  console.log('🔄 检测到应用已加载，开始自动测试...');
  setTimeout(() => {
    testBatchDeleteFunction();
  }, 1000);
} else {
  console.log('⏳ 等待应用加载完成后自动运行测试...');
  setTimeout(() => {
    if (window.useTaskStore) {
      testBatchDeleteFunction();
    } else {
      console.log('⚠️ 应用加载超时，请手动运行 testBatchDeleteFunction()');
    }
  }, 5000);
}
