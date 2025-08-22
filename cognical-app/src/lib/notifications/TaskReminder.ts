// 任务提醒系统
import { Task } from '../../types/Task';
import { aiAnalyzer } from '../ai/AIAnalyzer';

export interface ReminderConfig {
  enabled: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
  reminderMinutes: number[];
  quietHours: {
    start: string; // "22:00"
    end: string;   // "08:00"
  };
}

export interface TaskReminder {
  id: string;
  taskId: number;
  reminderTime: Date;
  message: string;
  priority: 'low' | 'medium' | 'high';
  type: 'due' | 'start' | 'custom';
  isActive: boolean;
}

export class TaskReminderSystem {
  private reminders: Map<string, TaskReminder> = new Map();
  private config: ReminderConfig;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(config: ReminderConfig) {
    this.config = config;
    this.startReminderCheck();
  }

  /**
   * 为任务创建提醒
   */
  createRemindersForTask(task: Task): TaskReminder[] {
    const reminders: TaskReminder[] = [];
    
    if (!this.config.enabled || !task.dueDate) {
      return reminders;
    }

    const dueDate = new Date(task.dueDate);
    const now = new Date();

    // 为每个提醒时间点创建提醒
    this.config.reminderMinutes.forEach(minutes => {
      const reminderTime = new Date(dueDate.getTime() - minutes * 60 * 1000);
      
      // 只创建未来的提醒
      if (reminderTime > now) {
        const reminder: TaskReminder = {
          id: `${task.id}-${minutes}`,
          taskId: task.id,
          reminderTime,
          message: this.generateReminderMessage(task, minutes),
          priority: this.calculateReminderPriority(task, minutes),
          type: 'due',
          isActive: true
        };
        
        reminders.push(reminder);
        this.reminders.set(reminder.id, reminder);
      }
    });

    return reminders;
  }

  /**
   * 获取智能提醒建议
   */
  async getSmartReminders(tasks: Task[]): Promise<TaskReminder[]> {
    const smartReminders = aiAnalyzer.getSmartReminders(tasks);
    const reminders: TaskReminder[] = [];

    smartReminders.forEach(smart => {
      const reminder: TaskReminder = {
        id: `smart-${smart.task.id}-${Date.now()}`,
        taskId: smart.task.id,
        reminderTime: smart.reminderTime,
        message: smart.message,
        priority: smart.priority,
        type: 'custom',
        isActive: true
      };
      
      reminders.push(reminder);
      this.reminders.set(reminder.id, reminder);
    });

    return reminders;
  }

  /**
   * 删除任务的所有提醒
   */
  removeTaskReminders(taskId: number): void {
    const toRemove: string[] = [];
    
    this.reminders.forEach((reminder, id) => {
      if (reminder.taskId === taskId) {
        toRemove.push(id);
      }
    });
    
    toRemove.forEach(id => this.reminders.delete(id));
  }

  /**
   * 更新提醒配置
   */
  updateConfig(newConfig: Partial<ReminderConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    if (!this.config.enabled) {
      this.stopReminderCheck();
    } else if (!this.checkInterval) {
      this.startReminderCheck();
    }
  }

  /**
   * 获取即将到来的提醒
   */
  getUpcomingReminders(hours: number = 24): TaskReminder[] {
    const now = new Date();
    const cutoff = new Date(now.getTime() + hours * 60 * 60 * 1000);
    
    return Array.from(this.reminders.values())
      .filter(reminder => 
        reminder.isActive && 
        reminder.reminderTime > now && 
        reminder.reminderTime <= cutoff
      )
      .sort((a, b) => a.reminderTime.getTime() - b.reminderTime.getTime());
  }

  /**
   * 手动触发提醒检查
   */
  checkReminders(): TaskReminder[] {
    const now = new Date();
    const triggeredReminders: TaskReminder[] = [];
    
    this.reminders.forEach((reminder, id) => {
      if (reminder.isActive && reminder.reminderTime <= now) {
        if (!this.isQuietTime(now)) {
          this.triggerReminder(reminder);
          triggeredReminders.push(reminder);
        }
        
        // 标记为已触发
        reminder.isActive = false;
      }
    });
    
    return triggeredReminders;
  }

  /**
   * 获取所有活跃提醒
   */
  getAllReminders(): TaskReminder[] {
    return Array.from(this.reminders.values())
      .filter(reminder => reminder.isActive)
      .sort((a, b) => a.reminderTime.getTime() - b.reminderTime.getTime());
  }

  /**
   * 清理过期提醒
   */
  cleanupExpiredReminders(): void {
    const now = new Date();
    const toRemove: string[] = [];
    
    this.reminders.forEach((reminder, id) => {
      // 删除超过24小时的非活跃提醒
      if (!reminder.isActive && (now.getTime() - reminder.reminderTime.getTime()) > 24 * 60 * 60 * 1000) {
        toRemove.push(id);
      }
    });
    
    toRemove.forEach(id => this.reminders.delete(id));
  }

  // 私有方法

  private startReminderCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
    
    // 每分钟检查一次
    this.checkInterval = setInterval(() => {
      this.checkReminders();
      this.cleanupExpiredReminders();
    }, 60 * 1000);
  }

  private stopReminderCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private generateReminderMessage(task: Task, minutes: number): string {
    const timeText = minutes >= 60 
      ? `${Math.floor(minutes / 60)}小时${minutes % 60 > 0 ? `${minutes % 60}分钟` : ''}`
      : `${minutes}分钟`;
    
    if (task.priority === 'high') {
      return `⚠️ 紧急任务"${task.title}"将在${timeText}后到期！`;
    } else {
      return `📅 任务"${task.title}"将在${timeText}后到期`;
    }
  }

  private calculateReminderPriority(task: Task, minutes: number): 'low' | 'medium' | 'high' {
    if (task.priority === 'high' && minutes <= 60) {
      return 'high';
    } else if (task.priority === 'high' || minutes <= 30) {
      return 'medium';
    } else {
      return 'low';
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

  private async triggerReminder(reminder: TaskReminder): Promise<void> {
    console.log(`🔔 提醒触发: ${reminder.message}`);
    
    // 桌面通知
    if (this.config.desktopNotifications && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('CogniCal 任务提醒', {
          body: reminder.message,
          icon: '/tauri.svg',
          tag: reminder.id
        });
      } else if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          new Notification('CogniCal 任务提醒', {
            body: reminder.message,
            icon: '/tauri.svg',
            tag: reminder.id
          });
        }
      }
    }
    
    // 声音提醒
    if (this.config.soundEnabled) {
      this.playNotificationSound(reminder.priority);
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
      console.warn('无法播放提示音:', error);
    }
  }
}

// 默认配置
export const defaultReminderConfig: ReminderConfig = {
  enabled: true,
  soundEnabled: true,
  desktopNotifications: true,
  reminderMinutes: [15, 60, 1440], // 15分钟、1小时、1天前
  quietHours: {
    start: '22:00',
    end: '08:00'
  }
};

// 导出单例实例
export const taskReminderSystem = new TaskReminderSystem(defaultReminderConfig);