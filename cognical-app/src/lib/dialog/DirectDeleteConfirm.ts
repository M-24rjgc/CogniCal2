/**
 * 直接删除确认 - 用于测试
 * 不使用任何对话框，直接返回true进行删除
 */
export async function directDeleteConfirm(): Promise<boolean> {
  console.log("=== 直接删除测试模式 ===");
  console.log("环境信息:", {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    isTauri: !!(window as any).__TAURI__,
    windowExists: typeof window !== "undefined",
  });

  // 直接返回true，跳过确认对话框
  console.log("直接确认删除（测试模式）");
  return true;
}
