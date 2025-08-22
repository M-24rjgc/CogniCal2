/**
 * 环境检测工具
 */

// 检查是否在Tauri环境中
export function isTauriEnvironment(): boolean {
  // 检查window.__TAURI__对象
  if (typeof window !== 'undefined' && window.__TAURI__) {
    return true;
  }
  
  // 检查是否有Tauri特有的全局变量
  if (typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__) {
    return true;
  }
  
  // 检查用户代理字符串
  if (typeof navigator !== 'undefined' && navigator.userAgent.includes('Tauri')) {
    return true;
  }
  
  return false;
}

// 异步检查Tauri环境（通过API调用）
export async function checkTauriEnvironmentAsync(): Promise<boolean> {
  try {
    // 首先使用同步检测
    if (isTauriEnvironment()) {
      return true;
    }
    
    // 尝试导入和调用Tauri API
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('parse_natural_language', { input: 'test' });
    return true;
  } catch (error) {
    return false;
  }
}

// 获取环境信息
export function getEnvironmentInfo() {
  const isTauri = isTauriEnvironment();
  
  return {
    isTauri,
    platform: isTauri ? 'tauri' : 'browser',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    hasWindow: typeof window !== 'undefined',
    hasTauriGlobal: typeof window !== 'undefined' && !!window.__TAURI__,
    hasTauriInternals: typeof window !== 'undefined' && !!(window as any).__TAURI_INTERNALS__
  };
}