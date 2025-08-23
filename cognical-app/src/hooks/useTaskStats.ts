/**
 * 任务统计 Hook
 * 提供各种任务统计数据和分析功能
 */

import { useMemo } from 'react';
import { useTaskStore } from '../store/useTaskStore';

export interface TaskStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  cancelledTasks: number;
  completionRate: number;
  highPriorityTasks: number;
  mediumPriorityTasks: number;
  lowPriorityTasks: number;
  overdueTasks: number;
  todayTasks: number;
  weekTasks: number;
  monthTasks: number;
  weeklyCompletionTrend: Array<{
    date: string;
    completed: number;
    created: number;
  }>;
  statusDistribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  priorityDistribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  avgCompletionTime: number;
  productivityScore: number;
  achievements: Array<{
    id: string;
    title: string;
    description: string;
    icon: string;
    achieved: boolean;
    progress: number;
  }>;
}

export function useTaskStats(): TaskStats {
  const { tasks } = useTaskStore();

  return useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
    const cancelledTasks = tasks.filter(t => t.status === 'cancelled').length;

    const highPriorityTasks = tasks.filter(t => {
      const priority = typeof t.priority === 'number' 
        ? (t.priority === 3 ? 'high' : t.priority === 2 ? 'medium' : 'low')
        : t.priority;
      return priority === 'high';
    }).length;
    
    const mediumPriorityTasks = tasks.filter(t => {
      const priority = typeof t.priority === 'number' 
        ? (t.priority === 3 ? 'high' : t.priority === 2 ? 'medium' : 'low')
        : t.priority;
      return priority === 'medium';
    }).length;
    
    const lowPriorityTasks = tasks.filter(t => {
      const priority = typeof t.priority === 'number' 
        ? (t.priority === 3 ? 'high' : t.priority === 2 ? 'medium' : 'low')
        : t.priority;
      return priority === 'low';
    }).length;

    const overdueTasks = tasks.filter(t => 
      t.dueDate && new Date(t.dueDate) < today && t.status !== 'completed'
    ).length;
    
    const todayTasks = tasks.filter(t => 
      t.dueDate && new Date(t.dueDate).toDateString() === today.toDateString()
    ).length;
    
    const weekTasks = tasks.filter(t => 
      t.dueDate && new Date(t.dueDate) >= weekStart
    ).length;
    
    const monthTasks = tasks.filter(t => 
      t.dueDate && new Date(t.dueDate).getMonth() === now.getMonth()
    ).length;

    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    const weeklyCompletionTrend = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - i));
      const dateStr = date.toISOString().split('T')[0];
      
      const completed = tasks.filter(t => 
        t.completedAt && new Date(t.completedAt).toDateString() === date.toDateString()
      ).length;
      
      const created = tasks.filter(t => 
        new Date(t.createdAt).toDateString() === date.toDateString()
      ).length;
      
      return { date: dateStr, completed, created };
    });

    const statusDistribution = [
      { name: '已完成', value: completedTasks, color: '#10b981' },
      { name: '进行中', value: inProgressTasks, color: '#3b82f6' },
      { name: '待办', value: pendingTasks, color: '#f59e0b' },
      { name: '已取消', value: cancelledTasks, color: '#ef4444' }
    ].filter(item => item.value > 0);

    const priorityDistribution = [
      { name: '高优先级', value: highPriorityTasks, color: '#ef4444' },
      { name: '中优先级', value: mediumPriorityTasks, color: '#f59e0b' },
      { name: '低优先级', value: lowPriorityTasks, color: '#10b981' }
    ].filter(item => item.value > 0);

    const completedTasksWithTime = tasks.filter(t => 
      t.status === 'completed' && t.completedAt && t.createdAt
    );
    
    const avgCompletionTime = completedTasksWithTime.length > 0
      ? completedTasksWithTime.reduce((sum, task) => {
          const created = new Date(task.createdAt).getTime();
          const completed = new Date(task.completedAt!).getTime();
          return sum + (completed - created);
        }, 0) / completedTasksWithTime.length / (1000 * 60 * 60 * 24)
      : 0;

    const productivityScore = Math.min(100, Math.round(
      (completionRate * 0.4) + 
      (Math.max(0, 100 - overdueTasks * 10) * 0.3) + 
      ((totalTasks > 0 ? (1 - avgCompletionTime / 30) * 100 : 100) * 0.3)
    ));

    const achievements = [
      {
        id: 'first_task',
        title: '初来乍到',
        description: '创建第一个任务',
        icon: '🎯',
        achieved: totalTasks >= 1,
        progress: Math.min(100, totalTasks * 100)
      },
      {
        id: 'task_master',
        title: '任务大师',
        description: '创建50个任务',
        icon: '🏆',
        achieved: totalTasks >= 50,
        progress: Math.min(100, (totalTasks / 50) * 100)
      },
      {
        id: 'completionist',
        title: '完成专家',
        description: '完成100个任务',
        icon: '✅',
        achieved: completedTasks >= 100,
        progress: Math.min(100, (completedTasks / 100) * 100)
      },
      {
        id: 'efficiency_expert',
        title: '效率专家',
        description: '保持90%以上完成率',
        icon: '⚡',
        achieved: completionRate >= 90,
        progress: completionRate
      }
    ];

    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      cancelledTasks,
      completionRate,
      highPriorityTasks,
      mediumPriorityTasks,
      lowPriorityTasks,
      overdueTasks,
      todayTasks,
      weekTasks,
      monthTasks,
      weeklyCompletionTrend,
      statusDistribution,
      priorityDistribution,
      avgCompletionTime,
      productivityScore,
      achievements
    };
  }, [tasks]);
}