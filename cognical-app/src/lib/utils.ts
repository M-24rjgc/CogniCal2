import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { 
  isTauriEnvironment, 
  canUseSQLite as unifiedCanUseSQLite 
} from "./environment/UnifiedEnvironmentDetector";

// 重新导出统一的环境检测函数
export { 
  isTauriEnvironment,
  getEnvironmentInfo,
  checkTauriEnvironmentAsync 
} from "./utils/environment";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 检查当前环境是否为Tauri应用（使用统一环境检测器）
 * @deprecated 请直接使用 isTauriEnvironment() 函数
 * @returns {boolean} 如果是Tauri环境则返回true，否则返回false
 */
export function canUseTauri(): boolean {
  return isTauriEnvironment();
}

/**
 * 检查当前环境是否可以使用SQLite（使用统一环境检测器）
 * @returns {boolean} 如果可以使用SQLite则返回true，否则返回false
 */
export function canUseSQLite(): boolean {
  return unifiedCanUseSQLite();
}

/**
 * 格式化日期为本地字符串
 * @param {string | Date} date 日期字符串或Date对象
 * @param {Intl.DateTimeFormatOptions} options 格式化选项
 * @returns {string} 格式化后的日期字符串
 */
export function formatDate(
  date: string | Date,
  options?: Intl.DateTimeFormatOptions
): string {
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return dateObj.toLocaleDateString(
    "zh-CN",
    options || {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );
}

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}
