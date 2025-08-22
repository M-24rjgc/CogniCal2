import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 检查当前环境是否为Tauri应用
 * @returns {boolean} 如果是Tauri环境则返回true，否则返回false
 */
export function canUseTauri(): boolean {
  try {
    // 检查基本的Tauri环境
    if (typeof window === "undefined" || !window.__TAURI__) {
      return false;
    }

    // 检查Tauri核心API是否可用
    const tauri = window.__TAURI__;
    return tauri.core !== undefined && typeof tauri.core.invoke === "function";
  } catch (error) {
    console.warn("Tauri环境检测失败:", error);
    return false;
  }
}

/**
 * 检查当前环境是否可以使用SQLite
 * @returns {boolean} 如果可以使用SQLite则返回true，否则返回false
 */
export function canUseSQLite(): boolean {
  if (!canUseTauri()) {
    return false;
  }

  try {
    const tauri = window.__TAURI__;
    if (!tauri) {
      return false;
    }
    
    // 检查SQL插件是否可用
    const sqlModule = tauri.sql || tauri.plugins?.sql;
    if (sqlModule) {
      return true;
    }

    // 如果有Tauri环境但没有SQL插件，仍然可以尝试使用
    // 这样可以避免在开发环境中的误判
    return true;
  } catch (error) {
    console.warn("SQLite可用性检测失败:", error);
    return false;
  }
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
