import { createComponentLogger } from './logging';

// 本地存储管理
export class LocalStorage {
  private static readonly TASKS_KEY = 'cognical_tasks';
  private static readonly SETTINGS_KEY = 'cognical_settings';
  private static logger = createComponentLogger('LocalStorage');

  // 保存任务数据
  static saveTasks(tasks: any[]) {
    try {
      localStorage.setItem(this.TASKS_KEY, JSON.stringify(tasks));
      return true;
    } catch (error) {
      this.logger.error('保存任务失败', { error });
      return false;
    }
  }

  // 加载任务数据
  static loadTasks() {
    try {
      const data = localStorage.getItem(this.TASKS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      this.logger.error('加载任务失败', { error });
      return [];
    }
  }

  // 保存用户设置
  static saveSettings(settings: any) {
    try {
      localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
      return true;
    } catch (error) {
      this.logger.error('保存设置失败', { error });
      return false;
    }
  }

  // 加载用户设置
  static loadSettings() {
    try {
      const data = localStorage.getItem(this.SETTINGS_KEY);
      return data ? JSON.parse(data) : {
        theme: 'light',
        notifications: true,
        autoSave: true,
        language: 'zh-CN'
      };
    } catch (error) {
      this.logger.error('加载设置失败', { error });
      return {
        theme: 'light',
        notifications: true,
        autoSave: true,
        language: 'zh-CN'
      };
    }
  }

  // 清除所有数据
  static clearAll() {
    try {
      localStorage.removeItem(this.TASKS_KEY);
      localStorage.removeItem(this.SETTINGS_KEY);
      return true;
    } catch (error) {
      this.logger.error('清除数据失败', { error });
      return false;
    }
  }
}