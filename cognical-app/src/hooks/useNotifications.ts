import { useState, useEffect, useCallback } from 'react';
import { 
  tauriNotificationService, 
  NotificationConfig, 
  TaskNotification 
} from '../lib/notifications/TauriNotificationService';
import { Task } from '../types/Task';
import { useTaskStore } from '../store/useTaskStore';

export interface NotificationStats {
  total: number;
  upcoming: number;
  overdue: number;
  completed: number;
}

export function useNotifications() {
  const [config, setConfig] = useState<NotificationConfig>(tauriNotificationService.getConfig());
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [upcomingNotifications, setUpcomingNotifications] = useState<TaskNotification[]>([]);
  const [stats, setStats] = useState<NotificationStats>({
    total: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0
  });
  
  const { tasks } = useTaskStore();

  // 检查权限状态
  const checkPermission = useCallback(async () => {
    const granted = await tauriNotificationService.checkPermissionStatus();
    setPermissionGranted(granted);
    return granted;
  }, []);

  // 更新配置
  const updateConfig = useCallback((newConfig: Partial<NotificationConfig>) => {
    tauriNotificationService.updateConfig(newConfig);
    setConfig(tauriNotificationService.getConfig());
  }, []);

  // 为任务创建通知
  const createTaskNotifications = useCallback(async (task: Task) => {
    const notifications = await tauriNotificationService.createTaskNotifications(task);
    updateUpcomingNotifications();
    return notifications;
  }, []);

  // 取消任务通知
  const cancelTaskNotifications = useCallback((taskId: number) => {
    tauriNotificationService.cancelTaskNotifications(taskId);
    updateUpcomingNotifications();
  }, []);

  // 发送即时通知
  const sendNotification = useCallback(async (
    title: string, 
    body: string, 
    priority: 'low' | 'medium' | 'high' = 'medium'
  ) => {
    return await tauriNotificationService.sendImmediateNotification(title, body, priority);
  }, []);

  // 发送任务完成通知
  const sendTaskCompletedNotification = useCallback(async (task: Task) => {
    return await tauriNotificationService.sendTaskCompletedNotification(task);
  }, []);

  // 发送任务逾期通知
  const sendTaskOverdueNotification = useCallback(async (task: Task) => {
    return await tauriNotificationService.sendTaskOverdueNotification(task);
  }, []);

  // 发送每日摘要
  const sendDailySummary = useCallback(async (tasks: Task[]) => {
    return await tauriNotificationService.sendDailySummary(tasks);
  }, []);

  // 更新即将到来的通知
  const updateUpcomingNotifications = useCallback(() => {
    const upcoming = tauriNotificationService.getUpcomingNotifications(24);
    setUpcomingNotifications(upcoming);
  }, []);

  // 计算统计信息
  const calculateStats = useCallback(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

    const todayTasks = tasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return taskDate >= today && taskDate < tomorrow;
    });

    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      const taskDate = new Date(task.dueDate);
      return taskDate < today;
    });

    const completedTasks = tasks.filter(task => 
      task.status === 'completed' && task.dueDate && 
      new Date(task.dueDate) >= today && new Date(task.dueDate) < tomorrow
    );

    const upcomingTasks = tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      const taskDate = new Date(task.dueDate);
      return taskDate >= tomorrow;
    });

    setStats({
      total: todayTasks.length,
      upcoming: upcomingTasks.length,
      overdue: overdueTasks.length,
      completed: completedTasks.length
    });
  }, [tasks]);

  // 检查逾期任务并发送通知
  const checkOverdueTasks = useCallback(async () => {
    const now = new Date();
    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      const taskDate = new Date(task.dueDate);
      return taskDate < now;
    });

    // 为逾期任务发送通知（每天最多一次）
    const today = now.toDateString();
    const notifiedToday = localStorage.getItem(`overdue-notified-${today}`);
    
    if (!notifiedToday && overdueTasks.length > 0) {
      if (overdueTasks.length === 1) {
        await sendTaskOverdueNotification(overdueTasks[0]);
      } else {
        await sendNotification(
          '任务逾期提醒 ⚠️',
          `您有 ${overdueTasks.length} 个任务已逾期，请及时处理！`,
          'high'
        );
      }
      localStorage.setItem(`overdue-notified-${today}`, 'true');
    }
  }, [tasks, sendTaskOverdueNotification, sendNotification]);

  // 自动为新任务创建通知
  useEffect(() => {
    const createNotificationsForAllTasks = async () => {
      for (const task of tasks) {
        if (task.status !== 'completed' && task.dueDate) {
          await createTaskNotifications(task);
        }
      }
    };

    createNotificationsForAllTasks();
  }, [tasks, createTaskNotifications]);

  // 定期更新统计和检查逾期任务
  useEffect(() => {
    calculateStats();
    updateUpcomingNotifications();
    checkOverdueTasks();

    // 每5分钟更新一次
    const interval = setInterval(() => {
      calculateStats();
      updateUpcomingNotifications();
      checkOverdueTasks();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [calculateStats, updateUpcomingNotifications, checkOverdueTasks]);

  // 初始化权限检查
  useEffect(() => {
    checkPermission();
  }, [checkPermission]);

  return {
    // 状态
    config,
    permissionGranted,
    upcomingNotifications,
    stats,
    
    // 方法
    updateConfig,
    checkPermission,
    createTaskNotifications,
    cancelTaskNotifications,
    sendNotification,
    sendTaskCompletedNotification,
    sendTaskOverdueNotification,
    sendDailySummary,
    updateUpcomingNotifications,
    
    // 工具方法
    isNotificationEnabled: config.enabled && permissionGranted,
    hasUpcomingNotifications: upcomingNotifications.length > 0,
    nextNotification: upcomingNotifications[0] || null
  };
}