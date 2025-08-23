/**
 * 浏览器控制台删除功能测试脚本
 * 在浏览器开发者工具控制台中运行此脚本来测试删除功能
 */

// 等待应用加载完成的函数
function waitForApp() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const maxAttempts = 50; // 最多等待25秒
    
    const checkApp = () => {
      attempts++;
      
      // 检查应用是否加载完成
      if (window.useTaskStore && document.querySelector('[data-testid="task-list"], .task-item, .container')) {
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

// 手动创建任务的函数
async function createTestTask(title) {
  // 检查是否可以访问任务存储
  if (!window.useTaskStore) {
    throw new Error('无法访问任务存储，请确保应用已正确加载');
  }
  
  const { addTask } = window.useTaskStore.getState();
  
  const task = await addTask({
    title: title || '手动测试任务',
    description: '这是在浏览器控制台中创建的测试任务',
    status: 'pending',
    priority: 'medium',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tags: ['手动测试']
  });
  
  console.log('✅ 测试任务已创建:', task);
  return task;
}

// 手动删除任务的函数
async function deleteTestTask(taskId) {
  if (!window.useTaskStore) {
    throw new Error('无法访问任务存储');
  }
  
  const { deleteTask, tasks } = window.useTaskStore.getState();
  const taskBefore = tasks.find(t => t.id === taskId);
  
  if (!taskBefore) {
    throw new Error(`任务 ${taskId} 不存在`);
  }
  
  console.log('🗑️ 准备删除任务:', taskBefore);
  
  await deleteTask(taskId);
  
  // 等待一下让状态更新
  await new Promise(resolve => setTimeout(resolve, 300));
  
  const { tasks: tasksAfter } = window.useTaskStore.getState();
  const taskAfter = tasksAfter.find(t => t.id === taskId);
  
  if (taskAfter) {
    throw new Error('❌ 删除失败：任务仍然存在');
  } else {
    console.log('✅ 删除成功：任务已从列表中移除');
  }
}

// 完整的删除功能测试
async function testDeleteFunction() {
  console.log('🧪 开始浏览器删除功能测试...');
  
  try {
    // 等待应用加载
    console.log('⏳ 等待应用加载...');
    await waitForApp();
    
    // 获取初始任务数量
    const { tasks: initialTasks } = window.useTaskStore.getState();
    const initialCount = initialTasks.length;
    console.log('📊 初始任务数量:', initialCount);
    
    // 创建测试任务
    console.log('📝 创建测试任务...');
    const testTask = await createTestTask('浏览器删除测试任务');
    
    // 验证任务已创建
    const { tasks: afterCreate } = window.useTaskStore.getState();
    if (afterCreate.length !== initialCount + 1) {
      throw new Error(`任务创建验证失败，期望: ${initialCount + 1}, 实际: ${afterCreate.length}`);
    }
    
    // 删除测试任务
    console.log('🗑️ 删除测试任务...');
    await deleteTestTask(testTask.id);
    
    // 验证任务已删除
    const { tasks: afterDelete } = window.useTaskStore.getState();
    if (afterDelete.length !== initialCount) {
      throw new Error(`任务删除验证失败，期望: ${initialCount}, 实际: ${afterDelete.length}`);
    }
    
    console.log('🎉 删除功能测试通过！');
    console.log('='.repeat(50));
    console.log('✅ 任务创建: 正常');
    console.log('✅ 任务删除: 正常');
    console.log('✅ 数据一致性: 正常');
    console.log('='.repeat(50));
    
    return true;
    
  } catch (error) {
    console.error('❌ 删除功能测试失败:', error);
    console.log('='.repeat(50));
    console.log('❌ 测试结果: 失败');
    console.log('📝 错误信息:', error.message);
    console.log('='.repeat(50));
    return false;
  }
}

// 测试UI交互删除功能
async function testUIDeleteFunction() {
  console.log('🖱️ 开始UI交互删除测试...');
  
  try {
    await waitForApp();
    
    // 创建测试任务
    const testTask = await createTestTask('UI交互删除测试任务');
    console.log('✅ 测试任务已创建，ID:', testTask.id);
    
    // 查找任务元素
    const taskElements = document.querySelectorAll('[data-task-id]');
    console.log('📋 找到任务元素数量:', taskElements.length);
    
    // 查找删除按钮
    const deleteButtons = document.querySelectorAll('[data-testid="delete-button"], button[title*="删除"], .delete-btn');
    console.log('🗑️ 找到删除按钮数量:', deleteButtons.length);
    
    if (deleteButtons.length > 0) {
      console.log('✅ UI元素验证通过，删除按钮可见');
      return true;
    } else {
      console.log('⚠️ 未找到删除按钮，可能需要展开更多操作菜单');
      return false;
    }
    
  } catch (error) {
    console.error('❌ UI测试失败:', error);
    return false;
  }
}

// 导出测试函数到全局
window.testDeleteFunction = testDeleteFunction;
window.testUIDeleteFunction = testUIDeleteFunction;
window.createTestTask = createTestTask;
window.deleteTestTask = deleteTestTask;

// 自动运行测试（如果需要）
console.log('🚀 删除功能测试脚本已加载');
console.log('可用的测试函数:');
console.log('- testDeleteFunction(): 完整删除功能测试');
console.log('- testUIDeleteFunction(): UI交互删除测试');
console.log('- createTestTask(title): 创建测试任务');
console.log('- deleteTestTask(id): 删除指定任务');

// 如果应用已经加载，自动运行测试
if (window.useTaskStore) {
  console.log('🔄 检测到应用已加载，开始自动测试...');
  testDeleteFunction();
} else {
  console.log('⏳ 等待应用加载完成后自动运行测试...');
  setTimeout(() => {
    if (window.useTaskStore) {
      testDeleteFunction();
    }
  }, 3000);
}
