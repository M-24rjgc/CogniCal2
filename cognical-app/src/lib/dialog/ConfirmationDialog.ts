import { ask } from "@tauri-apps/plugin-dialog";
import { canUseTauri } from "../utils";

/**
 * 检测是否可以使用Tauri dialog
 */
function canUseTauriDialog(): boolean {
  try {
    console.log("环境检测开始...");

    // 检查window.__TAURI__
    if (typeof window === "undefined") {
      console.log("window未定义，不是浏览器环境");
      return false;
    }

    console.log("window.__TAURI__存在:", !!window.__TAURI__);
    console.log("canUseTauri()结果:", canUseTauri());

    if (!window.__TAURI__) {
      console.log("window.__TAURI__不存在，使用浏览器环境");
      return false;
    }

    // 检查dialog插件是否可用
    const hasDialogPlugin =
      window.__TAURI__.dialog || window.__TAURI__.plugins?.dialog;
    console.log("dialog插件可用:", !!hasDialogPlugin);

    return canUseTauri() && !!hasDialogPlugin;
  } catch (error) {
    console.error("环境检测失败:", error);
    return false;
  }
}

/**
 * 显示确认对话框
 * 在Tauri环境中使用原生对话框，在浏览器中使用confirm()
 * @param message 要显示的消息
 * @param title 对话框标题（可选，仅在Tauri环境中生效）
 * @returns Promise<boolean> 用户是否确认
 */
export async function showConfirmDialog(
  message: string,
  title: string = "确认"
): Promise<boolean> {
  try {
    const useTauri = canUseTauriDialog();
    console.log("最终决定使用Tauri对话框:", useTauri);

    if (useTauri) {
      // 在Tauri环境中使用原生对话框
      console.log("使用Tauri原生确认对话框:", { title, message });
      const result = await ask(message, {
        title,
        kind: "warning",
      });
      console.log("Tauri对话框结果:", result);
      return result;
    } else {
      // 在浏览器环境中使用confirm()
      console.log("使用浏览器确认对话框:", message);
      const result = window.confirm(message);
      console.log("浏览器对话框结果:", result);
      return result;
    }
  } catch (error) {
    console.error("显示确认对话框失败:", error);
    // 降级到浏览器的confirm()
    console.log("降级到浏览器确认对话框");
    return window.confirm(message);
  }
}

/**
 * 显示删除确认对话框
 * @param itemName 要删除的项目名称
 * @returns Promise<boolean> 用户是否确认删除
 */
export async function showDeleteConfirmDialog(
  itemName: string = "此项"
): Promise<boolean> {
  return showConfirmDialog(
    `确定要删除${itemName}吗？此操作无法撤销。`,
    "确认删除"
  );
}
