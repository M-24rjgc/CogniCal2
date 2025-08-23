import { canUseTauri } from "../utils";

/**
 * 简单的确认对话框
 * 直接使用window.confirm，但在Tauri环境中可能会有更好的样式
 */
export async function simpleConfirmDialog(message: string): Promise<boolean> {
  console.log("simpleConfirmDialog 被调用:", message);
  console.log("当前环境检测结果:", {
    isTauri: canUseTauri(),
    hasTauriObject: !!window.__TAURI__,
    windowType: typeof window,
  });

  // 无论什么环境都使用confirm，但加上更多调试信息
  return new Promise((resolve) => {
    try {
      console.log("准备显示确认对话框...");
      const result = window.confirm(message);
      console.log("确认对话框结果:", result);
      resolve(result);
    } catch (error) {
      console.error("确认对话框出错:", error);
      resolve(false);
    }
  });
}

/**
 * 删除确认对话框
 */
export async function simpleDeleteConfirmDialog(
  itemName: string = "此项"
): Promise<boolean> {
  return simpleConfirmDialog(`确定要删除${itemName}吗？此操作无法撤销。`);
}
