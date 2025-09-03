import { create } from "zustand";
import { Task, TaskStatus, TaskPriority } from '../types/Task';
import { taskStatsService, TaskStats } from "../services/TaskStatsService";
import { createComponentLogger } from "../lib/logging";
import { useTaskStateStore } from './TaskStateStore';

const logger = createComponentLogger('TaskStatsStore');

// 重新导出TaskStats类型
export type { TaskStats };

// 时间范围选项
export interface TimeRangeOptions {
  start: Date;
  end: Date;
}

// 任务统计接口
interface TaskStatsState {
  // 基础统计
  getTaskStats: (timeRange?: TimeRangeOptions) => Promise<TaskStats>;
  getCompletionRate: (timeRange?: TimeRangeOptions) => number;
  getProductivityScore: (timeRange?: TimeRangeOptions) => number;
  
  // 时间相关统计
  getDailyStats: (date: Date) => Promise<TaskStats>;
  getWeeklyStats: (weekStart: Date) => Promise<TaskStats>;
  getMonthlyStats: (year: number, month: number) => Promise<TaskStats>;
  getYearlyStats: (year: number) => Promise<TaskStats>;
  
  // 趋势分析
  getProductivityTrends: (days: number) => Promise<TaskStats['weeklyCompletionTrend']>;
  getCompletionTrends: (days: number) => Promise<{ date: string; rate: number }[]>;
  getCreationTrends: (days: number) => Promise<{ date: string; count: number }[]>;
  
  // 分布统计
  getPriorityDistribution: (timeRange?: TimeRangeOptions) => Record<TaskPriority, number>;
  getStatusDistribution: (timeRange?: TimeRangeOptions) => Record<TaskStatus, number>;
  getTagsDistribution: (timeRange?: TimeRangeOptions, limit?: number) => Record<string, number>;
  
  // 性能指标
  getAverageCompletionTime: (timeRange?: TimeRangeOptions) => number;
  getTaskVelocity: (days: number) => number; // 每天完成的任务数
  getBurndownData: (days: number) => { date: string; remaining: number; completed: number }[];
  
  // 预测分析
  predictCompletionDate: (taskId: string) => Date | null;
  getWorkloadForecast: (days: number) => { date: string; estimatedLoad: number }[];
  getSimilarTasks: (taskId: string) => Task[];
  
  // 比较分析
  compareTimeRanges: (range1: TimeRangeOptions, range2: TimeRangeOptions) => Promise<{
    range1Stats: TaskStats;
    range2Stats: TaskStats;
    improvements: Record<string, number>;
  }>;
  
  // 缓存管理
  clearStatsCache: () => void;
  refreshStats: () => Promise<void>;

  // 销毁方法
  destroy: () => void;
}

// 创建任务统计存储
export const useTaskStatsStore = create<TaskStatsState>()((set, get) => ({
  // 获取任务统计
  getTaskStats: async (timeRange?: TimeRangeOptions) => {
    try {
      const stateStore = useTaskStateStore.getState();
      let tasks = stateStore.tasks;
      
      // 如果指定了时间范围，过滤任务
      if (timeRange) {
        tasks = tasks.filter(task => {
          const taskDate = new Date(task.createdAt);
          return taskDate >= timeRange.start && taskDate <= timeRange.end;
        });
      }
      
      const stats = await taskStatsService.getTaskStats(tasks);
      logger.info(`获取任务统计: ${tasks.length} 个任务`);
      return stats;
    } catch (error) {
      logger.error("获取任务统计失败", error);
      throw error;
    }
  },

  // 获取完成率
  getCompletionRate: (timeRange?: TimeRangeOptions) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    if (tasks.length === 0) return 0;
    
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    return (completedTasks / tasks.length) * 100;
  },

  // 获取生产力评分
  getProductivityScore: (timeRange?: TimeRangeOptions) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    if (tasks.length === 0) return 0;
    
    const completedTasks = tasks.filter(task => task.status === 'completed');
    const highPriorityCompleted = completedTasks.filter(task => task.priority === 'high').length;
    const mediumPriorityCompleted = completedTasks.filter(task => task.priority === 'medium').length;
    const lowPriorityCompleted = completedTasks.filter(task => task.priority === 'low').length;
    
    // 加权评分：高优先级3分，中优先级2分，低优先级1分
    const weightedScore = (highPriorityCompleted * 3) + (mediumPriorityCompleted * 2) + (lowPriorityCompleted * 1);
    const maxPossibleScore = tasks.length * 3; // 假设所有任务都是高优先级
    
    return maxPossibleScore > 0 ? (weightedScore / maxPossibleScore) * 100 : 0;
  },

  // 获取每日统计
  getDailyStats: async (date: Date) => {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);
    
    return await get().getTaskStats({ start: startOfDay, end: endOfDay });
  },

  // 获取每周统计
  getWeeklyStats: async (weekStart: Date) => {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    
    return await get().getTaskStats({ start: weekStart, end: weekEnd });
  },

  // 获取每月统计
  getMonthlyStats: async (year: number, month: number) => {
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999);
    
    return await get().getTaskStats({ start: monthStart, end: monthEnd });
  },

  // 获取每年统计
  getYearlyStats: async (year: number) => {
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);
    
    return await get().getTaskStats({ start: yearStart, end: yearEnd });
  },

  // 获取生产力趋势
  getProductivityTrends: async (days: number) => {
    const stateStore = useTaskStateStore.getState();
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    const trends: TaskStats['weeklyCompletionTrend'] = [];
    
    for (let i = 0; i < days; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);
      
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);
      
      const dayTasks = stateStore.tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= dayStart && taskDate <= dayEnd;
      });
      
      const completedTasks = dayTasks.filter(task => 
        task.status === 'completed' && task.completedAt &&
        new Date(task.completedAt) >= dayStart && new Date(task.completedAt) <= dayEnd
      ).length;
      
      const createdTasks = dayTasks.length;
      
      trends.push({
        date: currentDate.toISOString().split('T')[0],
        completed: completedTasks,
        created: createdTasks
      });
    }
    
    return trends;
  },

  // 获取完成趋势
  getCompletionTrends: async (days: number) => {
    const trends = await get().getProductivityTrends(days);
    return trends.map(trend => ({
      date: trend.date,
      rate: trend.completed / (trend.completed + trend.created) * 100
    }));
  },

  // 获取创建趋势
  getCreationTrends: async (days: number) => {
    const trends = await get().getProductivityTrends(days);
    return trends.map(trend => ({
      date: trend.date,
      count: trend.created
    }));
  },

  // 获取优先级分布
  getPriorityDistribution: (timeRange?: TimeRangeOptions) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    const distribution: Record<TaskPriority, number> = {
      'low': 0,
      'medium': 0,
      'high': 0
    };
    
    tasks.forEach(task => {
      distribution[task.priority]++;
    });
    
    return distribution;
  },

  // 获取状态分布
  getStatusDistribution: (timeRange?: TimeRangeOptions) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    const distribution: Record<TaskStatus, number> = {
        'pending': 0,
        'in-progress': 0,
        'completed': 0,
        'cancelled': 0
      };
    
    tasks.forEach(task => {
      distribution[task.status]++;
    });
    
    return distribution;
  },

  // 获取标签分布
  getTagsDistribution: (timeRange?: TimeRangeOptions, limit = 10) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    const tagCounts: Record<string, number> = {};
    
    tasks.forEach(task => {
      if (task.tags) {
        task.tags.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      }
    });
    
    // 按使用频率排序并限制数量
    const sortedTags = Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit)
      .reduce((obj, [tag, count]) => {
        obj[tag] = count;
        return obj;
      }, {} as Record<string, number>);
    
    return sortedTags;
  },

  // 获取平均完成时间
  getAverageCompletionTime: (timeRange?: TimeRangeOptions) => {
    const stateStore = useTaskStateStore.getState();
    let tasks = stateStore.tasks;
    
    if (timeRange) {
      tasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt);
        return taskDate >= timeRange.start && taskDate <= timeRange.end;
      });
    }
    
    const completedTasks = tasks.filter(task => 
      task.status === 'completed' && task.completedAt
    );
    
    if (completedTasks.length === 0) return 0;
    
    const totalTime = completedTasks.reduce((sum, task) => {
      const created = new Date(task.createdAt).getTime();
      const completed = new Date(task.completedAt!).getTime();
      return sum + (completed - created);
    }, 0);
    
    // 返回平均时间（小时）
    return totalTime / completedTasks.length / (1000 * 60 * 60);
  },

  // 获取任务速度（每天完成的任务数）
  getTaskVelocity: (days: number) => {
    const stateStore = useTaskStateStore.getState();
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    const completedTasks = stateStore.tasks.filter(task => {
      if (task.status !== 'completed' || !task.completedAt) return false;
      const completedDate = new Date(task.completedAt);
      return completedDate >= startDate && completedDate <= endDate;
    });
    
    return completedTasks.length / days;
  },

  // 获取燃尽图数据
  getBurndownData: (days: number) => {
    const stateStore = useTaskStateStore.getState();
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    const burndownData: { date: string; remaining: number; completed: number }[] = [];
    let totalTasks = stateStore.tasks.length;
    
    for (let i = 0; i < days; i++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(startDate.getDate() + i);
      
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);
      
      const completedByThisDay = stateStore.tasks.filter(task => {
        if (task.status !== 'completed' || !task.completedAt) return false;
        return new Date(task.completedAt) <= dayEnd;
      }).length;
      
      burndownData.push({
        date: currentDate.toISOString().split('T')[0],
        remaining: totalTasks - completedByThisDay,
        completed: completedByThisDay
      });
    }
    
    return burndownData;
  },

  // 预测完成日期
  predictCompletionDate: (taskId: string) => {
    const stateStore = useTaskStateStore.getState();
    const task = stateStore.getTaskById(taskId);
    
    if (!task || task.status === 'completed') return null;
    
    // 基于历史数据预测
    const averageCompletionTime = get().getAverageCompletionTime();
    if (averageCompletionTime === 0) return null;
    
    const createdDate = new Date(task.createdAt);
    const predictedDate = new Date(createdDate.getTime() + (averageCompletionTime * 60 * 60 * 1000));
    
    return predictedDate;
  },

  // 获取工作负载预测
  getWorkloadForecast: (days: number) => {
    const velocity = get().getTaskVelocity(30); // 基于过去30天的速度
    const forecast: { date: string; estimatedLoad: number }[] = [];
    
    for (let i = 1; i <= days; i++) {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + i);
      
      // 简单的线性预测
      const estimatedLoad = Math.round(velocity * i);
      
      forecast.push({
        date: futureDate.toISOString().split('T')[0],
        estimatedLoad
      });
    }
    
    return forecast;
  },

  // 获取相似任务
  getSimilarTasks: (taskId: string) => {
    const stateStore = useTaskStateStore.getState();
    const targetTask = stateStore.getTaskById(taskId);
    
    if (!targetTask) return [];
    
    const allTasks = stateStore.tasks.filter(task => task.id.toString() !== taskId);
    
    // 基于标题、标签和优先级的相似度计算
    const similarTasks = allTasks.filter(task => {
      let similarity = 0;
      
      // 优先级匹配
      if (task.priority === targetTask.priority) similarity += 0.3;
      
      // 标签匹配
      const targetTags = targetTask.tags || [];
      const taskTags = task.tags || [];
      const commonTags = targetTags.filter(tag => taskTags.includes(tag));
      if (commonTags.length > 0) {
        similarity += (commonTags.length / Math.max(targetTags.length, taskTags.length)) * 0.4;
      }
      
      // 标题相似度（简单的关键词匹配）
      const targetWords = targetTask.title.toLowerCase().split(' ');
      const taskWords = task.title.toLowerCase().split(' ');
      const commonWords = targetWords.filter(word => taskWords.includes(word) && word.length > 2);
      if (commonWords.length > 0) {
        similarity += (commonWords.length / Math.max(targetWords.length, taskWords.length)) * 0.3;
      }
      
      return similarity > 0.3; // 相似度阈值
    });
    
    // 按相似度排序并返回前5个
    return similarTasks.slice(0, 5);
  },

  // 比较时间范围
  compareTimeRanges: async (range1: TimeRangeOptions, range2: TimeRangeOptions) => {
    const range1Stats = await get().getTaskStats(range1);
    const range2Stats = await get().getTaskStats(range2);
    
    const improvements = {
      completionRate: range1Stats.completionRate - range2Stats.completionRate,
      totalTasks: range1Stats.totalTasks - range2Stats.totalTasks,
      completedTasks: range1Stats.completedTasks - range2Stats.completedTasks,
      averageCompletionTime: range1Stats.avgCompletionTime - range2Stats.avgCompletionTime
    };
    
    return {
      range1Stats,
      range2Stats,
      improvements
    };
  },

  // 清除统计缓存
  clearStatsCache: () => {
    // 这里可以清除相关的缓存
    logger.info("统计缓存已清除");
  },

  // 刷新统计
  refreshStats: async () => {
    get().clearStatsCache();
    await get().getTaskStats();
    logger.info("统计数据已刷新");
  },

  // 销毁方法
  destroy: () => {
    get().clearStatsCache();
    logger.info('TaskStatsStore 已销毁');
  },
}));