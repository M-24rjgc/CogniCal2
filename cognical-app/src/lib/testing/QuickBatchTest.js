/**
 * 简化的批量删除功能测试
 * 专门用于快速验证批量删除功能是否正常
 */

// 快速批量删除测试函数
async function quickTestBatchDelete() {
  console.log('🚀 开始快速批量删除测试...');
  
  try {
    // 检查环境
    if (!window.useTaskStore) {
      console.error('❌ 无法访问任务存储，请确保应用已加载');
      return false;
    }
    
    const { tasks, addTask, deleteTask } = window.useTaskStore.getState();
    const initialCount = tasks.length;
    console.log(`📊 初始任务数量: ${initialCount}`);
    
    // 创建测试任务
    console.log('📝 创建测试任务...');
    const testTasks = [];
    
    for (let i = 1; i <= 2; i++) {
      const task = await addTask({
        title: `快速测试${i}`,
        description: `测试任务 ${i}`,
        status: 'pending',
        priority: 'low',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ['测试']
      });
      testTasks.push(task);
      console.log(`✅ 创建任务${i}: ${task.title}`);
    }
    
    // 等待状态更新 - 增加等待时间以适应Tauri环境下的SQLite操作
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 验证创建
    const afterCreate = window.useTaskStore.getState().tasks.length;
    console.log(`📊 创建后任务数量: ${afterCreate}`);
    
    // 模拟批量删除
    console.log('🗑️ 开始批量删除...');
    const taskIds = testTasks.map(t => t.id);
    
    for (const id of taskIds) {
      await deleteTask(id);
      console.log(`✅ 删除任务 ${id}`);
    }
    
    // 等待状态更新
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // 验证删除
    const afterDelete = window.useTaskStore.getState().tasks.length;
    console.log(`📊 删除后任务数量: ${afterDelete}`);
    
    const success = afterDelete === initialCount;
    
    if (success) {
      console.log('🎉 批量删除测试成功！');
    } else {
      console.log('❌ 批量删除测试失败！');
    }
    
    return success;
    
  } catch (error) {
    console.error('💥 测试失败:', error);
    return false;
  }
}

// 检查UI元素是否存在
function checkBatchDeleteUI() {
  console.log('🔍 检查批量删除UI元素...');
  
  // 检查全选checkbox
  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  console.log(`发现 ${checkboxes.length} 个复选框`);
  
  // 检查删除按钮
  const deleteButtons = Array.from(document.querySelectorAll('button')).filter(btn => 
    btn.textContent && (btn.textContent.includes('删除') || btn.innerHTML.includes('Trash'))
  );
  console.log(`发现 ${deleteButtons.length} 个删除按钮`);
  
  // 检查批量操作面板
  const batchPanel = document.querySelector('[class*="blue-50"], [class*="border-blue"]');
  console.log('批量操作面板:', batchPanel ? '✅ 存在' : '❌ 不存在');
  
  return {
    checkboxes: checkboxes.length,
    deleteButtons: deleteButtons.length,
    hasBatchPanel: !!batchPanel
  };
}

// 手动触发批量删除UI测试
function testBatchDeleteUI() {
  console.log('🖱️ 开始UI交互测试...');
  
  try {
    // 查找第一个任务的checkbox
    const firstCheckbox = document.querySelector('input[type="checkbox"]:not([data-testid])');
    if (firstCheckbox) {
      console.log('✅ 找到任务checkbox，尝试点击...');
      firstCheckbox.click();
      
      setTimeout(() => {
        const uiCheck = checkBatchDeleteUI();
        if (uiCheck.hasBatchPanel) {
          console.log('✅ 批量操作面板出现，UI测试成功！');
        } else {
          console.log('❌ 批量操作面板未出现');
        }
      }, 500);
    } else {
      console.log('❌ 未找到任务checkbox');
    }
  } catch (error) {
    console.error('UI测试失败:', error);
  }
}

// 导出到全局
window.quickTestBatchDelete = quickTestBatchDelete;
window.checkBatchDeleteUI = checkBatchDeleteUI;
window.testBatchDeleteUI = testBatchDeleteUI;

console.log('📦 快速批量删除测试工具已加载');
console.log('可用命令:');
console.log('- quickTestBatchDelete() - 快速功能测试');
console.log('- checkBatchDeleteUI() - 检查UI元素');
console.log('- testBatchDeleteUI() - UI交互测试');

// 如果应用已加载，自动运行检查
if (window.useTaskStore) {
  setTimeout(() => {
    console.log('\n🔄 自动运行快速测试...');
    quickTestBatchDelete();
  }, 2000);
}