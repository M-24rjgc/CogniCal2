/**
 * 任务操作服务
 * 负责处理所有任务的CRUD操作，从useTaskStore中分离业务逻辑
 */

import { Task } from '../types/Task';
import { databaseService } from '../lib/db/DatabaseService';
import { environmentService } from '../lib/environment/EnvironmentService';
import { tauriNotificationService } from '../lib/notifications/TauriNotificationService';
import { createComponentLogger } from '../lib/logging';

const logger = createComponentLogger('TaskOperationService');

export interface TaskOperationResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

export class TaskOperationService {
  private static instance: TaskOperationService;
  private useSQLite: boolean;

  private constructor() {
    this.useSQLite = environmentService.canUseSQLite();
  }

  public static getInstance(): TaskOperationService {
    if (!TaskOperationService.instance) {
      TaskOperationService.instance = new TaskOperationService();
    }
    return TaskOperationService.instance;
  }

  /**
   * 获取所有任务
   */
  async fetchAllTasks(): Promise<TaskOperationResult<Task[]>> {
    try {
      let tasks: Task[];

      if (this.useSQLite) {
        // 添加延迟以确保Tauri环境下SQLite事务完成
        await new Promise(resolve => setTimeout(resolve, 500));
        tasks = await databaseService.getAllTasks();
      } else {
        // 从localStorage获取任务（兼容Web环境）
        const tasksJson = localStorage.getItem("tasks");
        tasks = tasksJson ? JSON.parse(tasksJson) : [];
      }

      logger.info(`成功获取 ${tasks.length} 个任务`, { action: 'fetchAllTasks' });
      return { success: true, data: tasks };
    } catch (error) {
      logger.error("获取任务失败", error, { action: 'fetchAllTasks' });
      return { success: false, error: "获取任务失败" };
    }
  }

  /**
   * 添加单个任务
   */
  async addTask(taskData: Omit<Task, "id">): Promise<TaskOperationResult<Task>> {
    try {
      const now = new Date().toISOString();
      const newTask: Omit<Task, "id"> = {
        ...taskData,
        createdAt: taskData.createdAt || now,
        updatedAt: taskData.updatedAt || now,
        status: taskData.status || 'pending',
        priority: taskData.priority || 'medium',
      };

      let savedTask: Task;

      if (this.useSQLite) {
        savedTask = await databaseService.saveTask(newTask as Task) as unknown as Task;
        
        // 为有截止日期的任务创建通知
        if (savedTask.dueDate) {
          await tauriNotificationService.createTaskNotifications(savedTask);
        }

        // 更新统计：createdTasks 累加
        const today = new Date().toISOString().split('T')[0];
        await databaseService.updateStatistics(today, { createdTasks: 1 });
      } else {
        // localStorage环境
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        const newId = Math.max(0, ...tasks.map(t => t.id)) + 1;
        savedTask = { ...newTask, id: newId } as Task;
        tasks.push(savedTask);
        localStorage.setItem("tasks", JSON.stringify(tasks));
      }

      logger.info("任务创建成功", { 
        action: 'addTask', 
        taskId: savedTask.id.toString(),
        metadata: { title: savedTask.title, status: savedTask.status }
      });
      
      return { success: true, data: savedTask };
    } catch (error) {
      logger.error("创建任务失败", error, { action: 'addTask' });
      return { success: false, error: "创建任务失败" };
    }
  }

  /**
   * 更新任务
   */
  async updateTask(id: number, updates: Partial<Task>): Promise<TaskOperationResult<Task>> {
    try {
      const now = new Date().toISOString();
      
      if (this.useSQLite) {
        // 先获取现有任务
        const existingTask = await databaseService.getTaskById(id);
        if (!existingTask) {
          return { success: false, error: "任务不存在" };
        }

        const updatedTask: Task = {
          ...existingTask,
          ...updates,
          id,
          updatedAt: now,
        };

        // 处理任务完成状态
        if (updatedTask.status === "completed" && !updatedTask.completedAt) {
          updatedTask.completedAt = now;
        } else if (updatedTask.status !== "completed" && updatedTask.completedAt) {
          updatedTask.completedAt = undefined;
        }

        await databaseService.saveTask(updatedTask);
        
        // 如果任务状态变为已完成，更新统计数据
        if (updatedTask.status === "completed" && updatedTask.completedAt) {
          const today = new Date().toISOString().split('T')[0];
          await databaseService.updateStatistics(today, { completedTasks: 1 });
        }

        logger.info("任务更新成功", {
          action: 'updateTask',
          taskId: id.toString(),
          metadata: { status: updatedTask.status, completedAt: updatedTask.completedAt }
        });

        return { success: true, data: updatedTask };
      } else {
        // localStorage环境
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        const taskIndex = tasks.findIndex(t => t.id === id);
        
        if (taskIndex === -1) {
          return { success: false, error: "任务不存在" };
        }

        const updatedTask = {
          ...tasks[taskIndex],
          ...updates,
          id,
          updatedAt: now,
        };

        // 处理任务完成状态
        if (updatedTask.status === "completed" && !updatedTask.completedAt) {
          updatedTask.completedAt = now;
        } else if (updatedTask.status !== "completed" && updatedTask.completedAt) {
          updatedTask.completedAt = undefined;
        }

        tasks[taskIndex] = updatedTask;
        localStorage.setItem("tasks", JSON.stringify(tasks));
        
        return { success: true, data: updatedTask };
      }
    } catch (error) {
      logger.error("更新任务失败", error, { action: 'updateTask', taskId: id.toString() });
      return { success: false, error: "更新任务失败" };
    }
  }

  /**
   * 删除任务
   */
  async deleteTask(id: number): Promise<TaskOperationResult> {
    try {
      if (this.useSQLite) {
        await databaseService.deleteTask(id);
      } else {
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        const filteredTasks = tasks.filter(t => t.id !== id);
        localStorage.setItem("tasks", JSON.stringify(filteredTasks));
      }

      logger.info("任务删除成功", { action: 'deleteTask', taskId: id.toString() });
      return { success: true };
    } catch (error) {
      logger.error("删除任务失败", error, { action: 'deleteTask', taskId: id.toString() });
      return { success: false, error: "删除任务失败" };
    }
  }

  /**
   * 批量添加任务
   */
  async addTasksBulk(tasks: Omit<Task, 'id'>[]): Promise<TaskOperationResult<Task[]>> {
    try {
      const now = new Date().toISOString();
      const normalized = tasks.map(t => ({
        ...t,
        createdAt: t.createdAt ?? now,
        updatedAt: t.updatedAt ?? now,
        status: (t.status as Task['status']) ?? 'pending',
        priority: (t.priority as Task['priority']) ?? 'medium',
      }));

      if (this.useSQLite) {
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

        return { success: true, data: savedTasks };
      } else {
        // localStorage环境
        const tasksJson = localStorage.getItem("tasks");
        const existingTasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        let nextId = Math.max(0, ...existingTasks.map(t => t.id)) + 1;
        
        const savedTasks = normalized.map(t => ({ ...t, id: nextId++ })) as Task[];
        const allTasks = [...existingTasks, ...savedTasks];
        localStorage.setItem("tasks", JSON.stringify(allTasks));
        
        return { success: true, data: savedTasks };
      }
    } catch (error) {
      logger.error("批量创建任务失败", error, { action: 'addTasksBulk' });
      return { success: false, error: "批量创建任务失败" };
    }
  }

  /**
   * 批量更新任务
   */
  async updateMultipleTasks(taskIds: number[], updates: Partial<Task>): Promise<TaskOperationResult> {
    try {
      const now = new Date().toISOString();
      
      if (this.useSQLite) {
        // 使用事务批量更新
        for (const taskId of taskIds) {
          const existingTask = await databaseService.getTaskById(taskId);
          if (existingTask) {
            const updatedTask = { ...existingTask, ...updates, updatedAt: now };
            await databaseService.saveTask(updatedTask);
          }
        }
      } else {
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        
        const updatedTasks = tasks.map(task => {
          if (taskIds.includes(task.id)) {
            return { ...task, ...updates, updatedAt: now };
          }
          return task;
        });
        
        localStorage.setItem("tasks", JSON.stringify(updatedTasks));
      }

      logger.info(`批量更新 ${taskIds.length} 个任务成功`, { action: 'updateMultipleTasks' });
      return { success: true };
    } catch (error) {
      logger.error("批量更新任务失败", error, { action: 'updateMultipleTasks' });
      return { success: false, error: "批量更新任务失败" };
    }
  }

  /**
   * 批量删除任务
   */
  async deleteMultipleTasks(taskIds: number[]): Promise<TaskOperationResult> {
    try {
      if (this.useSQLite) {
        for (const taskId of taskIds) {
          await databaseService.deleteTask(taskId);
        }
      } else {
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        const filteredTasks = tasks.filter(t => !taskIds.includes(t.id));
        localStorage.setItem("tasks", JSON.stringify(filteredTasks));
      }

      logger.info(`批量删除 ${taskIds.length} 个任务成功`, { action: 'deleteMultipleTasks' });
      return { success: true };
    } catch (error) {
      logger.error("批量删除任务失败", error, { action: 'deleteMultipleTasks' });
      return { success: false, error: "批量删除任务失败" };
    }
  }

  /**
   * 完成任务（快捷方法）
   */
  async completeTask(id: number): Promise<TaskOperationResult<Task>> {
    return this.updateTask(id, { 
      status: 'completed', 
      completedAt: new Date().toISOString() 
    });
  }

  /**
   * 批量完成任务
   */
  async completeMultipleTasks(taskIds: number[]): Promise<TaskOperationResult> {
    return this.updateMultipleTasks(taskIds, { 
      status: 'completed', 
      completedAt: new Date().toISOString() 
    });
  }

  /**
   * 重新排序任务
   */
  async reorderTasks(taskIds: number[]): Promise<TaskOperationResult> {
    try {
      // 为每个任务设置新的排序值
      const updates = taskIds.map((taskId, index) => ({
        taskId,
        order: index + 1
      }));

      if (this.useSQLite) {
        for (const { taskId, order } of updates) {
          const existingTask = await databaseService.getTaskById(taskId);
          if (existingTask) {
            // 更新任务的updatedAt时间戳来反映重新排序
            await databaseService.saveTask({ ...existingTask, updatedAt: new Date().toISOString() });
          }
        }
      } else {
        const tasksJson = localStorage.getItem("tasks");
        const tasks: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
        
        const updatedTasks = tasks.map(task => {
          const update = updates.find(u => u.taskId === task.id);
          return update ? { ...task, order: update.order } : task;
        });
        
        localStorage.setItem("tasks", JSON.stringify(updatedTasks));
      }

      logger.info(`重新排序 ${taskIds.length} 个任务成功`, { action: 'reorderTasks' });
      return { success: true };
    } catch (error) {
      logger.error("重新排序任务失败", error, { action: 'reorderTasks' });
      return { success: false, error: "重新排序任务失败" };
    }
  }
}

// 导出单例实例
export const taskOperationService = TaskOperationService.getInstance();