import { createComponentLogger } from '../logging';
import { errorHandlerService } from '../services/ErrorHandlerService';

export interface NotificationConfig {
  enabled: boolean;
  soundEnabled: boolean;
  reminderMinutes: number[];
  quietHours: {
    start: string; // "22:00"
    end: string;   // "08:00"
  };
  priority: {
    high: boolean;
    medium: boolean;
    low: boolean;
  };
}

export interface TaskNotification {
  id: string;
  taskId: number;
  title: string;
  body: string;
  scheduledTime: Date;
  priority: 'low' | 'medium' | 'high';
  type: 'due' | 'start' | 'overdue' | 'reminder';
  isScheduled: boolean;
}

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
}

export class TauriNotificationService {
  private config: NotificationConfig;
  private scheduledNotifications: Map<string, TaskNotification> = new Map();
  private checkInterval: NodeJS.Timeout | null = null;
  private permissionGranted: boolean = false;
  private static instance: TauriNotificationService;
  private logger = createComponentLogger('TauriNotificationService');

  constructor(config: NotificationConfig) {
    this.config = config;
    this.initializePermissions();
    this.startNotificationCheck();
  }

  static getInstance(): TauriNotificationService {
    if (!TauriNotificationService.instance) {
      TauriNotificationService.instance = new TauriNotificationService(defaultNotificationConfig);
    }
    return TauriNotificationService.instance;
  }

  // 检查是否在 Tauri 环境中
  private async isTauriEnvironment(): Promise<boolean> {
    try {
      // 尝试导入和调用 Tauri API
      const { invoke } = await import('@tauri-apps/api/core');
      
      const result = await errorHandlerService.executeWithErrorHandling(
        () => invoke('parse_natural_language', { input: 'test' }),
        'checkTauriEnvironment'
      );
      
      return result !== null;
    } catch (error) {
      return false;
    }
  }

  /**
   * 初始化通知权限
   */
  private async initializePermissions(): Promise<void> {
    try {
      const isTauri = await this.isTauriEnvironment();
      if (isTauri) {
        // Tauri 环境
        const { isPermissionGranted, requestPermission } = await import('@tauri-apps/plugin-notification');
        this.permissionGranted = await isPermissionGranted();
        
        if (!this.permissionGranted) {
          const permission = await requestPermission();
          this.permissionGranted = permission === 'granted';
        }
      } else {
        // 浏览器环境
        if ('Notification' in window) {
          this.permissionGranted = Notification.permission === 'granted';
          if (Notification.permission === 'default') {
            const permission = await Notification.requestPermission();
            this.permissionGranted = permission === 'granted';
          }
        }
      }
      
      this.logger.info('通知权限状态', { metadata: { granted: this.permissionGranted } });
    } catch (error) {
      this.logger.error('初始化通知权限失败', error, { action: 'initializePermissions' });
      this.permissionGranted = false;
    }
  }

  /**
   * 发送通知 - 兼容新旧接口
   */
  async sendNotification(options: NotificationOptions): Promise<void> {
    this.sendImmediateNotification(options.title, options.body, 'medium');
  }

  /**
   * 请求权限
   */
  async requestPermission(): Promise<boolean> {
    try {
      const isTauri = await this.isTauriEnvironment();
      if (isTauri) {
        const { requestPermission } = await import('@tauri-apps/plugin-notification');
        const permission = await requestPermission();
        this.permissionGranted = permission === 'granted';
        return this.permissionGranted;
      } else {
        if ('Notification' in window) {
          const permission = await Notification.requestPermission();
          this.permissionGranted = permission === 'granted';
          return this.permissionGranted;
        }
      }
      return false;
    } catch (error) {
      this.logger.error('请求通知权限失败', error, { action: 'requestPermission' });
      return false;
    }
  }

  /**
   * 检查权限状态
   */
  async isPermissionGranted(): Promise<boolean> {
    try {
      const isTauri = await this.isTauriEnvironment();
      if (isTauri) {
        const { isPermissionGranted } = await import('@tauri-apps/plugin-notification');
        return await isPermissionGranted();
      } else {
        return 'Notification' in window && Notification.permission === 'granted';
      }
    } catch (error) {
      this.logger.error('检查通知权限失败', error, { action: 'isPermissionGranted' });
      return false;
    }
  }

  /**
   * 为任务创建通知
   */
  async createTaskNotifications(task: any): Promise<TaskNotification[]> {
    if (!this.config.enabled || !task.dueDate) {
      return [];
    }

    const notifications: TaskNotification[] = [];
    const dueDate = new Date(task.dueDate);
    const now = new Date();

    // 为每个提醒时间点创建通知
    this.config.reminderMinutes.forEach(minutes => {
      const scheduledTime = new Date(dueDate.getTime() - minutes * 60 * 1000);
      
      // 只创建未来的通知
      if (scheduledTime > now) {
        const notification: TaskNotification = {
          id: `${task.id}-${minutes}`,
          taskId: task.id,
          title: this.getNotificationTitle(task, minutes),
          body: this.getNotificationBody(task, minutes),
          scheduledTime,
          priority: this.getNotificationPriority(task, minutes),
          type: 'reminder',
          isScheduled: true
        };
        
        notifications.push(notification);
        this.scheduledNotifications.set(notification.id, notification);
      }
    });

    return notifications;
  }

  /**
   * 发送即时通知
   */
  async sendImmediateNotification(
    title: string, 
    body: string, 
    priority: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<boolean> {
    if (!this.permissionGranted || !this.config.enabled) {
      this.logger.warn('通知权限未授权或通知已禁用');
      return false;
    }

    try {
      const isTauri = await this.isTauriEnvironment();
      if (isTauri) {
        // Tauri 环境
        const { sendNotification } = await import('@tauri-apps/plugin-notification');
        await sendNotification({
          title,
          body,
          icon: 'tauri.svg'
        });
      } else {
        // 浏览器环境
        if ('Notification' in window && Notification.permission === 'granted') {
          const notification = new Notification(title, {
            body,
            icon: '/tauri.svg'
          });
          
          // 自动关闭通知
          setTimeout(() => {
            notification.close();
          }, 5000);
        }
      }

      // 播放提示音
      if (this.config.soundEnabled) {
        this.playNotificationSound(priority);
      }

      this.logger.info('通知发送成功', { metadata: { title } });
      return true;
    } catch (error) {
      this.logger.error('发送通知失败', error, { metadata: { title } });
      return false;
    }
  }

  /**
   * 发送任务完成通知
   */
  async sendTaskCompletedNotification(task: any): Promise<boolean> {
    const title = '任务完成 🎉';
    const body = `恭喜！您已完成任务"${task.title}"`;
    
    return this.sendImmediateNotification(title, body, 'low');
  }

  /**
   * 发送任务逾期通知
   */
  async sendTaskOverdueNotification(task: any): Promise<boolean> {
    const title = '任务逾期 ⚠️';
    const body = `任务"${task.title}"已经逾期，请尽快处理！`;
    
    return this.sendImmediateNotification(title, body, 'high');
  }

  /**
   * 发送每日任务摘要
   */
  async sendDailySummary(tasks: any[]): Promise<boolean> {
    const pendingTasks = tasks.filter(task => task.status === 'pending');
    const completedTasks = tasks.filter(task => task.status === 'completed');
    
    const title = '每日任务摘要';
    const body = `今日完成 ${completedTasks.length} 个任务，还有 ${pendingTasks.length} 个任务待处理`;
    
    return this.sendImmediateNotification(title, body, 'low');
  }

  /**
   * 取消任务的所有通知
   */
  cancelTaskNotifications(taskId: number): void {
    const toRemove: string[] = [];
    
    this.scheduledNotifications.forEach((notification, id) => {
      if (notification.taskId === taskId) {
        toRemove.push(id);
      }
    });
    
    toRemove.forEach(id => {
      this.scheduledNotifications.delete(id);
    });
    
    this.logger.info('已取消任务通知', { taskId: taskId.toString(), metadata: { count: toRemove.length } });
  }

  /**
   * 获取即将到来的通知
   */
  getUpcomingNotifications(hours: number = 24): TaskNotification[] {
    const now = new Date();
    const cutoff = new Date(now.getTime() + hours * 60 * 60 * 1000);
    
    return Array.from(this.scheduledNotifications.values())
      .filter(notification => 
        notification.isScheduled && 
        notification.scheduledTime > now && 
        notification.scheduledTime <= cutoff
      )
      .sort((a, b) => a.scheduledTime.getTime() - b.scheduledTime.getTime());
  }

  /**
   * 更新通知配置
   */
  updateConfig(newConfig: Partial<NotificationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    if (!this.config.enabled) {
      this.stopNotificationCheck();
    } else if (!this.checkInterval) {
      this.startNotificationCheck();
    }
  }

  /**
   * 获取通知配置
   */
  getConfig(): NotificationConfig {
    return { ...this.config };
  }

  /**
   * 检查权限状态
   */
  async checkPermissionStatus(): Promise<boolean> {
    try {
      this.permissionGranted = await this.isPermissionGranted();
      return this.permissionGranted;
    } catch (error) {
      this.logger.error('检查通知权限失败', error, { action: 'checkPermissionStatus' });
      return false;
    }
  }

  // 私有方法

  private startNotificationCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
    
    // 每30秒检查一次
    this.checkInterval = setInterval(() => {
      this.checkScheduledNotifications();
    }, 30 * 1000);
  }

  private stopNotificationCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private async checkScheduledNotifications(): Promise<void> {
    const now = new Date();
    const toTrigger: TaskNotification[] = [];
    
    this.scheduledNotifications.forEach((notification, id) => {
      if (notification.isScheduled && notification.scheduledTime <= now) {
        if (!this.isQuietTime(now) && this.shouldShowNotification(notification.priority)) {
          toTrigger.push(notification);
        }
        
        // 标记为已触发
        notification.isScheduled = false;
      }
    });
    
    // 发送触发的通知
    for (const notification of toTrigger) {
      await this.sendImmediateNotification(
        notification.title,
        notification.body,
        notification.priority
      );
    }
  }

  private isQuietTime(time: Date): boolean {
    if (!this.config.quietHours) return false;
    
    const timeStr = time.toTimeString().substring(0, 5); // "HH:MM"
    const { start, end } = this.config.quietHours;
    
    // 处理跨天的情况
    if (start > end) {
      return timeStr >= start || timeStr <= end;
    } else {
      return timeStr >= start && timeStr <= end;
    }
  }

  private shouldShowNotification(priority: 'low' | 'medium' | 'high'): boolean {
    return this.config.priority[priority];
  }

  private getNotificationTitle(task: any, minutes: number): string {
    if (task.priority === 'high') {
      return `⚠️ 紧急任务提醒`;
    } else {
      return `📅 任务提醒`;
    }
  }

  private getNotificationBody(task: any, minutes: number): string {
    const timeText = this.formatTimeText(minutes);
    return `任务"${task.title}"将在${timeText}后到期`;
  }

  private formatTimeText(minutes: number): string {
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      return `${days}天`;
    } else if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return remainingMinutes > 0 ? `${hours}小时${remainingMinutes}分钟` : `${hours}小时`;
    } else {
      return `${minutes}分钟`;
    }
  }

  private getNotificationPriority(task: any, minutes: number): 'low' | 'medium' | 'high' {
    if (task.priority === 'high' && minutes <= 60) {
      return 'high';
    } else if (task.priority === 'high' || minutes <= 30) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  private playNotificationSound(priority: 'low' | 'medium' | 'high'): void {
    try {
      // 使用Web Audio API创建简单的提示音
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      // 根据优先级设置不同的频率和音量
      switch (priority) {
        case 'high':
          oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
          break;
        case 'medium':
          oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
          break;
        default:
          oscillator.frequency.setValueAtTime(400, audioContext.currentTime);
          gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
      }
      
      oscillator.type = 'sine';
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.3);
      
    } catch (error) {
      this.logger.warn('无法播放提示音', { metadata: { error } });
    }
  }
}

// 默认配置
export const defaultNotificationConfig: NotificationConfig = {
  enabled: true,
  soundEnabled: true,
  reminderMinutes: [15, 60, 1440], // 15分钟、1小时、1天前
  quietHours: {
    start: '22:00',
    end: '08:00'
  },
  priority: {
    high: true,
    medium: true,
    low: true
  }
};

// 导出单例实例
export const tauriNotificationService = new TauriNotificationService(defaultNotificationConfig);