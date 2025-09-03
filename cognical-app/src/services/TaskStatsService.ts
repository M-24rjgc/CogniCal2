/**
 * 任务统计服务
 * 负责计算各种任务统计数据和分析功能
 */

import { Task } from '../types/Task';
import { createComponentLogger } from '../lib/logging';
import { taskCacheService } from './TaskCacheService';

const logger = createComponentLogger('TaskStatsService');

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

export interface TaskFilter {
  status?: Task['status'][];
  priority?: Task['priority'][];
  dateRange?: {
    start: Date;
    end: Date;
  };
  searchQuery?: string;
}

export class TaskStatsService {
  private static instance: TaskStatsService;

  private constructor() {}

  public static getInstance(): TaskStatsService {
    if (!TaskStatsService.instance) {
      TaskStatsService.instance = new TaskStatsService();
    }
    return TaskStatsService.instance;
  }

  /**
   * 计算任务统计信息
   */
  calculateStats(tasks: Task[]): TaskStats {
    try {
      const cacheKey = `stats:${this.generateTasksHash(tasks)}`;
      const cached = taskCacheService.getCachedTaskList(cacheKey);
      
      if (cached) {
        return cached as any; // 这里需要类型转换，实际应该缓存TaskStats
      }

      const stats = this.computeStats(tasks);
      
      // 缓存统计结果（转换为Task[]格式以适应现有缓存接口）
      // 注意：这里是一个权宜之计，理想情况下应该有专门的统计缓存
      // taskCacheService.cacheTaskList(cacheKey, [stats as any]);
      
      return stats;
    } catch (error) {
      logger.error('计算任务统计失败', error);
      return this.getEmptyStats();
    }
  }

  /**
   * 获取任务统计数据（useTaskStore使用的方法）
   */
  getTaskStats(tasks: Task[]): TaskStats {
    return this.calculateStats(tasks);
  }

  /**
   * 根据状态过滤任务
   */
  getTasksByStatus(tasks: Task[], status: Task['status']): Task[] {
    try {
      const cacheKey = `filter:status:${status}`;
      const cached = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      const filtered = tasks.filter(task => task.status === status);
      taskCacheService.cacheFilterResults(cacheKey, filtered);
      
      return filtered;
    } catch (error) {
      logger.error('按状态过滤任务失败', error, { action: 'filterByStatus' });
      return [];
    }
  }

  /**
   * 根据优先级过滤任务
   */
  getTasksByPriority(tasks: Task[], priority: Task['priority']): Task[] {
    try {
      const cacheKey = `filter:priority:${priority}`;
      const cached = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      const filtered = tasks.filter(task => task.priority === priority);
      taskCacheService.cacheFilterResults(cacheKey, filtered);
      
      return filtered;
    } catch (error) {
      logger.error('按优先级过滤任务失败', error, { action: 'filterByPriority' });
      return [];
    }
  }

  /**
   * 获取今天到期的任务
   */
  getTasksDueToday(tasks: Task[]): Task[] {
    try {
      const cacheKey = 'filter:due:today';
      const cached = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const filtered = tasks.filter(task => {
        if (!task.dueDate) return false;
        const dueDate = new Date(task.dueDate);
        return dueDate >= today && dueDate < tomorrow;
      });

      taskCacheService.cacheFilterResults(cacheKey, filtered);
      return filtered;
    } catch (error) {
      logger.error('获取今天到期任务失败', error);
      return [];
    }
  }

  /**
   * 获取已逾期的任务
   */
  getTasksOverdue(tasks: Task[]): Task[] {
    try {
      const cacheKey = 'filter:overdue';
      const cached = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      const now = new Date();
      const filtered = tasks.filter(task => {
        if (!task.dueDate || task.status === 'completed') return false;
        const dueDate = new Date(task.dueDate);
        return dueDate < now;
      });

      taskCacheService.cacheFilterResults(cacheKey, filtered);
      return filtered;
    } catch (error) {
      logger.error('获取逾期任务失败', error);
      return [];
    }
  }

  /**
   * 搜索任务
   */
  searchTasks(tasks: Task[], query: string): Task[] {
    try {
      if (!query.trim()) {
        return tasks;
      }

      const cacheKey = `search:${query.toLowerCase()}`;
      const cached = taskCacheService.getCachedSearchResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      const searchTerm = query.toLowerCase();
      const filtered = tasks.filter(task => 
        task.title.toLowerCase().includes(searchTerm) ||
        (task.description && task.description.toLowerCase().includes(searchTerm)) ||
        (task.tags && task.tags.some(tag => tag.toLowerCase().includes(searchTerm)))
      );

      taskCacheService.cacheSearchResults(cacheKey, filtered);
      return filtered;
    } catch (error) {
      logger.error('搜索任务失败', error, { action: 'searchTasks' });
      return [];
    }
  }

  /**
   * 生成过滤器缓存键
   */
  private generateFilterKey(filter: TaskFilter): string {
    return JSON.stringify({
      status: filter.status,
      priority: filter.priority,
      dateRange: filter.dateRange,
      searchQuery: filter.searchQuery
    });
  }

  /**
   * 复合过滤任务
   */
  filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
    try {
      const filterKey = this.generateFilterKey(filter);
      const cacheKey = `filter:complex:${filterKey}`;
      const cached = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (cached) {
        return cached;
      }

      let filtered = tasks;

      // 按状态过滤
      if (filter.status && filter.status.length > 0) {
        filtered = filtered.filter(task => filter.status!.includes(task.status));
      }

      // 按优先级过滤
      if (filter.priority && filter.priority.length > 0) {
        filtered = filtered.filter(task => filter.priority!.includes(task.priority));
      }

      // 按日期范围过滤
      if (filter.dateRange) {
        filtered = filtered.filter(task => {
          if (!task.dueDate) return false;
          const dueDate = new Date(task.dueDate);
          return dueDate >= filter.dateRange!.start && dueDate <= filter.dateRange!.end;
        });
      }

      // 按搜索查询过滤
      if (filter.searchQuery) {
        filtered = this.searchTasks(filtered, filter.searchQuery);
      }

      taskCacheService.cacheFilterResults(cacheKey, filtered);
      return filtered;
    } catch (error) {
      logger.error('复合过滤任务失败', error, { action: 'filterTasks' });
      return [];
    }
  }

  /**
   * 计算生产力评分
   */
  calculateProductivityScore(tasks: Task[]): number {
    try {
      const completedTasks = tasks.filter(t => t.status === 'completed');
      const totalTasks = tasks.length;
      
      if (totalTasks === 0) return 0;

      // 基础完成率分数 (0-40分)
      const completionRate = completedTasks.length / totalTasks;
      let score = completionRate * 40;

      // 按时完成奖励 (0-20分)
      const onTimeTasks = completedTasks.filter(task => {
        if (!task.dueDate || !task.completedAt) return true;
        return new Date(task.completedAt) <= new Date(task.dueDate);
      });
      const onTimeRate = completedTasks.length > 0 ? onTimeTasks.length / completedTasks.length : 0;
      score += onTimeRate * 20;

      // 高优先级任务完成奖励 (0-20分)
      const highPriorityCompleted = completedTasks.filter(t => t.priority === 'high').length;
      const highPriorityTotal = tasks.filter(t => t.priority === 'high').length;
      const highPriorityRate = highPriorityTotal > 0 ? highPriorityCompleted / highPriorityTotal : 0;
      score += highPriorityRate * 20;

      // 连续性奖励 (0-20分)
      const recentCompletions = this.getRecentCompletions(tasks, 7); // 最近7天
      const consistencyScore = Math.min(recentCompletions.length / 7, 1) * 20;
      score += consistencyScore;

      return Math.round(Math.min(score, 100));
    } catch (error) {
      logger.error('计算生产力评分失败', error);
      return 0;
    }
  }

  /**
   * 获取成就列表
   */
  calculateAchievements(tasks: Task[]): TaskStats['achievements'] {
    const achievements = [
      {
        id: 'first_task',
        title: '初来乍到',
        description: '创建第一个任务',
        icon: '🎯',
        achieved: tasks.length > 0,
        progress: tasks.length > 0 ? 100 : 0,
      },
      {
        id: 'task_master',
        title: '任务大师',
        description: '完成100个任务',
        icon: '🏆',
        achieved: tasks.filter(t => t.status === 'completed').length >= 100,
        progress: Math.min((tasks.filter(t => t.status === 'completed').length / 100) * 100, 100),
      },
      {
        id: 'speed_demon',
        title: '效率达人',
        description: '一天内完成10个任务',
        icon: '⚡',
        achieved: this.checkDailyCompletionRecord(tasks, 10),
        progress: (this.getMaxDailyCompletions(tasks) / 10) * 100,
      },
      {
        id: 'priority_pro',
        title: '优先级专家',
        description: '完成所有高优先级任务',
        icon: '🎖️',
        achieved: this.checkAllHighPriorityCompleted(tasks),
        progress: this.getHighPriorityCompletionRate(tasks) * 100,
      },
      {
        id: 'streak_keeper',
        title: '连击保持者',
        description: '连续7天完成任务',
        icon: '🔥',
        achieved: this.checkCompletionStreak(tasks, 7),
        progress: (this.getCurrentStreak(tasks) / 7) * 100,
      },
    ];

    return achievements;
  }

  /**
   * 计算核心统计数据
   */
  private computeStats(tasks: Task[]): TaskStats {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
    const cancelledTasks = tasks.filter(t => t.status === 'cancelled').length;
    
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    const highPriorityTasks = tasks.filter(t => t.priority === 'high').length;
    const mediumPriorityTasks = tasks.filter(t => t.priority === 'medium').length;
    const lowPriorityTasks = tasks.filter(t => t.priority === 'low').length;
    
    const overdueTasks = this.getTasksOverdue(tasks).length;
    const todayTasks = this.getTasksDueToday(tasks).length;
    const weekTasks = this.getTasksInDateRange(tasks, 7).length;
    const monthTasks = this.getTasksInDateRange(tasks, 30).length;
    
    const weeklyTrend = this.calculateWeeklyTrend(tasks);
    const statusDistribution = this.calculateStatusDistribution(tasks);
    const priorityDistribution = this.calculatePriorityDistribution(tasks);
    const avgCompletionTime = this.calculateAverageCompletionTime(tasks);
    const productivityScore = this.calculateProductivityScore(tasks);
    const achievements = this.calculateAchievements(tasks);

    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      cancelledTasks,
      completionRate: Math.round(completionRate * 100) / 100,
      highPriorityTasks,
      mediumPriorityTasks,
      lowPriorityTasks,
      overdueTasks,
      todayTasks,
      weekTasks,
      monthTasks,
      weeklyCompletionTrend: weeklyTrend,
      statusDistribution,
      priorityDistribution,
      avgCompletionTime,
      productivityScore,
      achievements,
    };
  }

  /**
   * 生成任务哈希用于缓存键
   */
  private generateTasksHash(tasks: Task[]): string {
    const taskIds = tasks.map(t => t.id).sort().join(',');
    const lastModified = Math.max(...tasks.map(t => new Date(t.updatedAt || t.createdAt).getTime()));
    return `${taskIds.length}:${lastModified}`;
  }



  /**
   * 获取指定日期范围内的任务
   */
  private getTasksInDateRange(tasks: Task[], days: number): Task[] {
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    
    return tasks.filter(task => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= startDate && dueDate <= now;
    });
  }

  /**
   * 计算每周完成趋势
   */
  private calculateWeeklyTrend(tasks: Task[]): TaskStats['weeklyCompletionTrend'] {
    const trend = [];
    const now = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      
      const completed = tasks.filter(task => {
        if (!task.completedAt) return false;
        const completedDate = new Date(task.completedAt).toISOString().split('T')[0];
        return completedDate === dateStr;
      }).length;
      
      const created = tasks.filter(task => {
        const createdDate = new Date(task.createdAt).toISOString().split('T')[0];
        return createdDate === dateStr;
      }).length;
      
      trend.push({ date: dateStr, completed, created });
    }
    
    return trend;
  }

  /**
   * 计算状态分布
   */
  private calculateStatusDistribution(tasks: Task[]): TaskStats['statusDistribution'] {
    const statusColors = {
      pending: '#fbbf24',
      'in-progress': '#3b82f6',
      completed: '#10b981',
      cancelled: '#ef4444',
    };
    
    return Object.entries(statusColors).map(([status, color]) => ({
      name: status,
      value: tasks.filter(t => t.status === status).length,
      color,
    }));
  }

  /**
   * 计算优先级分布
   */
  private calculatePriorityDistribution(tasks: Task[]): TaskStats['priorityDistribution'] {
    const priorityColors = {
      high: '#ef4444',
      medium: '#f59e0b',
      low: '#10b981',
    };
    
    return Object.entries(priorityColors).map(([priority, color]) => ({
      name: priority,
      value: tasks.filter(t => t.priority === priority).length,
      color,
    }));
  }

  /**
   * 计算平均完成时间（小时）
   */
  private calculateAverageCompletionTime(tasks: Task[]): number {
    const completedTasks = tasks.filter(t => t.status === 'completed' && t.completedAt);
    
    if (completedTasks.length === 0) return 0;
    
    const totalTime = completedTasks.reduce((sum, task) => {
      const created = new Date(task.createdAt).getTime();
      const completed = new Date(task.completedAt!).getTime();
      return sum + (completed - created);
    }, 0);
    
    const avgMilliseconds = totalTime / completedTasks.length;
    return Math.round((avgMilliseconds / (1000 * 60 * 60)) * 100) / 100; // 转换为小时
  }

  /**
   * 获取最近完成的任务
   */
  private getRecentCompletions(tasks: Task[], days: number): Task[] {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return tasks.filter(task => {
      if (!task.completedAt) return false;
      return new Date(task.completedAt) >= cutoff;
    });
  }

  /**
   * 检查每日完成记录
   */
  private checkDailyCompletionRecord(tasks: Task[], target: number): boolean {
    return this.getMaxDailyCompletions(tasks) >= target;
  }

  /**
   * 获取最大每日完成数
   */
  private getMaxDailyCompletions(tasks: Task[]): number {
    const dailyCompletions = new Map<string, number>();
    
    tasks.forEach(task => {
      if (task.completedAt) {
        const date = new Date(task.completedAt).toISOString().split('T')[0];
        dailyCompletions.set(date, (dailyCompletions.get(date) || 0) + 1);
      }
    });
    
    return Math.max(...Array.from(dailyCompletions.values()), 0);
  }

  /**
   * 检查所有高优先级任务是否完成
   */
  private checkAllHighPriorityCompleted(tasks: Task[]): boolean {
    const highPriorityTasks = tasks.filter(t => t.priority === 'high');
    if (highPriorityTasks.length === 0) return false;
    return highPriorityTasks.every(t => t.status === 'completed');
  }

  /**
   * 获取高优先级任务完成率
   */
  private getHighPriorityCompletionRate(tasks: Task[]): number {
    const highPriorityTasks = tasks.filter(t => t.priority === 'high');
    if (highPriorityTasks.length === 0) return 0;
    const completed = highPriorityTasks.filter(t => t.status === 'completed').length;
    return completed / highPriorityTasks.length;
  }

  /**
   * 检查完成连击
   */
  private checkCompletionStreak(tasks: Task[], targetDays: number): boolean {
    return this.getCurrentStreak(tasks) >= targetDays;
  }

  /**
   * 获取当前连击天数
   */
  private getCurrentStreak(tasks: Task[]): number {
    const completionDates = new Set(
      tasks
        .filter(t => t.completedAt)
        .map(t => new Date(t.completedAt!).toISOString().split('T')[0])
    );
    
    let streak = 0;
    const today = new Date();
    
    for (let i = 0; i < 30; i++) { // 检查最近30天
      const checkDate = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = checkDate.toISOString().split('T')[0];
      
      if (completionDates.has(dateStr)) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  }

  /**
   * 获取空统计对象
   */
  private getEmptyStats(): TaskStats {
    return {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      cancelledTasks: 0,
      completionRate: 0,
      highPriorityTasks: 0,
      mediumPriorityTasks: 0,
      lowPriorityTasks: 0,
      overdueTasks: 0,
      todayTasks: 0,
      weekTasks: 0,
      monthTasks: 0,
      weeklyCompletionTrend: [],
      statusDistribution: [],
      priorityDistribution: [],
      avgCompletionTime: 0,
      productivityScore: 0,
      achievements: [],
    };
  }
}

// 导出单例实例
export const taskStatsService = TaskStatsService.getInstance();