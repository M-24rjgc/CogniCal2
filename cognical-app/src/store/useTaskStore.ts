import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Task } from "../types/Task";
import { databaseService } from "../lib/db/DatabaseService";
import { environmentService } from "../lib/environment/EnvironmentService";
import { tauriNotificationService } from "../lib/notifications/TauriNotificationService";
import { taskCacheManager } from "../lib/cache/OptimizedTaskCache";
import { createComponentLogger } from "../lib/logging";

const logger = createComponentLogger('TaskStore');

interface TaskState {
  tasks: Task[];
  isLoading: boolean;
  error: string | null;

  // 缓存和性能相关
  lastFetchTime: number;
  cacheExpiryTime: number; // 缓存过期时间(毫秒)
  isInitialized: boolean;
  pendingOperations: Map<string, Promise<any>>; // 防止重复操作
  filteredTasksCache: Map<string, Task[]>; // 过滤结果缓存
  searchCache: Map<string, Task[]>; // 搜索结果缓存
  _cleanupTimer: NodeJS.Timeout | null; // 清理定时器

  // 操作方法
  fetchTasks: (force?: boolean) => Promise<void>;
  addTask: (task: Omit<Task, "id">) => Promise<Task>;
  updateTask: (id: number, updates: Partial<Task>) => Promise<Task>;
  deleteTask: (id: number) => Promise<void>;
  completeTask: (id: number) => Promise<void>;
  reorderTasks: (taskIds: number[]) => Promise<void>;

  // 批量操作方法
  updateMultipleTasks: (
    taskIds: number[],
    updates: Partial<Task>
  ) => Promise<void>;
  deleteMultipleTasks: (taskIds: number[]) => Promise<void>;
  completeMultipleTasks: (taskIds: number[]) => Promise<void>;
  // 新增高性能批量API（使用数据库事务）
  addTasksBulk: (tasks: Omit<Task, 'id'>[]) => Promise<Task[]>;
  deleteTasksBulk: (taskIds: number[]) => Promise<number>;

  // 辅助方法
  getTaskById: (id: number) => Task | undefined;
  getTasksByStatus: (status: string) => Task[];
  getTasksByPriority: (priority: string) => Task[];
  getTasksDueToday: () => Task[];
  getTasksOverdue: () => Task[];

  // 缓存和性能方法
  getCachedFilteredTasks: (filterKey: string) => Task[] | null;
  setCachedFilteredTasks: (filterKey: string, tasks: Task[]) => void;
  getCachedSearchResults: (searchQuery: string) => Task[] | null;
  setCachedSearchResults: (searchQuery: string, tasks: Task[]) => void;
  clearCache: () => void;
  shouldRefreshCache: () => boolean;
  ensureInitialized: () => Promise<void>;
  getCacheStats: () => any;
  destroy: () => void;
  _startCacheCleanup: () => void;
  _stopCacheCleanup: () => void;
}

// 缓存配置
const CACHE_CONFIG = {
  EXPIRY_TIME: 5 * 60 * 1000, // 5分钟缓存过期
  MAX_CACHE_SIZE: 50, // 最大缓存条目数
  SEARCH_CACHE_SIZE: 20, // 搜索缓存大小
  CLEANUP_INTERVAL: 2 * 60 * 1000, // 2分钟清理一次
};

// 使用SQLite或localStorage，取决于环境
const useSQLite = environmentService.canUseSQLite();

// 创建任务存储
export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      isLoading: false,
      error: null,

      // 缓存和性能相关状态
      lastFetchTime: 0,
      cacheExpiryTime: CACHE_CONFIG.EXPIRY_TIME,
      isInitialized: false,
      pendingOperations: new Map(),
      filteredTasksCache: new Map(),
      searchCache: new Map(),
      
      // 定期清理缓存的定时器
      _cleanupTimer: null as NodeJS.Timeout | null,

      // 获取所有任务(带缓存)
      fetchTasks: async (force = false) => {
        const state = get();

        // 安全检查：确保Map对象存在
        if (!(state.pendingOperations instanceof Map)) {
          set({ pendingOperations: new Map() });
        }

        // 检查缓存是否有效（force=true 时跳过缓存）
        if (!force && state.isInitialized && !state.shouldRefreshCache()) {
          return; // 缓存仍然有效，无需重新获取
        }

        // 防止重复请求
        const fetchKey = "fetchTasks";
        if (state.pendingOperations.has(fetchKey)) {
          return await state.pendingOperations.get(fetchKey);
        }

        const fetchPromise = (async () => {
          set({ isLoading: true, error: null });

          try {
            let tasks: Task[];

            if (useSQLite) {
              // 添加延迟以确保Tauri环境下SQLite事务完成
              await new Promise(resolve => setTimeout(resolve, 500));
              // 从SQLite获取任务
              tasks = await databaseService.getAllTasks();
            } else {
              // 从localStorage获取任务（兼容Web环境）
              const tasksJson = localStorage.getItem("tasks");
              tasks = tasksJson ? JSON.parse(tasksJson) : [];
            }

            set({
            tasks,
            isLoading: false,
            lastFetchTime: Date.now(),
            isInitialized: true,
          });
          
          // 启动定期缓存清理
          get()._startCacheCleanup();

            // 清空过时的缓存
            taskCacheManager.clearAll();
          } catch (error) {
            logger.error("获取任务失败", error, { action: 'fetchTasks' });
            set({ error: "获取任务失败", isLoading: false });
          } finally {
            get().pendingOperations.delete(fetchKey);
          }
        })();

        state.pendingOperations.set(fetchKey, fetchPromise);
        return await fetchPromise;
      },

      // 添加任务
      addTask: async (taskData) => {
        set({ isLoading: true, error: null });

        try {
          const now = new Date().toISOString();
          const baseTask: Omit<Task, 'id'> = {
            ...taskData,
            createdAt: now,
            updatedAt: now,
            status: taskData.status || "pending",
            priority: taskData.priority || "medium",
          };

          let savedTask: Task;

          if (useSQLite) {
            // 保存到SQLite（不传入显式ID，使用自增ID）
            const id = await databaseService.saveTask(baseTask as any);
            savedTask = { ...baseTask, id } as Task;

            // 更新统计数据
            const today = new Date().toISOString().split("T")[0];
            await databaseService.updateStatistics(today, { createdTasks: 1 });

            // 在Tauri环境下，添加延迟确保SQLite事务完成
            await new Promise(resolve => setTimeout(resolve, 300));
            
            // 重新获取所有任务以确保数据一致性（强制刷新）
            await get().fetchTasks(true);
          } else {
            // 保存到localStorage（兼容Web环境）
            const tasks = get().tasks;
            // 修复ID生成逻辑，过滤掉无效的ID值
            const validIds = tasks.map((t) => t.id).filter((id) => !isNaN(id) && id > 0);
            const maxId = validIds.length > 0 ? Math.max(...validIds) : 0;
            savedTask = { ...baseTask, id: maxId + 1 } as Task;

            const updatedTasks = [...tasks, savedTask];
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            set({ tasks: updatedTasks });
          }

          // 如果有截止日期，创建通知
          if (savedTask.dueDate) {
            await tauriNotificationService.createTaskNotifications(savedTask);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
          return savedTask;
        } catch (error) {
          logger.error("添加任务失败", error, { action: 'addTask', metadata: { taskData } });
          set({ error: "添加任务失败", isLoading: false });
          throw error;
        }
      },

      // 更新任务
      updateTask: async (id, updates) => {
        set({ isLoading: true, error: null });

        try {
          const existingTask = get().getTaskById(id);
          if (!existingTask) {
            throw new Error(`任务 ${id} 不存在`);
          }

          const now = new Date().toISOString();
          const updatedTask: Task = {
            ...existingTask,
            ...updates,
            updatedAt: now,
          };

          // 如果任务状态变为已完成，设置完成时间
          if (updatedTask.status === "completed" && !updatedTask.completedAt) {
            updatedTask.completedAt = now;
            logger.info(
              "任务被标记为已完成，设置完成时间",
              { action: 'updateTask', taskId: id.toString(), metadata: { completedAt: updatedTask.completedAt } }
            );
          }

          // 如果任务状态从已完成变为其他状态，清除完成时间
          if (updatedTask.status !== "completed" && updatedTask.completedAt) {
            updatedTask.completedAt = undefined;
            logger.info("任务状态从已完成变为其他状态，清除完成时间", { 
              action: 'updateTask', 
              taskId: id.toString() 
            });
          }

          logger.debug("更新任务数据", {
            action: 'updateTask',
            taskId: updatedTask.id.toString(),
            metadata: {
              title: updatedTask.title,
              status: updatedTask.status,
              createdAt: updatedTask.createdAt,
              completedAt: updatedTask.completedAt,
              updatedAt: updatedTask.updatedAt,
            }
          });

          if (useSQLite) {
            // 更新SQLite中的任务
            await databaseService.saveTask(updatedTask);

            // 如果任务状态变为已完成，更新统计数据
            if (updatedTask.status === "completed" && updatedTask.completedAt) {
              const completedDate = new Date(updatedTask.completedAt)
                .toISOString()
                .split("T")[0];
              await databaseService.updateStatistics(completedDate, {
                completedTasks: 1,
                totalTime: updatedTask.actualTime || 0,
              });
            }
          } else {
            // 更新localStorage中的任务（兼容Web环境）
            const tasks = get().tasks;
            const updatedTasks = tasks.map((t) =>
              t.id === id ? updatedTask : t
            );
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            set({ tasks: updatedTasks as Task[] });
          }

          // 更新通知
          if (updatedTask.dueDate) {
            // 先取消旧通知
            tauriNotificationService.cancelTaskNotifications(updatedTask.id);
            // 创建新通知
            await tauriNotificationService.createTaskNotifications(updatedTask);
          }

          // 如果使用SQLite，重新获取所有任务以确保数据一致性（强制刷新）
          if (useSQLite) {
            await get().fetchTasks(true);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
          return updatedTask;
        } catch (error) {
          logger.error("更新任务失败", error, { action: 'updateTask', taskId: id.toString() });
          set({ error: "更新任务失败", isLoading: false });
          throw error;
        }
      },

      // 删除任务
      deleteTask: async (id) => {
        logger.info("删除任务被调用", { action: 'deleteTask', taskId: id.toString() });
        set({ isLoading: true, error: null });

        try {
          if (useSQLite) {
            // 从SQLite删除任务
            logger.debug("使用SQLite删除任务", { action: 'deleteTask', taskId: id.toString() });
            await databaseService.deleteTask(id);
          } else {
            // 从localStorage删除任务（兼容Web环境）
            logger.debug("使用localStorage删除任务", { action: 'deleteTask', taskId: id.toString() });
            const tasks = get().tasks;
            const updatedTasks = tasks.filter((t) => t.id !== id);
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            const validTasks = updatedTasks.map((task) => {
              // 确保状态值符合 Task 类型定义
              let validStatus:
                | "pending"
                | "in-progress"
                | "completed"
                | "cancelled" = "pending";
              if (
                ["pending", "in-progress", "completed", "cancelled"].includes(
                  task.status
                )
              ) {
                validStatus = task.status as
                  | "pending"
                  | "in-progress"
                  | "completed"
                  | "cancelled";
              }

              return {
                ...task,
                status: validStatus,
              } as Task;
            });
            set({ tasks: validTasks });
          }

          // 取消任务相关的通知
          tauriNotificationService.cancelTaskNotifications(id);

          // 如果使用SQLite，重新获取所有任务以确保数据一致性（强制刷新）
          if (useSQLite) {
            await get().fetchTasks(true);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          logger.info("任务删除成功", { action: 'deleteTask', taskId: id.toString() });
          set({ isLoading: false });
        } catch (error) {
          logger.error("删除任务失败", error, { action: 'deleteTask', taskId: id.toString() });
          set({ error: "删除任务失败", isLoading: false });
          throw error;
        }
      },

      // 完成任务
      completeTask: async (id) => {
        set({ isLoading: true, error: null });

        try {
          const task = get().getTaskById(id);
          if (!task) {
            throw new Error(`任务 ${id} 不存在`);
          }

          logger.info("完成任务", { action: 'completeTask', taskId: id.toString(), metadata: { title: task.title } });

          // 传递更新数据而不是整个任务对象
          await get().updateTask(id, {
            status: "completed" as const,
            completedAt: new Date().toISOString(),
          });

          // 发送任务完成通知
          const updatedTask = get().getTaskById(id);
          if (updatedTask) {
            await tauriNotificationService.sendTaskCompletedNotification(
              updatedTask
            );
          }

          set({ isLoading: false });
        } catch (error) {
          logger.error("完成任务失败", error, { action: 'completeTask', taskId: id.toString() });
          set({ error: "完成任务失败", isLoading: false });
          throw error;
        }
      },

      // 重新排序任务
      reorderTasks: async (taskIds) => {
        set({ isLoading: true, error: null });

        try {
          const currentTasks = get().tasks;
          const orderedTasks: Task[] = [];

          // 按照新的顺序重新排列任务
          taskIds.forEach((id) => {
            const task = currentTasks.find((t) => t.id === id);
            if (task) {
              orderedTasks.push(task);
            }
          });

          // 添加不在排序列表中的任务
          currentTasks.forEach((task) => {
            if (!taskIds.includes(task.id)) {
              orderedTasks.push(task);
            }
          });

          // 更新存储
          if (useSQLite) {
            // 对于SQLite，我们可以添加一个order字段来保存顺序
            // 目前先简单地更新tasks数组
            set({ tasks: orderedTasks });
          } else {
            // 更新localStorage
            localStorage.setItem("tasks", JSON.stringify(orderedTasks));
            set({ tasks: orderedTasks });
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
        } catch (error) {
          logger.error("重新排序任务失败", error, { action: 'reorderTasks', metadata: { taskIds } });
          set({ error: "重新排序任务失败", isLoading: false });
          throw error;
        }
      },

      // 批量更新任务
      updateMultipleTasks: async (taskIds, updates) => {
        set({ isLoading: true, error: null });

        try {
          const tasks = get().tasks;
          const now = new Date().toISOString();

          // 批量更新任务
          for (const id of taskIds) {
            const task = tasks.find((t) => t.id === id);
            if (task) {
              const updatedTask: Task = {
                ...task,
                ...updates,
                updatedAt: now,
              };

              if (useSQLite) {
                await databaseService.saveTask(updatedTask);
              }
            }
          }

          // 如果不使用SQLite，更新localStorage
          if (!useSQLite) {
            const updatedTasks = tasks.map((task) => {
              if (taskIds.includes(task.id)) {
                const updatedTask = { ...task, ...updates, updatedAt: now };
                // 确保状态值符合 Task 类型定义
                let validStatus:
                  | "pending"
                  | "in-progress"
                  | "completed"
                  | "cancelled" = "pending";
                if (
                  updatedTask.status &&
                  ["pending", "in-progress", "completed", "cancelled"].includes(
                    updatedTask.status
                  )
                ) {
                  validStatus = updatedTask.status as
                    | "pending"
                    | "in-progress"
                    | "completed"
                    | "cancelled";
                }
                return {
                  ...updatedTask,
                  status: validStatus,
                } as Task;
              }
              return task;
            });
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            set({ tasks: updatedTasks });
          } else {
            // 重新获取所有任务以确保数据一致性（强制刷新）
            await get().fetchTasks(true);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
        } catch (error) {
          logger.error("批量更新任务失败", error, { action: 'updateMultipleTasks', metadata: { taskIds } });
          set({ error: "批量更新任务失败", isLoading: false });
          throw error;
        }
      },

      // 批量删除任务
      deleteMultipleTasks: async (taskIds) => {
        set({ isLoading: true, error: null });

        try {
          // 批量删除任务
          for (const id of taskIds) {
            if (useSQLite) {
              await databaseService.deleteTask(id);
              // 在Tauri环境下，为每个SQLite删除操作添加延迟以确保事务完成
              await new Promise(resolve => setTimeout(resolve, 200));
            }

            // 取消任务相关的通知
            tauriNotificationService.cancelTaskNotifications(id);
          }

          // 如果不使用SQLite，更新localStorage
          if (!useSQLite) {
            const tasks = get().tasks;
            const updatedTasks = tasks.filter((t) => !taskIds.includes(t.id));
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            set({ tasks: updatedTasks });
          } else {
            // 在Tauri环境下，批量删除完成后添加额外延迟确保所有SQLite事务完成
            await new Promise(resolve => setTimeout(resolve, 800));
            // 重新获取所有任务以确保数据一致性（强制刷新）
            await get().fetchTasks(true);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
        } catch (error) {
          logger.error("批量删除任务失败", error, { action: 'deleteMultipleTasks', metadata: { taskIds } });
          set({ error: "批量删除任务失败", isLoading: false });
          throw error;
        }
      },

      // 批量完成任务
      completeMultipleTasks: async (taskIds) => {
        set({ isLoading: true, error: null });

        try {
          const tasks = get().tasks;
          const now = new Date().toISOString();

          // 批量完成任务
          for (const id of taskIds) {
            const task = tasks.find((t) => t.id === id);
            if (task && task.status !== "completed") {
              const completedTask: Task = {
                ...task,
                status: "completed",
                completedAt: now,
                updatedAt: now,
              };

              if (useSQLite) {
                await databaseService.saveTask(completedTask);
              }
            }
          }

          // 如果不使用SQLite，更新localStorage
          if (!useSQLite) {
            const updatedTasks = tasks.map((task) =>
              taskIds.includes(task.id)
                ? ({ ...task, status: "completed", completedAt: now, updatedAt: now } as Task)
                : task
            );
            localStorage.setItem("tasks", JSON.stringify(updatedTasks));
            set({ tasks: updatedTasks });
          } else {
            // 在Tauri环境下，批量完成后添加额外延迟确保所有SQLite事务完成
            await new Promise((resolve) => setTimeout(resolve, 800));
            // 重新获取所有任务以确保数据一致性（强制刷新）
            await get().fetchTasks(true);
          }

          // 清除相关缓存，确保数据一致性
          taskCacheManager.clearAll();

          set({ isLoading: false });
        } catch (error) {
          logger.error("批量完成任务失败", error, { action: 'completeMultipleTasks', metadata: { taskIds } });
          set({ error: "批量完成任务失败", isLoading: false });
          throw error;
        }
      },

      // 新增高性能批量API（使用数据库事务）
      addTasksBulk: async (tasksBatch) => {
        set({ isLoading: true, error: null });
        try {
          const now = new Date().toISOString();

          // 规范化输入，填充默认值
          const normalized = tasksBatch.map((t) => ({
            ...t,
            createdAt: t.createdAt ?? now,
            updatedAt: t.updatedAt ?? now,
            status: (t.status as Task['status']) ?? 'pending',
            priority: (t.priority as Task['priority']) ?? 'medium',
          }));

          // 统一通过 DatabaseService 进行批量插入（在非SQLite环境将自动走 localStorage 回退）
          const insertedIds = await databaseService.insertTasksBulk(normalized as any);
          const savedTasks: Task[] = normalized.map((t, idx) => ({ ...t, id: insertedIds[idx] })) as Task[];

          // 为有截止日期的任务创建通知
          for (const task of savedTasks) {
            if (task.dueDate) {
              await tauriNotificationService.createTaskNotifications(task);
            }
          }

          // 更新统计：createdTasks 累加
          const today = new Date().toISOString().split('T')[0];
          await databaseService.updateStatistics(today, { createdTasks: savedTasks.length });

          // 在 Tauri/SQLite 环境下，适当等待事务落盘
          if (useSQLite) {
            await new Promise((resolve) => setTimeout(resolve, 800));
          }

          // 强制刷新一次，确保视图一致
          await get().fetchTasks(true);

          // 清理缓存
          taskCacheManager.clearAll();

          set({ isLoading: false });
          return savedTasks;
        } catch (error) {
          logger.error('批量添加任务失败', error, { action: 'addTasksBulk', metadata: { count: tasksBatch?.length ?? 0 } });
          set({ error: '批量添加任务失败', isLoading: false });
          throw error;
        }
      },

      deleteTasksBulk: async (taskIds) => {
        set({ isLoading: true, error: null });
        try {
          const deletedCount = await databaseService.deleteTasksBulk(taskIds);

          // 取消相关通知
          for (const id of taskIds) {
            tauriNotificationService.cancelTaskNotifications(id);
          }

          if (useSQLite) {
            await new Promise((resolve) => setTimeout(resolve, 800));
          }

          await get().fetchTasks(true);

          // 清理缓存
          taskCacheManager.clearAll();

          set({ isLoading: false });
          return deletedCount;
        } catch (error) {
          logger.error('批量删除任务失败', error, { action: 'deleteTasksBulk', metadata: { count: taskIds?.length ?? 0 } });
          set({ error: '批量删除任务失败', isLoading: false });
          throw error;
        }
      },

      // 根据ID获取任务
      getTaskById: (id) => {
        return get().tasks.find((task) => task.id === id);
      },

      // 根据状态获取任务
      getTasksByStatus: (status) => {
        return get().tasks.filter((task) => task.status === status);
      },

      // 根据优先级获取任务
      getTasksByPriority: (priority) => {
        return get().tasks.filter((task) => task.priority === priority);
      },

      // 获取今天到期的任务
      getTasksDueToday: () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        return get().tasks.filter((task) => {
          if (!task.dueDate) return false;

          const dueDate = new Date(task.dueDate);
          return dueDate >= today && dueDate < tomorrow;
        });
      },

      // 获取已逾期的任务
      getTasksOverdue: () => {
        const now = new Date();

        return get().tasks.filter((task) => {
          if (!task.dueDate || task.status === "completed") return false;

          const dueDate = new Date(task.dueDate);
          return dueDate < now;
        });
      },

      // 智能缓存和性能方法

      // 获取缓存的过滤结果
      getCachedFilteredTasks: (filterKey) => {
        return taskCacheManager.getCachedTaskList(`filter:${filterKey}`);
      },

      // 设置缓存的过滤结果
      setCachedFilteredTasks: (filterKey, tasks) => {
        const state = get();
        
        // 检查缓存大小限制
        if (state.filteredTasksCache.size >= CACHE_CONFIG.MAX_CACHE_SIZE) {
          // 删除最旧的缓存项
          const firstKey = state.filteredTasksCache.keys().next().value;
          if (firstKey) {
            state.filteredTasksCache.delete(firstKey);
          }
        }
        
        state.filteredTasksCache.set(filterKey, tasks);
        taskCacheManager.cacheTaskList(`filter:${filterKey}`, tasks);
      },

      // 获取缓存的搜索结果
      getCachedSearchResults: (searchQuery) => {
        return taskCacheManager.getCachedSearchResults(searchQuery);
      },

      // 设置缓存的搜索结果
      setCachedSearchResults: (searchQuery, tasks) => {
        const state = get();
        
        // 检查搜索缓存大小限制
        if (state.searchCache.size >= CACHE_CONFIG.SEARCH_CACHE_SIZE) {
          // 删除最旧的搜索缓存项
          const firstKey = state.searchCache.keys().next().value;
          if (firstKey) {
            state.searchCache.delete(firstKey);
          }
        }
        
        state.searchCache.set(searchQuery, tasks);
        taskCacheManager.cacheSearchResults(searchQuery, tasks);
      },

      // 清空所有缓存
      clearCache: () => {
        const state = get();
        
        try {
          // 清理外部缓存管理器
          taskCacheManager.clearAll();
          
          // 清理内部缓存Map
          if (state.filteredTasksCache instanceof Map) {
            state.filteredTasksCache.clear();
          }
          if (state.searchCache instanceof Map) {
            state.searchCache.clear();
          }
          if (state.pendingOperations instanceof Map) {
            // 取消所有待处理的操作
            for (const [key, promise] of state.pendingOperations) {
              if (promise && typeof promise.catch === 'function') {
                promise.catch(() => {}); // 静默处理错误
              }
            }
            state.pendingOperations.clear();
          }

          set({
            lastFetchTime: 0,
            pendingOperations: new Map(),
            filteredTasksCache: new Map(),
            searchCache: new Map(),
          });
          
          logger.info('缓存已清理');
        } catch (error) {
          logger.error('清理缓存时出错', error);
        }
      },
      
      // 销毁方法，用于清理资源
      destroy: () => {
        const state = get();
        
        // 停止定期清理
        state._stopCacheCleanup();
        
        // 清理所有缓存
        state.clearCache();
        
        logger.info('TaskStore 已销毁');
      },

      // 判断是否需要刷新缓存
      shouldRefreshCache: () => {
        const state = get();
        const now = Date.now();
        return now - state.lastFetchTime > state.cacheExpiryTime;
      },

      // 确保已初始化(懒加载)
      ensureInitialized: async () => {
        const state = get();

        // 安全检查：确保Map对象存在
        if (!(state.pendingOperations instanceof Map)) {
          set({ pendingOperations: new Map() });
        }

        if (state.isInitialized && !state.shouldRefreshCache()) {
          return; // 已初始化且缓存未过期
        }

        // 防止重复初始化
        const initKey = "initialize";
        if (state.pendingOperations.has(initKey)) {
          return await state.pendingOperations.get(initKey);
        }

        const initPromise = (async () => {
          try {
            await get().fetchTasks();
            set({
              isInitialized: true,
              lastFetchTime: Date.now(),
            });
          } finally {
            get().pendingOperations.delete(initKey);
          }
        })();

        state.pendingOperations.set(initKey, initPromise);
        return await initPromise;
      },

      // 获取缓存统计信息
      getCacheStats: () => {
        const state = get();
        const externalStats = taskCacheManager.getStats();
        return {
          ...externalStats,
          internalCaches: {
            filteredTasksCache: state.filteredTasksCache.size,
            searchCache: state.searchCache.size,
            pendingOperations: state.pendingOperations.size,
          }
        };
      },
      
      // 启动定期缓存清理
      _startCacheCleanup: () => {
        const state = get();
        if (state._cleanupTimer) {
          clearInterval(state._cleanupTimer);
        }
        
        const timer = setInterval(() => {
          const currentState = get();
          const now = Date.now();
          
          // 清理过期的缓存项
          if (now - currentState.lastFetchTime > currentState.cacheExpiryTime) {
            logger.info('执行定期缓存清理');
            currentState.clearCache();
          }
        }, CACHE_CONFIG.CLEANUP_INTERVAL);
        
        set({ _cleanupTimer: timer });
      },
      
      // 停止定期缓存清理
      _stopCacheCleanup: () => {
        const state = get();
        if (state._cleanupTimer) {
          clearInterval(state._cleanupTimer);
          set({ _cleanupTimer: null });
        }
      },
    }),
    {
      name: "task-storage",
      // 只在不使用SQLite时持久化到localStorage
      skipHydration: useSQLite,
      // 排除包含Map对象的属性，避免序列化问题
      partialize: (state) => ({
        tasks: state.tasks,
        isLoading: state.isLoading,
        error: state.error,
        lastFetchTime: state.lastFetchTime,
        cacheExpiryTime: state.cacheExpiryTime,
        isInitialized: state.isInitialized,
        // 排除Map对象，在hydration时重新创建
        // pendingOperations: 不持久化
        // filteredTasksCache: 不持久化
        // searchCache: 不持久化
      }),
      // 在恢复状态时重新初始化Map对象
      onRehydrateStorage: () => (state) => {
        if (state) {
          // 确保Map对象正确初始化
          state.pendingOperations = new Map();
          state.filteredTasksCache = new Map();
          state.searchCache = new Map();
        }
      },
    }
  )
);

// 在应用启动时初始化任务
export const initTaskStore = async () => {
  const { fetchTasks } = useTaskStore.getState();
  await fetchTasks();
};
