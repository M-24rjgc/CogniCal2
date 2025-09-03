/**
 * 错误通知服务
 * 负责向用户显示友好的错误消息和通知
 */

import {
  UnifiedError,
  ErrorType,
  ErrorSeverity,
  ErrorNotificationConfig,
  DEFAULT_NOTIFICATION_CONFIG,
  USER_FRIENDLY_MESSAGES,
} from "./ErrorTypes";
import { logger } from "../logging/Logger";

/**
 * 通知类型
 */
export enum NotificationType {
  TOAST = "TOAST",
  MODAL = "MODAL",
  BANNER = "BANNER",
  INLINE = "INLINE",
}

/**
 * 通知选项
 */
export interface NotificationOptions {
  type: NotificationType;
  title: string;
  message: string;
  severity: ErrorSeverity;
  duration?: number;
  persistent?: boolean;
  actions?: NotificationAction[];
  details?: string;
  canDismiss?: boolean;
  position?: "top" | "bottom" | "center";
  showIcon?: boolean;
  showProgress?: boolean;
}

/**
 * 通知操作
 */
export interface NotificationAction {
  label: string;
  action: () => void | Promise<void>;
  style?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}

/**
 * 活跃通知
 */
interface ActiveNotification {
  id: string;
  options: NotificationOptions;
  timestamp: number;
  dismissed: boolean;
  timeoutId?: number;
}

/**
 * 错误通知服务类
 */
export class ErrorNotificationService {
  private static instance: ErrorNotificationService;
  private config: ErrorNotificationConfig;
  private activeNotifications: Map<string, ActiveNotification> = new Map();
  private notificationContainer?: HTMLElement;
  private toastService?: any; // 外部Toast服务
  private modalService?: any; // 外部Modal服务

  private constructor(config: Partial<ErrorNotificationConfig> = {}) {
    this.config = { ...DEFAULT_NOTIFICATION_CONFIG, ...config };
    this.initializeContainer();
  }

  public static getInstance(
    config?: Partial<ErrorNotificationConfig>
  ): ErrorNotificationService {
    if (!ErrorNotificationService.instance) {
      ErrorNotificationService.instance = new ErrorNotificationService(config);
    }
    return ErrorNotificationService.instance;
  }

  /**
   * 设置外部服务
   */
  public setServices(services: {
    toastService?: any;
    modalService?: any;
  }): void {
    this.toastService = services.toastService;
    this.modalService = services.modalService;
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<ErrorNotificationConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 显示错误通知
   */
  public async showErrorNotification(error: UnifiedError): Promise<string> {
    const notificationOptions = this.createNotificationOptions(error);
    return this.showNotification(notificationOptions);
  }

  /**
   * 显示通知
   */
  public async showNotification(options: NotificationOptions): Promise<string> {
    const notificationId = this.generateNotificationId();

    // 检查是否有重复通知
    if (this.isDuplicateNotification(options)) {
      logger.debug("Duplicate notification suppressed", { options });
      return "";
    }

    const activeNotification: ActiveNotification = {
      id: notificationId,
      options,
      timestamp: Date.now(),
      dismissed: false,
    };

    this.activeNotifications.set(notificationId, activeNotification);

    try {
      switch (options.type) {
        case NotificationType.TOAST:
          await this.showToastNotification(activeNotification);
          break;
        case NotificationType.MODAL:
          await this.showModalNotification(activeNotification);
          break;
        case NotificationType.BANNER:
          await this.showBannerNotification(activeNotification);
          break;
        case NotificationType.INLINE:
          await this.showInlineNotification(activeNotification);
          break;
        default:
          await this.showToastNotification(activeNotification);
      }

      // 设置自动关闭
      if (!options.persistent && options.duration && options.duration > 0) {
        activeNotification.timeoutId = window.setTimeout(() => {
          this.dismissNotification(notificationId);
        }, options.duration);
      }

      logger.debug("Notification shown", {
        id: notificationId,
        type: options.type,
        title: options.title,
      });

      return notificationId;
    } catch (error) {
      logger.error("Failed to show notification", error);
      this.activeNotifications.delete(notificationId);
      throw error;
    }
  }

  /**
   * 关闭通知
   */
  public dismissNotification(notificationId: string): boolean {
    const notification = this.activeNotifications.get(notificationId);
    if (!notification || notification.dismissed) {
      return false;
    }

    notification.dismissed = true;

    // 清除定时器
    if (notification.timeoutId) {
      clearTimeout(notification.timeoutId);
    }

    // 移除DOM元素
    this.removeNotificationElement(notificationId);

    // 从活跃通知中移除
    this.activeNotifications.delete(notificationId);

    logger.debug("Notification dismissed", { id: notificationId });

    return true;
  }

  /**
   * 关闭所有通知
   */
  public dismissAllNotifications(): void {
    const notificationIds = Array.from(this.activeNotifications.keys());
    notificationIds.forEach((id) => this.dismissNotification(id));
  }

  /**
   * 关闭指定类型的通知
   */
  public dismissNotificationsByType(type: NotificationType): void {
    const notificationsToRemove = Array.from(this.activeNotifications.entries())
      .filter(([_, notification]) => notification.options.type === type)
      .map(([id, _]) => id);

    notificationsToRemove.forEach((id) => this.dismissNotification(id));
  }

  /**
   * 获取活跃通知
   */
  public getActiveNotifications(): ActiveNotification[] {
    return Array.from(this.activeNotifications.values()).filter(
      (notification) => !notification.dismissed
    );
  }

  /**
   * 创建通知选项
   */
  private createNotificationOptions(error: UnifiedError): NotificationOptions {
    const template =
      USER_FRIENDLY_MESSAGES[error.type] ||
      USER_FRIENDLY_MESSAGES[ErrorType.UNKNOWN];

    // 根据错误严重程度选择通知类型
    const notificationType = this.getNotificationTypeForSeverity(
      error.severity
    );

    // 创建操作按钮
    const actions: NotificationAction[] = [];

    // 添加重试按钮（如果可以重试）
    if (error.canRetry && (error.retryCount || 0) < (error.maxRetries || 3)) {
      actions.push({
        label: "重试",
        action: () => this.handleRetryAction(error),
        style: "primary",
      });
    }

    // 添加详情按钮（开发模式）
    if (this.config.showDetails && error.stack) {
      actions.push({
        label: "详情",
        action: () => this.showErrorDetails(error),
        style: "secondary",
      });
    }

    // 添加建议操作
    error.suggestions.slice(0, 2).forEach((suggestion) => {
      actions.push({
        label: suggestion,
        action: () => this.handleSuggestionAction(error, suggestion),
        style: "secondary",
      });
    });

    return {
      type: notificationType,
      title: template.title,
      message: error.userMessage,
      severity: error.severity,
      duration: this.getDurationForSeverity(error.severity),
      persistent: error.severity === ErrorSeverity.CRITICAL,
      actions,
      details: this.config.showDetails ? error.stack : undefined,
      canDismiss: this.config.allowDismiss,
      position: this.config.position,
      showIcon: true,
      showProgress: !error.canRetry,
    };
  }

  /**
   * 根据严重程度获取通知类型
   */
  private getNotificationTypeForSeverity(
    severity: ErrorSeverity
  ): NotificationType {
    switch (severity) {
      case ErrorSeverity.CRITICAL:
        return NotificationType.MODAL;
      case ErrorSeverity.HIGH:
        return NotificationType.BANNER;
      case ErrorSeverity.MEDIUM:
        return NotificationType.TOAST;
      case ErrorSeverity.LOW:
        return NotificationType.TOAST;
      default:
        return NotificationType.TOAST;
    }
  }

  /**
   * 根据严重程度获取持续时间
   */
  private getDurationForSeverity(severity: ErrorSeverity): number {
    switch (severity) {
      case ErrorSeverity.CRITICAL:
        return 0; // 持久显示
      case ErrorSeverity.HIGH:
        return 10000; // 10秒
      case ErrorSeverity.MEDIUM:
        return 5000; // 5秒
      case ErrorSeverity.LOW:
        return 3000; // 3秒
      default:
        return this.config.toastDuration;
    }
  }

  /**
   * 显示Toast通知
   */
  private async showToastNotification(
    notification: ActiveNotification
  ): Promise<void> {
    if (this.toastService) {
      // 使用外部Toast服务
      this.toastService.show({
        id: notification.id,
        title: notification.options.title,
        message: notification.options.message,
        type: this.mapSeverityToToastType(notification.options.severity),
        duration: notification.options.duration,
        actions: notification.options.actions,
      });
    } else {
      // 使用内置Toast实现
      this.createToastElement(notification);
    }
  }

  /**
   * 显示Modal通知
   */
  private async showModalNotification(
    notification: ActiveNotification
  ): Promise<void> {
    if (this.modalService) {
      // 使用外部Modal服务
      this.modalService.show({
        id: notification.id,
        title: notification.options.title,
        content: notification.options.message,
        type: "error",
        actions: notification.options.actions,
        persistent: notification.options.persistent,
      });
    } else {
      // 使用内置Modal实现
      this.createModalElement(notification);
    }
  }

  /**
   * 显示Banner通知
   */
  private async showBannerNotification(
    notification: ActiveNotification
  ): Promise<void> {
    this.createBannerElement(notification);
  }

  /**
   * 显示内联通知
   */
  private async showInlineNotification(
    notification: ActiveNotification
  ): Promise<void> {
    this.createInlineElement(notification);
  }

  /**
   * 创建Toast元素
   */
  private createToastElement(notification: ActiveNotification): void {
    const toast = document.createElement("div");
    toast.id = `notification-${notification.id}`;
    toast.className = `error-toast error-toast-${notification.options.severity.toLowerCase()}`;

    toast.innerHTML = `
      <div class="error-toast-content">
        ${
          notification.options.showIcon
            ? this.getIconForSeverity(notification.options.severity)
            : ""
        }
        <div class="error-toast-text">
          <div class="error-toast-title">${notification.options.title}</div>
          <div class="error-toast-message">${notification.options.message}</div>
        </div>
        ${
          notification.options.canDismiss
            ? '<button class="error-toast-close">×</button>'
            : ""
        }
      </div>
      ${this.createActionsHTML(notification.options.actions || [])}
    `;

    // 添加事件监听器
    this.addToastEventListeners(toast, notification);

    // 添加到容器
    if (this.notificationContainer) {
      this.notificationContainer.appendChild(toast);
    }

    // 添加动画
    setTimeout(() => toast.classList.add("show"), 10);
  }

  /**
   * 创建Modal元素
   */
  private createModalElement(notification: ActiveNotification): void {
    const modal = document.createElement("div");
    modal.id = `notification-${notification.id}`;
    modal.className = "error-modal-overlay";

    modal.innerHTML = `
      <div class="error-modal">
        <div class="error-modal-header">
          <h3>${notification.options.title}</h3>
          ${
            notification.options.canDismiss
              ? '<button class="error-modal-close">×</button>'
              : ""
          }
        </div>
        <div class="error-modal-body">
          <p>${notification.options.message}</p>
          ${
            notification.options.details
              ? `<details><summary>技术详情</summary><pre>${notification.options.details}</pre></details>`
              : ""
          }
        </div>
        <div class="error-modal-footer">
          ${this.createActionsHTML(notification.options.actions || [])}
        </div>
      </div>
    `;

    // 添加事件监听器
    this.addModalEventListeners(modal, notification);

    // 添加到body
    document.body.appendChild(modal);

    // 添加动画
    setTimeout(() => modal.classList.add("show"), 10);
  }

  /**
   * 创建Banner元素
   */
  private createBannerElement(notification: ActiveNotification): void {
    const banner = document.createElement("div");
    banner.id = `notification-${notification.id}`;
    banner.className = `error-banner error-banner-${notification.options.severity.toLowerCase()}`;

    banner.innerHTML = `
      <div class="error-banner-content">
        ${
          notification.options.showIcon
            ? this.getIconForSeverity(notification.options.severity)
            : ""
        }
        <div class="error-banner-text">
          <strong>${notification.options.title}</strong>
          <span>${notification.options.message}</span>
        </div>
        <div class="error-banner-actions">
          ${this.createActionsHTML(notification.options.actions || [])}
        </div>
        ${
          notification.options.canDismiss
            ? '<button class="error-banner-close">×</button>'
            : ""
        }
      </div>
    `;

    // 添加事件监听器
    this.addBannerEventListeners(banner, notification);

    // 添加到页面顶部
    document.body.insertBefore(banner, document.body.firstChild);

    // 添加动画
    setTimeout(() => banner.classList.add("show"), 10);
  }

  /**
   * 创建内联元素
   */
  private createInlineElement(notification: ActiveNotification): void {
    // 内联通知通常由组件自己处理
    // 这里发送自定义事件让组件监听
    const event = new CustomEvent("inline-error-notification", {
      detail: {
        id: notification.id,
        options: notification.options,
      },
    });
    window.dispatchEvent(event);
  }

  /**
   * 初始化通知容器
   */
  private initializeContainer(): void {
    if (typeof document === "undefined") return;

    this.notificationContainer =
      document.getElementById("error-notifications") || undefined;
    if (!this.notificationContainer) {
      this.notificationContainer = document.createElement("div");
      this.notificationContainer.id = "error-notifications";
      this.notificationContainer.className = "error-notifications-container";
      document.body.appendChild(this.notificationContainer);
    }
  }

  /**
   * 生成通知ID
   */
  private generateNotificationId(): string {
    return `notification_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
  }

  /**
   * 检查是否为重复通知
   */
  private isDuplicateNotification(options: NotificationOptions): boolean {
    const recentThreshold = 5000; // 5秒内的重复通知
    const now = Date.now();

    return Array.from(this.activeNotifications.values()).some(
      (notification) =>
        !notification.dismissed &&
        notification.options.title === options.title &&
        notification.options.message === options.message &&
        now - notification.timestamp < recentThreshold
    );
  }

  /**
   * 移除通知元素
   */
  private removeNotificationElement(notificationId: string): void {
    const element = document.getElementById(`notification-${notificationId}`);
    if (element) {
      element.classList.add("hide");
      setTimeout(() => {
        element.remove();
      }, 300); // 等待动画完成
    }
  }

  /**
   * 处理重试操作
   */
  private handleRetryAction(error: UnifiedError): void {
    const retryEvent = new CustomEvent("error-retry", {
      detail: { error },
    });
    window.dispatchEvent(retryEvent);
  }

  /**
   * 显示错误详情
   */
  private showErrorDetails(error: UnifiedError): void {
    const detailsEvent = new CustomEvent("show-error-details", {
      detail: { error },
    });
    window.dispatchEvent(detailsEvent);
  }

  /**
   * 处理建议操作
   */
  private handleSuggestionAction(
    error: UnifiedError,
    suggestion: string
  ): void {
    const suggestionEvent = new CustomEvent("error-suggestion", {
      detail: { error, suggestion },
    });
    window.dispatchEvent(suggestionEvent);
  }

  /**
   * 创建操作按钮HTML
   */
  private createActionsHTML(actions: NotificationAction[]): string {
    if (!actions.length) return "";

    return `
      <div class="error-notification-actions">
        ${actions
          .map(
            (action, index) => `
          <button 
            class="error-action-btn error-action-${
              action.style || "secondary"
            }" 
            data-action-index="${index}"
            ${action.disabled ? "disabled" : ""}
          >
            ${action.label}
          </button>
        `
          )
          .join("")}
      </div>
    `;
  }

  /**
   * 添加Toast事件监听器
   */
  private addToastEventListeners(
    element: HTMLElement,
    notification: ActiveNotification
  ): void {
    // 关闭按钮
    const closeBtn = element.querySelector(".error-toast-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        this.dismissNotification(notification.id);
      });
    }

    // 操作按钮
    this.addActionEventListeners(element, notification);
  }

  /**
   * 添加Modal事件监听器
   */
  private addModalEventListeners(
    element: HTMLElement,
    notification: ActiveNotification
  ): void {
    // 关闭按钮
    const closeBtn = element.querySelector(".error-modal-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        this.dismissNotification(notification.id);
      });
    }

    // 点击遮罩关闭
    element.addEventListener("click", (e) => {
      if (e.target === element && notification.options.canDismiss) {
        this.dismissNotification(notification.id);
      }
    });

    // 操作按钮
    this.addActionEventListeners(element, notification);
  }

  /**
   * 添加Banner事件监听器
   */
  private addBannerEventListeners(
    element: HTMLElement,
    notification: ActiveNotification
  ): void {
    // 关闭按钮
    const closeBtn = element.querySelector(".error-banner-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        this.dismissNotification(notification.id);
      });
    }

    // 操作按钮
    this.addActionEventListeners(element, notification);
  }

  /**
   * 添加操作按钮事件监听器
   */
  private addActionEventListeners(
    element: HTMLElement,
    notification: ActiveNotification
  ): void {
    const actionBtns = element.querySelectorAll("[data-action-index]");
    actionBtns.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const index = parseInt((btn as HTMLElement).dataset.actionIndex || "0");
        const action = notification.options.actions?.[index];
        if (action && !action.disabled) {
          try {
            await action.action();
          } catch (error) {
            logger.error("Error in notification action", error);
          }
        }
      });
    });
  }

  /**
   * 获取严重程度对应的图标
   */
  private getIconForSeverity(severity: ErrorSeverity): string {
    const icons = {
      [ErrorSeverity.CRITICAL]: "🚨",
      [ErrorSeverity.HIGH]: "⚠️",
      [ErrorSeverity.MEDIUM]: "⚡",
      [ErrorSeverity.LOW]: "ℹ️",
    };
    return `<span class="error-icon">${icons[severity] || "❗"}</span>`;
  }

  /**
   * 映射严重程度到Toast类型
   */
  private mapSeverityToToastType(severity: ErrorSeverity): string {
    const mapping = {
      [ErrorSeverity.CRITICAL]: "error",
      [ErrorSeverity.HIGH]: "error",
      [ErrorSeverity.MEDIUM]: "warning",
      [ErrorSeverity.LOW]: "info",
    };
    return mapping[severity] || "error";
  }
}

// 导出单例实例
export const errorNotificationService = ErrorNotificationService.getInstance();
