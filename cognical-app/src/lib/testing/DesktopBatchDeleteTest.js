/**
 * 桌面应用批量删除功能快速测试
 * 在Tauri桌面应用的开发者工具中运行此脚本
 */

// 快速测试桌面应用的批量删除功能
async function testDesktopBatchDelete() {
  console.log('🖥️ 开始桌面应用批量删除测试...');
  
  try {
    // 检查环境
    const isTauri = typeof window !== 'undefined' && window.__TAURI__;
    console.log('🏷️ 环境检测:', isTauri ? 'Tauri桌面应用' : '浏览器环境');
    
    if (!window.useTaskStore) {
      console.error('❌ 无法访问任务存储');
      return false;
    }
    
    const { tasks, addTask, deleteTask } = window.useTaskStore.getState();
    const initialCount = tasks.length;
    console.log(`📊 初始任务数量: ${initialCount}`);
    
    // 创建测试任务
    console.log('📝 创建测试任务...');
    const testTasks = [];
    
    for (let i = 1; i <= 3; i++) {
      const task = await addTask({
        title: `桌面应用删除测试 ${i}`,
        description: `桌面应用测试任务 ${i}`,
        status: 'pending',
        priority: 'medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ['桌面测试']
      });
      testTasks.push(task);
      console.log(`✅ 创建任务${i}: ${task.title} (ID: ${task.id})`);
    }
    
    // 等待状态更新
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 验证创建
    const afterCreate = window.useTaskStore.getState().tasks.length;
    console.log(`📊 创建后任务数量: ${afterCreate}`);
    
    if (afterCreate !== initialCount + 3) {
      console.error(`❌ 任务创建验证失败: 期望 ${initialCount + 3}, 实际 ${afterCreate}`);
      return false;
    }
    
    console.log('✅ 任务创建成功！');
    console.log('');
    console.log('🖱️ 请手动操作:');
    console.log('1. 使用全选功能选中刚创建的测试任务');
    console.log('2. 点击批量删除按钮');
    console.log('3. 在确认对话框中选择"确定"');
    console.log('4. 观察任务是否被成功删除');
    console.log('');
    console.log('🔍 你可以在控制台看到详细的操作日志');
    
    return true;
    
  } catch (error) {
    console.error('💥 测试失败:', error);
    return false;
  }
}

// 验证删除结果
function verifyDeleteResult(expectedCount) {
  if (!window.useTaskStore) {
    console.error('❌ 无法访问任务存储');
    return;
  }
  
  const { tasks } = window.useTaskStore.getState();
  const currentCount = tasks.length;
  
  console.log('📊 删除验证结果:');
  console.log(`   期望任务数: ${expectedCount}`);
  console.log(`   实际任务数: ${currentCount}`);
  
  if (currentCount === expectedCount) {
    console.log('🎉 批量删除测试成功！任务数量正确');
  } else {
    console.log('❌ 批量删除测试失败！任务数量不匹配');
  }
  
  // 检查是否还有测试任务残留
  const testTasks = tasks.filter(task => 
    task.title.includes('桌面应用删除测试') || 
    (task.tags && task.tags.includes('桌面测试'))
  );
  
  if (testTasks.length === 0) {
    console.log('✅ 所有测试任务都已被删除');
  } else {
    console.log('⚠️ 还有以下测试任务未被删除:');
    testTasks.forEach(task => {
      console.log(`   - ${task.title} (ID: ${task.id})`);
    });
  }
  
  return currentCount === expectedCount && testTasks.length === 0;
}

// 清理残留的测试任务
async function cleanupTestTasks() {
  if (!window.useTaskStore) {
    console.error('❌ 无法访问任务存储');
    return;
  }
  
  const { tasks, deleteTask } = window.useTaskStore.getState();
  const testTasks = tasks.filter(task => 
    task.title.includes('桌面应用删除测试') || 
    task.title.includes('删除测试') ||
    task.title.includes('快速测试') ||
    (task.tags && (
      task.tags.includes('桌面测试') || 
      task.tags.includes('测试') ||
      task.tags.includes('批量测试')
    ))
  );
  
  if (testTasks.length === 0) {
    console.log('✅ 没有发现测试任务');
    return;
  }
  
  console.log(`🧹 发现 ${testTasks.length} 个测试任务，开始清理...`);
  
  for (const task of testTasks) {
    try {
      await deleteTask(task.id.toString());
      console.log(`✅ 清理任务: ${task.title}`);
    } catch (error) {
      console.error(`❌ 清理任务失败: ${task.title}`, error);
    }
  }
  
  console.log('🎉 测试任务清理完成');
}

// 导出到全局
window.testDesktopBatchDelete = testDesktopBatchDelete;
window.verifyDeleteResult = verifyDeleteResult;
window.cleanupTestTasks = cleanupTestTasks;

console.log('🖥️ 桌面应用批量删除测试工具已加载');
console.log('可用命令:');
console.log('- testDesktopBatchDelete() - 创建测试任务并指导手动测试');
console.log('- verifyDeleteResult(expectedCount) - 验证删除结果');
console.log('- cleanupTestTasks() - 清理测试任务');
console.log('');
console.log('💡 使用方法:');
console.log('1. 运行 testDesktopBatchDelete() 创建测试任务');
console.log('2. 按照提示进行手动批量删除操作');
console.log('3. 运行 verifyDeleteResult(initialCount) 验证结果');
