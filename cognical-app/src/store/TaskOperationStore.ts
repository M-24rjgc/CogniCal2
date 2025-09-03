import { create } from "zustand";
import { Task } from '../types/Task';
import { taskOperationService } from "../services/TaskOperationService";
import { tauriNotificationService } from "../lib/notifications/TauriNotificationService";
import { createComponentLogger } from "../lib/logging";
import { useTaskStateStore } from './TaskStateStore';

const logger = createComponentLogger('TaskOperationStore');

// 任务操作接口
interface TaskOperationState {
  // 基础操作
  fetchTasks: (force?: boolean) => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Task>;
  updateTask: (id: number, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: number) => Promise<void>;
  completeTask: (id: number) => Promise<void>;
  reorderTasks: (taskIds: number[]) => Promise<void>;

  // 批量操作
  updateMultipleTasks: (updates: Array<{ id: number; updates: Partial<Task> }>) => Promise<void>;
  deleteMultipleTasks: (ids: number[]) => Promise<void>;
  completeMultipleTasks: (ids: number[]) => Promise<void>;
  addTasksBulk: (tasks: Array<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<Task[]>;
  deleteTasksBulk: (ids: number[]) => Promise<void>;

  // 初始化和销毁
  ensureInitialized: () => Promise<void>;
  destroy: () => void;
}

// 创建任务操作存储
export const useTaskOperationStore = create<TaskOperationState>()((set, get) => ({
  // 获取所有任务
  fetchTasks: async (force?: boolean) => {
    force = force || false;
    const stateStore = useTaskStateStore.getState();
    
    // 如果已经初始化且不强制刷新，则跳过
    if (stateStore.isInitialized && !force) {
      return;
    }

    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      const result = await taskOperationService.fetchAllTasks();
      if (result.success && result.data) {
        stateStore.setTasks(result.data);
        stateStore.setInitialized(true);
        logger.info(`成功获取 ${result.data.length} 个任务`);
      } else {
        throw new Error(result.error || "获取任务失败");
      }
    } catch (error) {
      logger.error("获取任务失败", error);
      stateStore.setError("获取任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 添加任务
  addTask: async (taskData) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      // 添加缺失的时间戳字段
      const taskWithTimestamps = {
        ...taskData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const result = await taskOperationService.addTask(taskWithTimestamps);
      
      if (result.success && result.data) {
        stateStore.addTaskToState(result.data);
        logger.info(`成功添加任务: ${result.data.title}`);
        return result.data;
      } else {
        throw new Error(result.error || "添加任务失败");
      }
    } catch (error) {
      logger.error("添加任务失败", error);
      stateStore.setError("添加任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 更新任务
  updateTask: async (id, updates) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      const result = await taskOperationService.updateTask(id, updates);
      
      if (result.success && result.data) {
          stateStore.updateTaskInState(id.toString(), result.data);
          logger.info(`成功更新任务: ${id}`);
        } else {
          throw new Error(result.error || "更新任务失败");
        }
    } catch (error) {
      logger.error("更新任务失败", error);
      stateStore.setError("更新任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 删除任务
  deleteTask: async (id) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      await taskOperationService.deleteTask(id);
      stateStore.removeTaskFromState(id.toString());
      logger.info(`成功删除任务: ${id}`);
    } catch (error) {
      logger.error("删除任务失败", error);
      stateStore.setError("删除任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 完成任务
  completeTask: async (id) => {
    const stateStore = useTaskStateStore.getState();
    const task = stateStore.getTaskById(id.toString());
    
    if (!task) {
      throw new Error(`任务 ${id} 不存在`);
    }

    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      // 更新任务状态
      const updatedTask = await get().updateTask(id, {
        status: "completed" as const,
        completedAt: new Date().toISOString(),
      });

      // 发送完成通知
      await tauriNotificationService.sendTaskCompletedNotification(updatedTask);
      
      logger.info(`任务已完成: ${task.title}`);
    } catch (error) {
      logger.error("完成任务失败", error);
      stateStore.setError("完成任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 重新排序任务
  reorderTasks: async (taskIds) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      const result = await taskOperationService.reorderTasks(taskIds);
      if (result.success) {
        // 重新获取任务列表以确保顺序正确
        await get().fetchTasks(true);
        logger.info(`成功重新排序 ${taskIds.length} 个任务`);
      }
    } catch (error) {
      logger.error("重新排序任务失败", error);
      stateStore.setError("重新排序任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 批量更新任务
  updateMultipleTasks: async (updates: Array<{ id: number; updates: Partial<Task> }>) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      // 为每个任务单独更新
      for (const update of updates) {
        await taskOperationService.updateMultipleTasks([update.id], update.updates);
        stateStore.updateTaskInState(update.id.toString(), update.updates);
      }
      
      logger.info(`成功批量更新 ${updates.length} 个任务`);
    } catch (error) {
      logger.error("批量更新任务失败", error);
      stateStore.setError("批量更新任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 批量删除任务
  deleteMultipleTasks: async (taskIds) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      await taskOperationService.deleteMultipleTasks(taskIds);
      
      // 从本地状态中移除
      taskIds.forEach(id => {
        stateStore.removeTaskFromState(id.toString());
      });
      
      logger.info(`成功批量删除 ${taskIds.length} 个任务`);
    } catch (error) {
      logger.error("批量删除任务失败", error);
      stateStore.setError("批量删除任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 批量完成任务
  completeMultipleTasks: async (taskIds) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      const updates = {
        status: "completed" as const,
        completedAt: new Date().toISOString(),
      };
      
      await taskOperationService.updateMultipleTasks(taskIds, updates);
      
      // 更新本地状态
      taskIds.forEach(id => {
        stateStore.updateTaskInState(id.toString(), updates);
      });
      
      logger.info(`成功批量完成 ${taskIds.length} 个任务`);
    } catch (error) {
      logger.error("批量完成任务失败", error);
      stateStore.setError("批量完成任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 批量添加任务
  addTasksBulk: async (tasksBatch) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      // 转换为正确的类型格式，添加缺失的时间戳
      const now = new Date().toISOString();
      const tasksForBulk = tasksBatch.map(task => ({
        ...task,
        createdAt: now,
        updatedAt: now
      }));
      const results = await taskOperationService.addTasksBulk(tasksForBulk);
      
      if (results.success && results.data) {
        // 添加到本地状态
        results.data.forEach(task => {
          stateStore.addTaskToState(task);
        });
        
        logger.info(`成功批量添加 ${results.data.length} 个任务`);
        return results.data;
      } else {
        throw new Error(results.error || "批量添加任务失败");
      }
    } catch (error) {
      logger.error("批量添加任务失败", error);
      stateStore.setError("批量添加任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 批量删除任务（返回删除数量）
  deleteTasksBulk: async (taskIds) => {
    const stateStore = useTaskStateStore.getState();
    stateStore.setLoading(true);
    stateStore.setError(null);

    try {
      const result = await taskOperationService.deleteMultipleTasks(taskIds);
      
      if (result.success && typeof result.data === 'number') {
        // 从本地状态中移除
        taskIds.forEach(id => {
          stateStore.removeTaskFromState(id.toString());
        });
        
        logger.info(`成功批量删除 ${result.data} 个任务`);
        return result.data;
      } else {
        throw new Error(result.error || "批量删除任务失败");
      }
    } catch (error) {
      logger.error("批量删除任务失败", error);
      stateStore.setError("批量删除任务失败");
      throw error;
    } finally {
      stateStore.setLoading(false);
    }
  },

  // 确保已初始化
  ensureInitialized: async () => {
    const stateStore = useTaskStateStore.getState();
    if (!stateStore.isInitialized) {
      await get().fetchTasks();
    }
  },

  // 销毁方法
  destroy: () => {
    logger.info('TaskOperationStore 已销毁');
  },
}));