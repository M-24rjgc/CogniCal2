import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Task } from '../types/Task';
import { createComponentLogger } from "../lib/logging";
import { environmentService } from "../lib/environment/EnvironmentService";

const logger = createComponentLogger('TaskStateStore');

// 核心状态接口 - 只包含最基本的状态
interface TaskStateCore {
  // 核心数据状态
  tasks: Task[];
  isLoading: boolean;
  error: string | null;
  isInitialized: boolean;
  
  // 基础状态操作
  setTasks: (tasks: Task[]) => void;
  addTaskToState: (task: Task) => void;
  updateTaskInState: (id: string, updates: Partial<Task>) => void;
  removeTaskFromState: (id: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setInitialized: (initialized: boolean) => void;
  
  // 基础查询方法
  getTaskById: (id: string) => Task | undefined;
  getTasksByStatus: (status: Task['status']) => Task[];
  getTasksByPriority: (priority: Task['priority']) => Task[];
  
  // 清理方法
  reset: () => void;
}

// 使用SQLite或localStorage，取决于环境
const useSQLite = environmentService.canUseSQLite();

// 创建核心状态存储
export const useTaskStateStore = create<TaskStateCore>()(
  persist(
    (set, get) => ({
      // 初始状态
      tasks: [],
      isLoading: false,
      error: null,
      isInitialized: false,

      // 设置任务列表
      setTasks: (tasks) => {
        set({ tasks });
        logger.debug(`状态更新: 设置 ${tasks.length} 个任务`);
      },

      // 添加任务到状态
      addTaskToState: (task) => {
        const currentTasks = get().tasks;
        set({ tasks: [...currentTasks, task] });
        logger.debug(`状态更新: 添加任务 ${task.id}`);
      },

      // 更新状态中的任务
      updateTaskInState: (id, updates) => {
        const currentTasks = get().tasks;
        const taskIndex = currentTasks.findIndex(task => task.id.toString() === id);
        
        if (taskIndex !== -1) {
          const updatedTasks = [...currentTasks];
          updatedTasks[taskIndex] = { ...updatedTasks[taskIndex], ...updates };
          set({ tasks: updatedTasks });
          logger.debug(`状态更新: 更新任务 ${id}`);
        } else {
          logger.warn(`尝试更新不存在的任务: ${id}`);
        }
      },

      // 从状态中移除任务
      removeTaskFromState: (id) => {
        const currentTasks = get().tasks;
        const updatedTasks = currentTasks.filter(task => task.id.toString() !== id);
        set({ tasks: updatedTasks });
        logger.debug(`状态更新: 移除任务 ${id}`);
      },

      // 设置加载状态
      setLoading: (isLoading) => {
        set({ isLoading });
      },

      // 设置错误状态
      setError: (error) => {
        set({ error });
      },

      // 设置初始化状态
      setInitialized: (isInitialized) => {
        set({ isInitialized });
      },

      // 基础查询方法
      getTaskById: (id) => {
        return get().tasks.find((task) => task.id.toString() === id);
      },

      getTasksByStatus: (status) => {
        return get().tasks.filter((task) => task.status === status);
      },

      getTasksByPriority: (priority) => {
        return get().tasks.filter((task) => task.priority === priority);
      },

      // 重置状态
      reset: () => {
        set({
          tasks: [],
          isLoading: false,
          error: null,
          isInitialized: false,
        });
        logger.info('TaskStateStore 已重置');
      },
    }),
    {
      name: "task-state-storage",
      // 只在不使用SQLite时持久化到localStorage
      skipHydration: useSQLite,
      // 只持久化核心状态
      partialize: (state) => ({
        tasks: state.tasks,
        isLoading: state.isLoading,
        error: state.error,
        isInitialized: state.isInitialized,
      }),
    }
  )
);