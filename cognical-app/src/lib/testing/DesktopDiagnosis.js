/**
 * 桌面应用批量删除问题诊断脚本
 * 专门用于诊断桌面应用中批量删除不工作的原因
 */

// 诊断环境差异
function diagnoseEnvironment() {
  console.log('🔍 开始桌面应用环境诊断...');
  console.log('='.repeat(50));
  
  // 检查基础环境
  console.log('📋 基础环境信息:');
  console.log('  - User Agent:', navigator.userAgent);
  console.log('  - 是否为Tauri环境:', !!window.__TAURI__);
  console.log('  - Tauri版本:', window.__TAURI__ ? window.__TAURI__.version : 'N/A');
  
  // 检查任务存储
  console.log('\n📦 任务存储检查:');
  console.log('  - useTaskStore可用:', !!window.useTaskStore);
  
  if (window.useTaskStore) {
    const { tasks, deleteTask, updateTask } = window.useTaskStore.getState();
    console.log('  - 当前任务数量:', tasks.length);
    console.log('  - deleteTask函数类型:', typeof deleteTask);
    console.log('  - updateTask函数类型:', typeof updateTask);
  }
  
  // 检查UI元素
  console.log('\n🖼️ UI元素检查:');
  
  const batchPanel = document.querySelector('.border-blue-200.bg-blue-50');
  console.log('  - 批量操作面板:', batchPanel ? '✅ 存在' : '❌ 不存在');
  
  const deleteButton = document.querySelector('button[variant="destructive"]') ||
                      Array.from(document.querySelectorAll('button')).find(btn => 
                        btn.textContent && btn.textContent.includes('删除')
                      );
  console.log('  - 删除按钮:', deleteButton ? '✅ 存在' : '❌ 不存在');
  
  const checkboxes = document.querySelectorAll('input[type="checkbox"]');
  console.log('  - 复选框数量:', checkboxes.length);
  
  console.log('='.repeat(50));
}

// 测试单个任务删除
async function testSingleDelete() {
  console.log('🧪 测试单个任务删除功能...');
  
  try {
    if (!window.useTaskStore) {
      console.error('❌ 无法访问任务存储');
      return false;
    }
    
    const { tasks, addTask, deleteTask } = window.useTaskStore.getState();
    const initialCount = tasks.length;
    
    // 创建测试任务
    const testTask = await addTask({
      title: '单删测试任务',
      description: '测试单个删除功能',
      status: 'pending',
      priority: 'low',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    console.log('✅ 测试任务已创建:', testTask.id);
    
    // 等待状态更新
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // 删除任务
    console.log('🗑️ 执行删除...');
    await deleteTask(testTask.id);
    
    // 等待状态更新
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // 验证删除结果
    const { tasks: finalTasks } = window.useTaskStore.getState();
    const success = finalTasks.length === initialCount;
    
    console.log(success ? '✅ 单个删除测试成功' : '❌ 单个删除测试失败');
    console.log(`任务数量: ${initialCount} -> ${finalTasks.length}`);
    
    return success;
    
  } catch (error) {
    console.error('❌ 单个删除测试异常:', error);
    return false;
  }
}

// 测试确认对话框
async function testConfirmDialog() {
  console.log('💬 测试确认对话框...');
  
  try {
    // 动态导入确认对话框函数
    const module = await import('../dialog/ConfirmationDialog');
    const { showConfirmDialog } = module;
    
    console.log('📞 调用确认对话框...');
    const result = await showConfirmDialog(
      '这是一个测试确认对话框，请点击确定或取消',
      '对话框测试'
    );
    
    console.log('📝 确认对话框结果:', result);
    return true;
    
  } catch (error) {
    console.error('❌ 确认对话框测试失败:', error);
    return false;
  }
}

// 监听批量删除操作
function monitorBatchDelete() {
  console.log('👁️ 开始监听批量删除操作...');
  
  // 劫持console.log来捕获日志
  const originalLog = console.log;
  const batchDeleteLogs = [];
  
  console.log = function(...args) {
    const message = args.join(' ');
    if (message.includes('批量删除') || message.includes('handleBatchAction') || message.includes('🗑️')) {
      batchDeleteLogs.push({
        time: new Date().toISOString(),
        message: message
      });
    }
    originalLog.apply(console, args);
  };
  
  // 5秒后恢复console.log并输出监听结果
  setTimeout(() => {
    console.log = originalLog;
    
    console.log('\n📊 批量删除操作监听结果:');
    if (batchDeleteLogs.length === 0) {
      console.log('❌ 未检测到任何批量删除相关日志');
    } else {
      console.log(`✅ 检测到 ${batchDeleteLogs.length} 条相关日志:`);
      batchDeleteLogs.forEach((log, index) => {
        console.log(`  ${index + 1}. [${log.time}] ${log.message}`);
      });
    }
  }, 5000);
  
  console.log('⏱️ 监听5秒钟，请执行批量删除操作...');
}

// 完整诊断流程
async function fullDiagnosis() {
  console.log('🏥 开始完整诊断流程...');
  
  // 步骤1: 环境诊断
  diagnoseEnvironment();
  
  // 步骤2: 单个删除测试
  const singleDeleteOK = await testSingleDelete();
  
  // 步骤3: 确认对话框测试
  const dialogOK = await testConfirmDialog();
  
  // 步骤4: 开始监听
  monitorBatchDelete();
  
  // 输出诊断结果摘要
  console.log('\n📋 诊断结果摘要:');
  console.log('  - 单个删除功能:', singleDeleteOK ? '✅ 正常' : '❌ 异常');
  console.log('  - 确认对话框:', dialogOK ? '✅ 正常' : '❌ 异常');
  console.log('  - 批量删除监听: 正在进行中...');
  
  return { singleDeleteOK, dialogOK };
}

// 导出到全局
window.diagnoseEnvironment = diagnoseEnvironment;
window.testSingleDelete = testSingleDelete;
window.testConfirmDialog = testConfirmDialog;
window.monitorBatchDelete = monitorBatchDelete;
window.fullDiagnosis = fullDiagnosis;

console.log('🏥 桌面应用诊断工具已加载');
console.log('可用命令:');
console.log('- diagnoseEnvironment() - 诊断环境信息');
console.log('- testSingleDelete() - 测试单个删除');
console.log('- testConfirmDialog() - 测试确认对话框');
console.log('- monitorBatchDelete() - 监听批量删除操作');
console.log('- fullDiagnosis() - 运行完整诊断');
console.log('');
console.log('💡 建议使用: fullDiagnosis()');