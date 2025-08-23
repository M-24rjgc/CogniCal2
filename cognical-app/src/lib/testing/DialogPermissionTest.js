/**
 * 对话框权限测试脚本
 * 专门测试Tauri对话框权限是否已正确配置
 */

// 测试Tauri环境检测
function testTauriEnvironment() {
  console.log('🔍 测试Tauri环境检测...');
  
  console.log('- window.__TAURI__:', !!window.__TAURI__);
  console.log('- window.__TAURI__.dialog:', !!window.__TAURI__?.dialog);
  console.log('- window.__TAURI__.plugins:', !!window.__TAURI__?.plugins);
  
  if (window.__TAURI__) {
    console.log('✅ Tauri环境检测成功');
    return true;
  } else {
    console.log('❌ Tauri环境检测失败');
    return false;
  }
}

// 测试Tauri对话框API
async function testTauriDialog() {
  console.log('💬 测试Tauri对话框API...');
  
  try {
    if (!window.__TAURI__) {
      console.log('❌ Tauri环境不可用');
      return false;
    }
    
    // 尝试导入dialog模块
    const { ask } = await import('@tauri-apps/plugin-dialog');
    console.log('✅ 对话框模块导入成功');
    
    // 测试ask函数
    console.log('📞 调用Tauri ask对话框...');
    const result = await ask('这是一个权限测试对话框，请点击确定或取消', {
      title: '权限测试',
      kind: 'warning'
    });
    
    console.log('✅ Tauri对话框调用成功，结果:', result);
    return true;
    
  } catch (error) {
    console.error('❌ Tauri对话框测试失败:', error);
    
    // 分析错误类型
    if (error.message && error.message.includes('not allowed')) {
      console.log('🔧 权限错误: 需要检查capabilities配置');
    } else if (error.message && error.message.includes('Failed to fetch')) {
      console.log('📦 模块导入错误: 可能是依赖问题');
    } else {
      console.log('❓ 未知错误:', error.message);
    }
    
    return false;
  }
}

// 测试确认对话框函数
async function testConfirmDialog() {
  console.log('🧪 测试确认对话框函数...');
  
  try {
    // 动态导入确认对话框函数
    const module = await import('../dialog/ConfirmationDialog');
    const { showConfirmDialog } = module;
    
    console.log('📞 调用showConfirmDialog...');
    const result = await showConfirmDialog(
      '这是一个确认对话框测试，请选择确定或取消',
      '对话框测试'
    );
    
    console.log('✅ 确认对话框测试成功，结果:', result);
    return true;
    
  } catch (error) {
    console.error('❌ 确认对话框测试失败:', error);
    return false;
  }
}

// 批量删除权限完整测试
async function fullPermissionTest() {
  console.log('🏥 开始对话框权限完整测试...');
  console.log('='.repeat(50));
  
  // 步骤1: 环境检测
  const envOK = testTauriEnvironment();
  
  // 步骤2: Tauri对话框API测试
  const tauriDialogOK = await testTauriDialog();
  
  // 步骤3: 确认对话框函数测试
  const confirmDialogOK = await testConfirmDialog();
  
  // 输出测试结果
  console.log('\n📋 权限测试结果摘要:');
  console.log('='.repeat(50));
  console.log('✅ Tauri环境:', envOK ? '正常' : '异常');
  console.log('✅ Tauri对话框API:', tauriDialogOK ? '正常' : '异常');
  console.log('✅ 确认对话框函数:', confirmDialogOK ? '正常' : '异常');
  
  const allTestsPass = envOK && tauriDialogOK && confirmDialogOK;
  
  if (allTestsPass) {
    console.log('\n🎉 所有权限测试通过！批量删除功能应该可以正常工作！');
  } else {
    console.log('\n❌ 部分测试失败，批量删除可能仍有问题');
    
    if (!envOK) {
      console.log('🔧 建议: 检查是否在Tauri环境中运行');
    }
    if (!tauriDialogOK) {
      console.log('🔧 建议: 检查capabilities配置中的dialog权限');
    }
    if (!confirmDialogOK) {
      console.log('🔧 建议: 检查ConfirmationDialog.ts实现');
    }
  }
  
  console.log('='.repeat(50));
  return allTestsPass;
}

// 导出到全局
window.testTauriEnvironment = testTauriEnvironment;
window.testTauriDialog = testTauriDialog;
window.testConfirmDialog = testConfirmDialog;
window.fullPermissionTest = fullPermissionTest;

console.log('🔧 对话框权限测试工具已加载');
console.log('可用命令:');
console.log('- testTauriEnvironment() - 测试Tauri环境');
console.log('- testTauriDialog() - 测试Tauri对话框API');
console.log('- testConfirmDialog() - 测试确认对话框函数');
console.log('- fullPermissionTest() - 完整权限测试');
console.log('');
console.log('💡 建议使用: fullPermissionTest()');