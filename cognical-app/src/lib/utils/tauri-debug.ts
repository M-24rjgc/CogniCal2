/**
 * Tauri调试工具
 */
import { serviceLocator } from '../../lib/services/ServiceLocator';

// 检查Tauri全局对象
export function checkTauriGlobals() {
  console.log('=== Tauri 全局对象检查 ===');
  console.log('window:', typeof window);
  console.log('window.__TAURI__:', typeof window.__TAURI__, window.__TAURI__);
  console.log('window.__TAURI_INTERNALS__:', typeof (window as any).__TAURI_INTERNALS__, (window as any).__TAURI_INTERNALS__);
  
  if (window.__TAURI__) {
    console.log('__TAURI__ 详细信息:');
    console.log('- core:', window.__TAURI__.core);
    console.log('- invoke:', typeof window.__TAURI__.core?.invoke);
    console.log('- 所有属性:', Object.keys(window.__TAURI__));
  }
  
  console.log('navigator.userAgent:', navigator.userAgent);
  console.log('========================');
}

// 测试Tauri API调用
export async function testTauriAPI() {
  console.log('=== Tauri API 测试 ===');
  
  try {
    // 尝试导入Tauri API
    const { invoke } = await import('@tauri-apps/api/core');
    console.log('✅ Tauri API 导入成功');
    
    // 尝试调用命令
    const result = await serviceLocator.getErrorHandler().handleTauriCommand(
      () => invoke('parse_natural_language', { input: 'test' }),
      {
        showNotification: false,
        logError: true,
        retryCount: 1,
        retryDelay: 100
      }
    );
    
    if (result !== null) {
      console.log('✅ Tauri 命令调用成功:', result);
      return true;
    } else {
      console.log('❌ Tauri 命令调用失败');
      return false;
    }
  } catch (error) {
    console.log('❌ Tauri API 测试失败:', error);
    return false;
  }
}

// 综合环境检测
export async function debugTauriEnvironment() {
  checkTauriGlobals();
  const apiWorking = await testTauriAPI();
  
  return {
    hasGlobals: !!window.__TAURI__,
    apiWorking,
    userAgent: navigator.userAgent
  };
}