import { Task } from "../../types/Task";
import { createComponentLogger } from "../logging";

/**
 * 数据库输入验证器 - 确保输入数据的安全性和有效性
 */
export class InputValidator {
  private static logger = createComponentLogger("InputValidator");

  // 危险字符和关键词检测
  private static readonly DANGEROUS_PATTERNS = [
    /('|(\-\-)|(;)|(\|)|(\*)|(%))/i,
    /(union|select|insert|update|delete|drop|create|alter|exec|execute)/i,
    /(script|javascript|vbscript|onload|onerror)/i,
  ];

  // 字段长度限制
  private static readonly FIELD_LIMITS = {
    title: 200,
    description: 2000,
    category: 50,
    tags: 500, // JSON字符串长度
    settingKey: 100,
    settingValue: 1000,
  };

  /**
   * 验证任务数据
   * @param task 任务对象
   * @throws Error 如果验证失败
   */
  static validateTask(task: Partial<Task>): void {
    if (!task) {
      throw new Error("任务数据不能为空");
    }

    // 验证必填字段
    if (!task.title || typeof task.title !== "string") {
      throw new Error("任务标题不能为空且必须为字符串");
    }

    // 验证字段长度
    this.validateFieldLength("title", task.title, this.FIELD_LIMITS.title);

    if (task.description) {
      this.validateFieldLength(
        "description",
        task.description,
        this.FIELD_LIMITS.description
      );
    }

    if (task.category) {
      this.validateFieldLength(
        "category",
        task.category,
        this.FIELD_LIMITS.category
      );
    }

    // 验证危险内容
    this.validateSafeContent("title", task.title);
    if (task.description) {
      this.validateSafeContent("description", task.description);
    }
    if (task.category) {
      this.validateSafeContent("category", task.category);
    }

    // 验证枚举值
    if (
      task.status &&
      !["pending", "in-progress", "completed"].includes(task.status)
    ) {
      throw new Error("无效的任务状态");
    }

    if (task.priority && !["low", "medium", "high"].includes(task.priority)) {
      throw new Error("无效的任务优先级");
    }

    // 验证数字字段
    if (task.id !== undefined && (!Number.isInteger(task.id) || task.id < 0)) {
      throw new Error("任务ID必须为非负整数");
    }

    if (
      task.estimatedTime !== undefined &&
      (!Number.isInteger(task.estimatedTime) || task.estimatedTime < 0)
    ) {
      throw new Error("预估时间必须为非负整数");
    }

    if (
      task.actualTime !== undefined &&
      (!Number.isInteger(task.actualTime) || task.actualTime < 0)
    ) {
      throw new Error("实际时间必须为非负整数");
    }

    // 验证日期格式
    if (task.dueDate && !this.isValidISODate(task.dueDate)) {
      throw new Error("截止日期格式无效");
    }

    if (task.completedAt && !this.isValidISODate(task.completedAt)) {
      throw new Error("完成时间格式无效");
    }

    // 验证标签
    if (task.tags) {
      this.validateTags(task.tags);
    }
  }

  /**
   * 验证设置数据
   * @param key 设置键
   * @param value 设置值
   */
  static validateSetting(key: string, value: string): void {
    if (!key || typeof key !== "string") {
      throw new Error("设置键不能为空且必须为字符串");
    }

    if (value === null || value === undefined) {
      throw new Error("设置值不能为空");
    }

    this.validateFieldLength("settingKey", key, this.FIELD_LIMITS.settingKey);
    this.validateFieldLength(
      "settingValue",
      String(value),
      this.FIELD_LIMITS.settingValue
    );

    this.validateSafeContent("settingKey", key);
    this.validateSafeContent("settingValue", String(value));
  }

  /**
   * 验证ID
   * @param id 待验证的ID
   */
  static validateId(id: number | string): void {
    if (id === null || id === undefined) {
      throw new Error("ID不能为空");
    }

    const numId = typeof id === "string" ? parseInt(id, 10) : id;

    if (isNaN(numId) || !Number.isInteger(numId) || numId <= 0) {
      throw new Error("ID必须为正整数");
    }

    if (numId > Number.MAX_SAFE_INTEGER) {
      throw new Error("ID超出安全范围");
    }
  }

  /**
   * 验证ID数组（用于批量操作）
   * @param ids ID数组
   * @param maxCount 最大数量限制
   */
  static validateIdArray(ids: number[], maxCount: number = 1000): void {
    if (!Array.isArray(ids)) {
      throw new Error("ID列表必须为数组");
    }

    if (ids.length === 0) {
      throw new Error("ID列表不能为空");
    }

    if (ids.length > maxCount) {
      throw new Error(`ID列表长度不能超过 ${maxCount}`);
    }

    for (const id of ids) {
      if (!Number.isInteger(id) || id < 0) {
        throw new Error("所有ID必须为非负整数");
      }
    }

    // 检查重复ID
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      throw new Error("ID列表中存在重复项");
    }
  }

  /**
   * 验证查询参数
   * @param params 查询参数
   */
  static validateQueryParams(params: Record<string, any>): void {
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") {
        this.validateSafeContent(key, value);
      }
    }
  }

  /**
   * 验证字段长度
   * @param fieldName 字段名
   * @param value 字段值
   * @param maxLength 最大长度
   */
  private static validateFieldLength(
    fieldName: string,
    value: string,
    maxLength: number
  ): void {
    if (value.length > maxLength) {
      throw new Error(`${fieldName} 长度不能超过 ${maxLength} 个字符`);
    }
  }

  /**
   * 验证内容安全性
   * @param fieldName 字段名
   * @param value 字段值
   */
  private static validateSafeContent(fieldName: string, value: string): void {
    for (const pattern of this.DANGEROUS_PATTERNS) {
      if (pattern.test(value)) {
        this.logger.warn(`检测到潜在危险内容`, {
          action: "validateSafeContent",
          fieldName,
          pattern: pattern.toString(),
        });
        throw new Error(`${fieldName} 包含不安全的内容`);
      }
    }
  }

  /**
   * 验证ISO日期格式
   * @param dateString 日期字符串
   */
  private static isValidISODate(dateString: string): boolean {
    const date = new Date(dateString);
    return (
      date instanceof Date &&
      !isNaN(date.getTime()) &&
      dateString === date.toISOString()
    );
  }

  /**
   * 验证标签数组
   * @param tags 标签数组
   */
  private static validateTags(tags: string[]): void {
    if (!Array.isArray(tags)) {
      throw new Error("标签必须为数组");
    }

    if (tags.length > 20) {
      throw new Error("标签数量不能超过20个");
    }

    for (const tag of tags) {
      if (typeof tag !== "string") {
        throw new Error("所有标签必须为字符串");
      }

      if (tag.length > 30) {
        throw new Error("单个标签长度不能超过30个字符");
      }

      this.validateSafeContent("tag", tag);
    }
  }

  /**
   * 清理和转义字符串（用于日志输出）
   * @param input 输入字符串
   */
  static sanitizeForLog(input: string): string {
    return input
      .replace(/[<>"'&]/g, (match) => {
        const escapeMap: Record<string, string> = {
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#x27;",
          "&": "&amp;",
        };
        return escapeMap[match] || match;
      })
      .substring(0, 100); // 限制日志长度
  }
}
