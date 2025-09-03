import { create } from "zustand";
import { Task, TaskStatus, TaskPriority } from '../types/Task';
import { useTaskStateStore } from './TaskStateStore';
import { useTaskOperationStore } from './TaskOperationStore';
import { useTaskQueryStore, SearchOptions, FilterOptions } from './TaskQueryStore';
import { useTaskStatsStore, TaskStats, TimeRangeOptions } from './TaskStatsStore';
import { createComponentLogger } from "../lib/logging";

const logger = createComponentLogger('TaskStore');

// 组合任务状态接口 - 作为各个专门store的统一入口
interface TaskState {
  // 核心状态（来自TaskStateStore）
  tasks: Task[];
  isLoading: boolean;
  error: string | null;
  isInitialized: boolean;

  // 基础操作方法（来自TaskOperationStore）
  fetchTasks: (force?: boolean) => Promise<void>;
  addTask: (task: Omit<Task, "id">) => Promise<Task>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  reorderTasks: (taskIds: string[]) => Promise<void>;

  // 批量操作
  updateMultipleTasks: (updates: Array<{ id: string; updates: Partial<Task> }>) => Promise<void>;
  deleteMultipleTasks: (taskIds: string[]) => Promise<void>;
  completeMultipleTasks: (taskIds: string[]) => Promise<void>;
  addTasksBulk: (tasks: Array<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<Task[]>;
  deleteTasksBulk: (taskIds: string[]) => Promise<void>;

  // 查询方法（来自TaskQueryStore）
  getTaskById: (id: string) => Task | undefined;
  getTasksByStatus: (status: TaskStatus) => Task[];
  getTasksByPriority: (priority: TaskPriority) => Task[];
  getTasksDueToday: () => Task[];
  getTasksOverdue: () => Task[];
  searchTasks: (options: SearchOptions) => Promise<Task[]>;
  filterTasks: (options: FilterOptions) => Promise<Task[]>;

  // 统计方法（来自TaskStatsStore）
  getTaskStats: (timeRange?: TimeRangeOptions) => Promise<TaskStats>;
  getCompletionRate: (timeRange?: TimeRangeOptions) => number;
  getProductivityScore: (timeRange?: TimeRangeOptions) => number;

  // 缓存管理
  clearCache: () => void;
  getCacheStats: () => any;

  // 初始化和清理
  ensureInitialized: () => Promise<void>;
  destroy: () => void;
}

//// 创建组合任务存储 - 整合各个专门的store
export const useTaskStore = create<TaskState>()((set, get) => {
    // 获取各个专门store的实例
    const taskStateStore = useTaskStateStore.getState();
    const taskOperationStore = useTaskOperationStore.getState();
    const taskQueryStore = useTaskQueryStore.getState();
    const taskStatsStore = useTaskStatsStore.getState();

    return {
      // 核心状态（代理到TaskStateStore）
      get tasks() { return useTaskStateStore.getState().tasks; },
      get isLoading() { return useTaskStateStore.getState().isLoading; },
      get error() { return useTaskStateStore.getState().error; },
      get isInitialized() { return useTaskStateStore.getState().isInitialized; },

      // 基础操作方法（代理到TaskOperationStore）
      fetchTasks: (force?: boolean) => useTaskOperationStore.getState().fetchTasks(force),

      addTask: (task: Omit<Task, "id">) => useTaskOperationStore.getState().addTask(task),

      updateTask: (id: string, updates: Partial<Task>) => useTaskOperationStore.getState().updateTask(parseInt(id, 10), updates),

      deleteTask: (id: string) => useTaskOperationStore.getState().deleteTask(parseInt(id, 10)),

      completeTask: (id: string) => useTaskOperationStore.getState().completeTask(parseInt(id, 10)),

      reorderTasks: (taskIds: string[]) => useTaskOperationStore.getState().reorderTasks(taskIds.map(id => parseInt(id, 10))),

      // 批量操作方法（代理到TaskOperationStore）
      updateMultipleTasks: (updates: Array<{ id: string; updates: Partial<Task> }>) => useTaskOperationStore.getState().updateMultipleTasks(updates.map(u => ({ id: parseInt(u.id, 10), updates: u.updates }))),

      deleteMultipleTasks: (taskIds: string[]) => useTaskOperationStore.getState().deleteMultipleTasks(taskIds.map(id => parseInt(id, 10))),

      completeMultipleTasks: (taskIds: string[]) => useTaskOperationStore.getState().completeMultipleTasks(taskIds.map(id => parseInt(id, 10))),

      addTasksBulk: (tasks: Array<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>) => useTaskOperationStore.getState().addTasksBulk(tasks),

      deleteTasksBulk: (taskIds: string[]) => useTaskOperationStore.getState().deleteTasksBulk(taskIds.map(id => parseInt(id, 10))),

      // 查询方法（代理到TaskQueryStore）
      getTaskById: (id: string) => useTaskQueryStore.getState().getTaskById(id),
      getTasksByStatus: (status: TaskStatus) => useTaskQueryStore.getState().getTasksByStatus(status),
      getTasksByPriority: (priority: TaskPriority) => useTaskQueryStore.getState().getTasksByPriority(priority),
      getTasksDueToday: () => useTaskQueryStore.getState().getTasksDueToday(),
      getTasksOverdue: () => useTaskQueryStore.getState().getTasksOverdue(),
      searchTasks: (options: SearchOptions) => useTaskQueryStore.getState().searchTasks(options),
      filterTasks: (options: FilterOptions) => useTaskQueryStore.getState().filterTasks(options),

      // 统计方法（代理到TaskStatsStore）
      getTaskStats: (timeRange?: TimeRangeOptions) => useTaskStatsStore.getState().getTaskStats(timeRange),
      getCompletionRate: (timeRange?: TimeRangeOptions) => useTaskStatsStore.getState().getCompletionRate(timeRange),
      getProductivityScore: (timeRange?: TimeRangeOptions) => useTaskStatsStore.getState().getProductivityScore(timeRange),

      // 缓存管理（代理到各个store）
       clearCache: () => {
         useTaskQueryStore.getState().clearQueryCache();
         useTaskStatsStore.getState().clearStatsCache();
       },

       getCacheStats: () => {
          return {
            query: useTaskQueryStore.getState().getQueryCacheStats(),
            stats: {}, // TaskStatsStore暂时没有getCacheStats方法
          };
        },

      // 初始化和清理
       ensureInitialized: async () => {
         await useTaskOperationStore.getState().ensureInitialized();
       },

       destroy: () => {
         useTaskStateStore.getState().reset();
         useTaskOperationStore.getState().destroy();
         useTaskQueryStore.getState().destroy();
         useTaskStatsStore.getState().destroy();
         logger.info('TaskStore 组合器已销毁');
       },
    };
  }
);

// 在应用启动时初始化任务存储
export const initTaskStore = async () => {
  logger.info('初始化TaskStore组合器');
  await useTaskStore.getState().ensureInitialized();
};
