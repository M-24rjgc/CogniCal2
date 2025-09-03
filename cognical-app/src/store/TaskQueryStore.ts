import { create } from "zustand";
import { Task, TaskStatus, TaskPriority } from '../types/Task';
import { taskStatsService } from "../services/TaskStatsService";
import { taskCacheService } from "../services/TaskCacheService";
import { createComponentLogger } from "../lib/logging";
import { useTaskStateStore } from './TaskStateStore';

const logger = createComponentLogger('TaskQueryStore');

// 搜索和过滤选项
export interface SearchOptions {
  query: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  tags?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface FilterOptions {
  status?: TaskStatus;
  priority?: TaskPriority;
  tags?: string[];
  completed?: boolean;
  overdue?: boolean;
  dueToday?: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

// 任务查询接口
interface TaskQueryState {
  // 基础查询
  getTaskById: (id: string) => Task | undefined;
  getTasksByStatus: (status: TaskStatus) => Task[];
  getTasksByPriority: (priority: TaskPriority) => Task[];
  getTasksDueToday: () => Task[];
  getTasksOverdue: () => Task[];
  getTasksByTag: (tag: string) => Task[];
  getTasksByDateRange: (start: Date, end: Date) => Task[];

  // 高级搜索和过滤
  searchTasks: (options: SearchOptions) => Promise<Task[]>;
  filterTasks: (options: FilterOptions) => Promise<Task[]>;
  
  // 智能查询
  getRecentTasks: (limit?: number) => Task[];
  getUpcomingTasks: (days?: number) => Task[];
  getHighPriorityTasks: () => Task[];
  getTasksWithoutTags: () => Task[];
  getTasksCreatedToday: () => Task[];
  getTasksModifiedToday: () => Task[];

  // 统计查询
  getTaskCountByStatus: () => Record<TaskStatus, number>;
  getTaskCountByPriority: () => Record<TaskPriority, number>;
  getCompletionRate: () => number;
  getAverageCompletionTime: () => number;
  getTasksCompletedThisWeek: () => Task[];
  getTasksCompletedThisMonth: () => Task[];

  // 缓存管理
  clearQueryCache: () => void;
  getQueryCacheStats: () => any;

  // 销毁方法
  destroy: () => void;
}

// 创建任务查询存储
export const useTaskQueryStore = create<TaskQueryState>()((set, get) => ({
  // 根据ID获取任务
  getTaskById: (id: string) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.getTaskById(id);
  },

  // 根据状态获取任务
  getTasksByStatus: (status: TaskStatus) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.getTasksByStatus(status);
  },

  // 根据优先级获取任务
  getTasksByPriority: (priority: TaskPriority) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.getTasksByPriority(priority);
  },

  // 获取今天到期的任务
  getTasksDueToday: () => {
    const stateStore = useTaskStateStore.getState();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return stateStore.tasks.filter(task => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= today && dueDate < tomorrow;
    });
  },

  // 获取过期任务
  getTasksOverdue: () => {
    const stateStore = useTaskStateStore.getState();
    const now = new Date();
    
    return stateStore.tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      return new Date(task.dueDate) < now;
    });
  },

  // 根据标签获取任务
  getTasksByTag: (tag: string) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.tasks.filter(task => 
      task.tags && task.tags.includes(tag)
    );
  },

  // 根据日期范围获取任务
  getTasksByDateRange: (start: Date, end: Date) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.tasks.filter(task => {
      if (!task.dueDate) return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= start && dueDate <= end;
    });
  },

  // 搜索任务
  searchTasks: async (options: SearchOptions) => {
    try {
      const stateStore = useTaskStateStore.getState();
      const cacheKey = `search_${JSON.stringify(options)}`;
        let result = taskCacheService.getCachedSearchResults(cacheKey);
        
        if (!result) {
          result = taskStatsService.searchTasks(stateStore.tasks, options.query);
          taskCacheService.cacheSearchResults(cacheKey, result);
        }
        
        logger.info(`搜索任务: "${options.query}", 找到 ${result.length} 个结果`);
        return result;
    } catch (error) {
      logger.error("搜索任务失败", error);
      return [];
    }
  },

  // 过滤任务
  filterTasks: async (options: FilterOptions) => {
    try {
      const stateStore = useTaskStateStore.getState();
      const cacheKey = `filter_${JSON.stringify(options)}`;
      let result = taskCacheService.getCachedFilterResults(cacheKey);
      
      if (!result) {
        // 转换FilterOptions为TaskFilter格式
        const taskFilter = {
          status: options.status ? [options.status] : undefined,
          priority: options.priority ? [options.priority] : undefined,
          tags: options.tags,
          dateRange: options.dateRange
        };
        result = taskStatsService.filterTasks(stateStore.tasks, taskFilter);
        taskCacheService.cacheFilterResults(cacheKey, result);
      }
      
      logger.info(`过滤任务, 找到 ${result.length} 个结果`);
      return result;
    } catch (error) {
      logger.error("过滤任务失败", error);
      return [];
    }
  },

  // 获取最近的任务
  getRecentTasks: (limit = 10) => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.tasks
      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
      .slice(0, limit);
  },

  // 获取即将到期的任务
  getUpcomingTasks: (days = 7) => {
    const stateStore = useTaskStateStore.getState();
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(now.getDate() + days);

    return stateStore.tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      const dueDate = new Date(task.dueDate);
      return dueDate >= now && dueDate <= futureDate;
    }).sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());
  },

  // 获取高优先级任务
  getHighPriorityTasks: () => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.tasks.filter(task => 
      task.priority === 'high' && task.status !== 'completed'
    );
  },

  // 获取没有标签的任务
  getTasksWithoutTags: () => {
    const stateStore = useTaskStateStore.getState();
    return stateStore.tasks.filter(task => 
      !task.tags || task.tags.length === 0
    );
  },

  // 获取今天创建的任务
  getTasksCreatedToday: () => {
    const stateStore = useTaskStateStore.getState();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return stateStore.tasks.filter(task => {
      const createdDate = new Date(task.createdAt);
      return createdDate >= today && createdDate < tomorrow;
    });
  },

  // 获取今天修改的任务
  getTasksModifiedToday: () => {
    const stateStore = useTaskStateStore.getState();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return stateStore.tasks.filter(task => {
      if (!task.updatedAt) return false;
      const updatedDate = new Date(task.updatedAt);
      return updatedDate >= today && updatedDate < tomorrow;
    });
  },

  // 按状态统计任务数量
  getTaskCountByStatus: () => {
    const stateStore = useTaskStateStore.getState();
    const counts: Record<TaskStatus, number> = {
      'pending': 0,
      'in-progress': 0,
      'completed': 0,
      'cancelled': 0
    };

    stateStore.tasks.forEach(task => {
      counts[task.status]++;
    });

    return counts;
  },

  // 按优先级统计任务数量
  getTaskCountByPriority: () => {
    const stateStore = useTaskStateStore.getState();
    const counts: Record<TaskPriority, number> = {
      'low': 0,
      'medium': 0,
      'high': 0
    };

    stateStore.tasks.forEach(task => {
      counts[task.priority]++;
    });

    return counts;
  },

  // 获取完成率
  getCompletionRate: () => {
    const stateStore = useTaskStateStore.getState();
    const totalTasks = stateStore.tasks.length;
    if (totalTasks === 0) return 0;
    
    const completedTasks = stateStore.tasks.filter(task => task.status === 'completed').length;
    return (completedTasks / totalTasks) * 100;
  },

  // 获取平均完成时间（小时）
  getAverageCompletionTime: () => {
    const stateStore = useTaskStateStore.getState();
    const completedTasks = stateStore.tasks.filter(task => 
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

  // 获取本周完成的任务
  getTasksCompletedThisWeek: () => {
    const stateStore = useTaskStateStore.getState();
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    return stateStore.tasks.filter(task => {
      if (task.status !== 'completed' || !task.completedAt) return false;
      const completedDate = new Date(task.completedAt);
      return completedDate >= weekStart;
    });
  },

  // 获取本月完成的任务
  getTasksCompletedThisMonth: () => {
    const stateStore = useTaskStateStore.getState();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    return stateStore.tasks.filter(task => {
      if (task.status !== 'completed' || !task.completedAt) return false;
      const completedDate = new Date(task.completedAt);
      return completedDate >= monthStart;
    });
  },

  // 清除查询缓存
  clearQueryCache: () => {
    taskCacheService.clearCache();
    logger.info("查询缓存已清除");
  },

  // 获取查询缓存统计
  getQueryCacheStats: () => {
    return taskCacheService.getCacheStats();
  },

  // 销毁方法
  destroy: () => {
    get().clearQueryCache();
    logger.info('TaskQueryStore 已销毁');
  },
}));