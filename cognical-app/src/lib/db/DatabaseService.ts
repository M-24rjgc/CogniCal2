import Database from "@tauri-apps/plugin-sql";
import { Task } from "../../types/Task";
import { environmentService } from "../environment/EnvironmentService";
import { createComponentLogger } from "../logging";

/**
 * 数据库服务类 - 负责处理所有与SQLite数据库的交互
 */
export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database | null = null;
  private initialized = false;
  private queryCache: Map<string, { data: any; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 60000; // 缓存有效期1分钟
  private logger = createComponentLogger('DatabaseService');

  private constructor() {}

  /**
   * 清除过期缓存
   */
  private clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.queryCache.entries()) {
      if (now - value.timestamp > this.CACHE_TTL) {
        this.queryCache.delete(key);
      }
    }
  }

  /**
   * 获取缓存数据
   */
  private getCachedData(key: string): any | null {
    this.clearExpiredCache();
    const cached = this.queryCache.get(key);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.data;
    }
    return null;
  }

  /**
   * 设置缓存数据
   */
  private setCachedData(key: string, data: any): void {
    this.queryCache.set(key, { data, timestamp: Date.now() });
  }

  /**
   * 清除相关缓存
   */
  private clearRelatedCache(pattern: string): void {
    for (const key of this.queryCache.keys()) {
      if (key.includes(pattern)) {
        this.queryCache.delete(key);
      }
    }
  }

  /**
   * 获取单例实例
   */
  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  /**
   * 初始化数据库连接和表结构
   */
  public async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      this.logger.info("正在初始化数据库", { action: 'initialize' });

      // 检查是否在Tauri环境中
      if (!environmentService.canUseSQLite()) {
        this.logger.info("当前运行在浏览器环境中，跳过SQLite初始化", { action: 'initialize' });
        this.initialized = true;
        return;
      }

      // 连接到SQLite数据库
      this.db = await Database.load("sqlite:cognical.db");

      // 检查并更新任务表结构
      await this.ensureTasksTableStructure();

      // 创建设置表
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `);

      // 创建通知表
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          taskId INTEGER,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          scheduledTime TEXT NOT NULL,
          priority TEXT NOT NULL,
          type TEXT NOT NULL,
          isScheduled INTEGER NOT NULL,
          FOREIGN KEY (taskId) REFERENCES tasks (id) ON DELETE CASCADE
        )
      `);

      // 创建统计数据表
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS statistics (
          date TEXT PRIMARY KEY,
          completedTasks INTEGER NOT NULL DEFAULT 0,
          createdTasks INTEGER NOT NULL DEFAULT 0,
          totalTime INTEGER NOT NULL DEFAULT 0
        )
      `);

      this.initialized = true;
      this.logger.info("数据库初始化成功", { action: 'initialize' });
    } catch (error) {
      this.logger.error("数据库初始化失败", error, { action: 'initialize' });
      throw error;
    }
  }

  /**
   * 确保任务表结构正确
   */
  private async ensureTasksTableStructure(): Promise<void> {
    try {
      // 检查表是否存在
      const tableInfo = await this.db!.select<Array<{ name: string }>>(`
        SELECT name FROM sqlite_master WHERE type='table' AND name='tasks'
      `);

      if (tableInfo.length === 0) {
        // 表不存在，创建新表
        await this.db!.execute(`
          CREATE TABLE tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT,
            status TEXT NOT NULL,
            priority TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL,
            dueDate TEXT,
            completedAt TEXT,
            tags TEXT,
            category TEXT,
            estimatedTime INTEGER,
            actualTime INTEGER
          )
        `);
        this.logger.info("任务表创建成功", { action: 'ensureTasksTableStructure' });
      } else {
        // 表存在，检查列结构
        const columns = await this.db!.select<Array<{ name: string; type: string }>>(`PRAGMA table_info(tasks)`);
        const columnNames = columns.map((col) => col.name);

        // 检查是否缺少必要的列
        const requiredColumns = ['createdAt', 'updatedAt'];
        const missingColumns = requiredColumns.filter(col => !columnNames.includes(col));

        if (missingColumns.length > 0) {
          this.logger.info(`检测到缺少列: ${missingColumns.join(', ')}, 重建表结构...`, { action: 'ensureTasksTableStructure', metadata: { missingColumns } });
          
          // 备份现有数据
          const existingTasks = await this.db!.select<Array<any>>(`SELECT * FROM tasks`);
          
          // 删除旧表
          await this.db!.execute(`DROP TABLE tasks`);
          
          // 创建新表
          await this.db!.execute(`
            CREATE TABLE tasks (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              title TEXT NOT NULL,
              description TEXT,
              status TEXT NOT NULL,
              priority TEXT NOT NULL,
              createdAt TEXT NOT NULL,
              updatedAt TEXT NOT NULL,
              dueDate TEXT,
              completedAt TEXT,
              tags TEXT,
              category TEXT,
              estimatedTime INTEGER,
              actualTime INTEGER
            )
          `);

          // 恢复数据，为缺少的字段设置默认值
          const now = new Date().toISOString();
          for (const task of existingTasks) {
            await this.db!.execute(`
              INSERT INTO tasks (
                id, title, description, status, priority, createdAt, updatedAt,
                dueDate, completedAt, tags, category, estimatedTime, actualTime
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              task.id,
              task.title,
              task.description,
              task.status,
              task.priority,
              task.createdAt || now,
              task.updatedAt || now,
              task.dueDate,
              task.completedAt,
              task.tags,
              task.category,
              task.estimatedTime,
              task.actualTime
            ]);
          }
          
          this.logger.info(`表结构更新完成，恢复了 ${existingTasks.length} 条记录`, { action: 'ensureTasksTableStructure', metadata: { recordCount: existingTasks.length } });
        } else {
          this.logger.info("任务表结构正确", { action: 'ensureTasksTableStructure' });
        }
      }
    } catch (error) {
      this.logger.error("检查任务表结构失败", error, { action: 'ensureTasksTableStructure' });
      throw error;
    }
  }

  /**
   * 从localStorage迁移数据到SQLite
   */
  public async migrateFromLocalStorage(): Promise<void> {
    try {
      this.logger.info("开始从localStorage迁移数据", { action: 'migrateFromLocalStorage' });

      // 迁移任务数据
      const tasksJson = localStorage.getItem("tasks");
      if (tasksJson) {
        const tasks = JSON.parse(tasksJson) as Task[];
        this.logger.info(`发现 ${tasks.length} 个任务需要迁移`, { action: 'migrateFromLocalStorage', metadata: { taskCount: tasks.length } });
        
        let migratedCount = 0;
        for (const task of tasks) {
          try {
            // 确保任务有必要的字段
            const taskToMigrate: Task = {
              ...task,
              createdAt: task.createdAt || new Date().toISOString(),
              updatedAt: task.updatedAt || new Date().toISOString(),
              status: task.status || "pending",
              priority: task.priority || "medium"
            };
            
            await this.saveTask(taskToMigrate);
            migratedCount++;
            this.logger.info(`成功迁移任务: ${task.title}`, { action: 'migrateFromLocalStorage', metadata: { taskTitle: task.title } });
          } catch (error) {
            this.logger.error(`迁移任务失败: ${task.title}`, error, { action: 'migrateFromLocalStorage', metadata: { taskTitle: task.title } });
          }
        }
        this.logger.info(`成功迁移 ${migratedCount}/${tasks.length} 个任务`, { action: 'migrateFromLocalStorage', metadata: { migratedCount, totalCount: tasks.length } });
      } else {
        this.logger.info("未发现localStorage中的任务数据", { action: 'migrateFromLocalStorage' });
      }

      // 迁移设置数据
      const settingsKeys = [
        "notificationConfig",
        "theme",
        "language",
        "fontSize",
        "analyticsEnabled",
      ];

      for (const key of settingsKeys) {
        const value = localStorage.getItem(key);
        if (value) {
          try {
            await this.saveSetting(key, value);
            this.logger.info(`成功迁移设置: ${key}`, { action: 'migrateFromLocalStorage', metadata: { settingKey: key } });
          } catch (error) {
            this.logger.error(`迁移设置失败: ${key}`, error, { action: 'migrateFromLocalStorage', metadata: { settingKey: key } });
          }
        }
      }

      this.logger.info("数据迁移完成", { action: 'migrateFromLocalStorage' });
    } catch (error) {
      this.logger.error("数据迁移失败", error, { action: 'migrateFromLocalStorage' });
      throw error;
    }
  }

  /**
  /**
   * 保存任务到数据库
   */
  public async saveTask(task: Task): Promise<number> {
    if (!environmentService.canUseSQLite()) {
      throw new Error("SQLite不可用，当前运行在浏览器环境中");
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      const now = new Date().toISOString();
      let result: number;

      if (task.id) {
        // 先判断该 ID 是否已存在
        const existsRows = await this.db!.select<Array<{ count: number }>>(
          "SELECT COUNT(*) as count FROM tasks WHERE id = ?",
          [task.id]
        );
        const exists = (existsRows[0]?.count || 0) > 0;

        if (exists) {
          // 已存在则更新
          const updateResult = await this.db!.execute(
            `
            UPDATE tasks SET
              title = ?,
              description = ?,
              status = ?,
              priority = ?,
              updatedAt = ?,
              dueDate = ?,
              completedAt = ?,
              tags = ?,
              category = ?,
              estimatedTime = ?,
              actualTime = ?
            WHERE id = ?
          `,
            [
              task.title,
              task.description || null,
              task.status || "pending",
              task.priority || "medium",
              now,
              task.dueDate || null,
              task.completedAt || null,
              task.tags ? JSON.stringify(task.tags) : null,
              task.category || null,
              task.estimatedTime || null,
              task.actualTime || null,
              task.id,
            ]
          );
          this.logger.info("更新任务结果", { action: 'saveTask', taskId: task.id.toString(), metadata: { updateResult } });
          result = task.id;
        } else {
          // 不存在则按传入的 ID 插入（支持外部生成的ID，如 Date.now()）
          const insertResult = await this.db!.execute(
            `
            INSERT INTO tasks (
              id, title, description, status, priority, createdAt, updatedAt,
              dueDate, completedAt, tags, category, estimatedTime, actualTime
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            [
              task.id,
              task.title,
              task.description || null,
              task.status || "pending",
              task.priority || "medium",
              task.createdAt || now,
              task.updatedAt || now,
              task.dueDate || null,
              task.completedAt || null,
              task.tags ? JSON.stringify(task.tags) : null,
              task.category || null,
              task.estimatedTime || null,
              task.actualTime || null,
            ]
          );
          this.logger.info("显式ID插入任务结果", { action: 'saveTask', taskId: task.id.toString(), metadata: { insertResult } });
          result = task.id;
        }
      } else {
        // 未提供 ID，走自增插入
        const insertResult = await this.db!.execute(
          `
          INSERT INTO tasks (
            title, description, status, priority, createdAt, updatedAt,
            dueDate, completedAt, tags, category, estimatedTime, actualTime
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          [
            task.title,
            task.description || null,
            task.status || "pending",
            task.priority || "medium",
            now,
            now,
            task.dueDate || null,
            task.completedAt || null,
            task.tags ? JSON.stringify(task.tags) : null,
            task.category || null,
            task.estimatedTime || null,
            task.actualTime || null,
          ]
        );
        this.logger.info("自增ID插入任务结果", { action: 'saveTask', metadata: { insertResult } });
        result = insertResult.lastInsertId as number;
      }

      // 清除相关缓存
      this.clearRelatedCache("tasks");

      return result;
    } catch (error) {
      this.logger.error("保存任务失败", error, { action: 'saveTask', taskId: task.id?.toString() });
      throw error;
    }
  }

  /**
  /**
   * 获取所有任务（带缓存）
   */
  public async getAllTasks(): Promise<Task[]> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取任务
      const tasksJson = localStorage.getItem("tasks");
      return tasksJson ? JSON.parse(tasksJson) : [];
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      // 先查询表中的总记录数
      const countResult = await this.db!.select<Array<{ count: number }>>(
        "SELECT COUNT(*) as count FROM tasks"
      );
      this.logger.info("数据库中任务总数", { action: 'getAllTasks', metadata: { count: countResult[0]?.count || 0 } });

      const result = await this.db!.select<Task[]>(`
        SELECT * FROM tasks ORDER BY 
          CASE 
            WHEN status = 'pending' AND dueDate IS NOT NULL THEN 0
            WHEN status = 'pending' THEN 1
            WHEN status = 'in-progress' THEN 2
            WHEN status = 'completed' THEN 3
            ELSE 4
          END,
          CASE WHEN dueDate IS NOT NULL THEN dueDate ELSE '9999-12-31' END
      `);

      this.logger.debug("查询到的原始任务数据", { action: 'getAllTasks', metadata: { resultCount: result.length } });

      // 处理JSON字段
      const tasks = result.map((task: any) => ({
        ...task,
        tags: task.tags
          ? typeof task.tags === "string"
            ? JSON.parse(task.tags)
            : task.tags
          : [],
      }));

      this.logger.debug("处理后的任务数据", { action: 'getAllTasks', metadata: { taskCount: tasks.length } });

      return tasks;
    } catch (error) {
      this.logger.error("获取任务失败", error, { action: 'getAllTasks' });
      return [];
    }
  }

  /**
  /**
   * 根据ID获取任务
   */
  public async getTaskById(id: number): Promise<Task | null> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取任务
      const tasksJson = localStorage.getItem("tasks");
      const tasks = tasksJson ? JSON.parse(tasksJson) : [];
      return tasks.find((task: Task) => task.id === id) || null;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      this.logger.info(`正在查询任务 ID: ${id}`, { action: 'getTaskById', taskId: id.toString() });
      
      const result = await this.db!.select<Task[]>(
        "SELECT * FROM tasks WHERE id = ?",
        [id]
      );

      this.logger.debug(`查询任务 ${id} 的结果`, { action: 'getTaskById', taskId: id.toString(), metadata: { found: result.length > 0 } });

      if (result.length === 0) {
        this.logger.warn(`任务 ${id} 未找到`, { action: 'getTaskById', taskId: id.toString() });
        return null;
      }

      const task = result[0];
      const processedTask = {
        ...task,
        tags: task.tags
          ? typeof task.tags === "string"
            ? JSON.parse(task.tags)
            : task.tags
          : [],
      };

      this.logger.info(`成功获取任务 ${id}`, { action: 'getTaskById', taskId: id.toString(), metadata: { taskTitle: processedTask.title } });
      return processedTask;
    } catch (error) {
      this.logger.error(`获取任务 ${id} 失败`, error, { action: 'getTaskById', taskId: id.toString() });
      return null;
    }
  }

  /**
   * 删除任务
   */
  public async deleteTask(id: number): Promise<boolean> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage删除任务
      const tasksJson = localStorage.getItem("tasks");
      const tasks = tasksJson ? JSON.parse(tasksJson) : [];
      const updatedTasks = tasks.filter((task: Task) => task.id !== id);
      localStorage.setItem("tasks", JSON.stringify(updatedTasks));
      return true;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      await this.db!.execute("DELETE FROM tasks WHERE id = ?", [id]);

      // 清除相关缓存
      this.clearRelatedCache("tasks");

      return true;
    } catch (error) {
      this.logger.error(`删除任务 ${id} 失败`, error, { action: 'deleteTask', taskId: id.toString() });
      return false;
    }
  }

  // 批量插入任务（使用事务）
  public async insertTasksBulk(tasks: Array<Omit<Task, 'id'> | Task>): Promise<number[]> {
    if (!environmentService.canUseSQLite()) {
      // 浏览器环境：写入 localStorage
      const tasksJson = localStorage.getItem("tasks");
      const existing: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
      const validIds = existing.map(t => t.id).filter((id) => !isNaN(id) && id > 0);
      let maxId = validIds.length > 0 ? Math.max(...validIds) : 0;

      const now = new Date().toISOString();
      const insertedIds: number[] = [];
      const toAppend: Task[] = tasks.map((t: any) => {
        const hasId = typeof t.id === 'number' && t.id > 0;
        const id = hasId ? t.id : (++maxId);
        insertedIds.push(id);
        return {
          id,
          title: t.title,
          description: t.description ?? undefined,
          status: t.status ?? 'pending',
          priority: t.priority ?? 'medium',
          createdAt: t.createdAt ?? now,
          updatedAt: t.updatedAt ?? now,
          dueDate: t.dueDate ?? undefined,
          completedAt: t.completedAt ?? undefined,
          tags: Array.isArray(t.tags) ? t.tags : [],
          category: t.category ?? undefined,
          estimatedTime: t.estimatedTime ?? undefined,
          actualTime: t.actualTime ?? undefined,
          notes: t.notes ?? undefined,
        } as Task;
      });

      const updated = existing.concat(toAppend);
      localStorage.setItem('tasks', JSON.stringify(updated));

      // 清除相关缓存
      this.clearRelatedCache('tasks');

      return insertedIds;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    const insertedIds: number[] = [];
    const now = new Date().toISOString();

    try {
      await this.db!.execute('BEGIN TRANSACTION');

      for (const raw of tasks as any[]) {
        const hasId = typeof raw.id === 'number' && raw.id > 0;
        if (hasId) {
          // 显式ID插入
          const insertResult = await this.db!.execute(
            `
            INSERT INTO tasks (
              id, title, description, status, priority, createdAt, updatedAt,
              dueDate, completedAt, tags, category, estimatedTime, actualTime
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            [
              raw.id,
              raw.title,
              raw.description ?? null,
              raw.status ?? 'pending',
              raw.priority ?? 'medium',
              raw.createdAt ?? now,
              raw.updatedAt ?? now,
              raw.dueDate ?? null,
              raw.completedAt ?? null,
              Array.isArray(raw.tags) ? JSON.stringify(raw.tags) : null,
              raw.category ?? null,
              raw.estimatedTime ?? null,
              raw.actualTime ?? null,
            ]
          );
          // 对于显式ID插入，直接使用传入ID
          insertedIds.push(raw.id);
        } else {
          // 自增ID插入
          const insertResult = await this.db!.execute(
            `
            INSERT INTO tasks (
              title, description, status, priority, createdAt, updatedAt,
              dueDate, completedAt, tags, category, estimatedTime, actualTime
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            [
              raw.title,
              raw.description ?? null,
              raw.status ?? 'pending',
              raw.priority ?? 'medium',
              now,
              now,
              raw.dueDate ?? null,
              raw.completedAt ?? null,
              Array.isArray(raw.tags) ? JSON.stringify(raw.tags) : null,
              raw.category ?? null,
              raw.estimatedTime ?? null,
              raw.actualTime ?? null,
            ]
          );
          insertedIds.push(insertResult.lastInsertId as number);
        }
      }

      await this.db!.execute('COMMIT');

      // 清除相关缓存
      this.clearRelatedCache('tasks');

      return insertedIds;
    } catch (error) {
      try {
        await this.db!.execute('ROLLBACK');
      } catch (_) {}
      this.logger.error('批量插入任务失败', error, { action: 'insertTasksBulk', metadata: { count: tasks.length } });
      throw error;
    }
  }

  // 批量删除任务（使用事务）
  public async deleteTasksBulk(ids: number[]): Promise<number> {
    if (!ids || ids.length === 0) return 0;

    if (!environmentService.canUseSQLite()) {
      const tasksJson = localStorage.getItem('tasks');
      const existing: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
      const after = existing.filter(t => !ids.includes(t.id));
      const deletedCount = existing.length - after.length;
      localStorage.setItem('tasks', JSON.stringify(after));

      // 清除相关缓存
      this.clearRelatedCache('tasks');

      return deletedCount;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      await this.db!.execute('BEGIN TRANSACTION');
      const placeholders = ids.map(() => '?').join(', ');
      await this.db!.execute(`DELETE FROM tasks WHERE id IN (${placeholders})`, ids as any);
      await this.db!.execute('COMMIT');

      // 清除相关缓存
      this.clearRelatedCache('tasks');

      return ids.length;
    } catch (error) {
      try {
        await this.db!.execute('ROLLBACK');
      } catch (_) {}
      this.logger.error('批量删除任务失败', error, { action: 'deleteTasksBulk', metadata: { count: ids.length } });
      throw error;
    }
  }

  /**
   * 保存设置
   */
  public async saveSetting(key: string, value: string): Promise<void> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中保存到localStorage
      localStorage.setItem(`setting_${key}`, value);
      return;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      // 使用REPLACE语法，如果键存在则更新，不存在则插入
      await this.db!.execute(
        "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
        [key, value]
      );
    } catch (error) {
      this.logger.error(`保存设置 ${key} 失败`, error, { action: 'saveSetting', metadata: { settingKey: key } });
      throw error;
    }
  }

  /**
   * 获取设置
   */
  public async getSetting(key: string): Promise<string | null> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取设置
      return localStorage.getItem(`setting_${key}`);
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      const result = await this.db!.select<{ value: string }[]>(
        "SELECT value FROM settings WHERE key = ?",
        [key]
      );

      return result.length > 0 ? result[0].value : null;
    } catch (error) {
      this.logger.error(`获取设置 ${key} 失败`, error, { action: 'getSetting', metadata: { settingKey: key } });
      return null;
    }
  }

  /**
   * 保存通知
   */
  public async saveNotification(notification: any): Promise<void> {
    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      await this.db!.execute(
        `
        INSERT OR REPLACE INTO notifications (
          id, taskId, title, body, scheduledTime, priority, type, isScheduled
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          notification.id,
          notification.taskId,
          notification.title,
          notification.body,
          notification.scheduledTime.toISOString(),
          notification.priority,
          notification.type,
          notification.isScheduled ? 1 : 0,
        ]
      );
    } catch (error) {
      this.logger.error("保存通知失败", error, { action: 'saveNotification', metadata: { notificationId: notification.id } });
      throw error;
    }
  }

  /**
   * 获取所有通知
   */
  public async getAllNotifications(): Promise<any[]> {
    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      const result = await this.db!.select<any[]>(
        "SELECT * FROM notifications"
      );

      return result.map((notification: any) => ({
        ...notification,
        scheduledTime: new Date(notification.scheduledTime),
        isScheduled: notification.isScheduled === 1,
      }));
    } catch (error) {
      this.logger.error("获取通知失败", error, { action: 'getAllNotifications' });
      return [];
    }
  }

  /**
   * 删除通知
   */
  public async deleteNotification(id: string): Promise<boolean> {
    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      await this.db!.execute("DELETE FROM notifications WHERE id = ?", [id]);
      return true;
    } catch (error) {
      this.logger.error(`删除通知 ${id} 失败`, error, { action: 'deleteNotification', metadata: { notificationId: id } });
      return false;
    }
  }

  /**
   * 更新统计数据
   */
  public async updateStatistics(
    date: string,
    stats: {
      completedTasks?: number;
      createdTasks?: number;
      totalTime?: number;
    }
  ): Promise<void> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中保存统计数据到localStorage
      const key = `statistics_${date}`;
      const existing = localStorage.getItem(key);
      const currentStats = existing
        ? JSON.parse(existing)
        : {
            completedTasks: 0,
            createdTasks: 0,
            totalTime: 0,
          };

      const updatedStats = {
        completedTasks:
          currentStats.completedTasks + (stats.completedTasks || 0),
        createdTasks: currentStats.createdTasks + (stats.createdTasks || 0),
        totalTime: currentStats.totalTime + (stats.totalTime || 0),
      };

      localStorage.setItem(key, JSON.stringify(updatedStats));
      return;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      // 先检查日期是否存在
      const existing = await this.db!.select<any[]>(
        "SELECT * FROM statistics WHERE date = ?",
        [date]
      );

      if (existing.length > 0) {
        // 更新现有记录
        let query = "UPDATE statistics SET ";
        const params: any[] = [];
        const sets: string[] = [];

        if (stats.completedTasks !== undefined) {
          sets.push("completedTasks = completedTasks + ?");
          params.push(stats.completedTasks);
        }

        if (stats.createdTasks !== undefined) {
          sets.push("createdTasks = createdTasks + ?");
          params.push(stats.createdTasks);
        }

        if (stats.totalTime !== undefined) {
          sets.push("totalTime = totalTime + ?");
          params.push(stats.totalTime);
        }

        query += sets.join(", ") + " WHERE date = ?";
        params.push(date);

        await this.db!.execute(query, params);
      } else {
        // 创建新记录
        await this.db!.execute(
          `
          INSERT INTO statistics (date, completedTasks, createdTasks, totalTime)
          VALUES (?, ?, ?, ?)
        `,
          [
            date,
            stats.completedTasks || 0,
            stats.createdTasks || 0,
            stats.totalTime || 0,
          ]
        );
      }
    } catch (error) {
      this.logger.error("更新统计数据失败", error, { action: 'updateStatistics', metadata: { date } });
      throw error;
    }
  }

  /**
   * 获取日期范围内的统计数据
   */
  public async getStatistics(
    startDate: string,
    endDate: string
  ): Promise<any[]> {
    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取统计数据
      const statistics: any[] = [];
      const start = new Date(startDate);
      const end = new Date(endDate);

      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        const key = `statistics_${dateStr}`;
        const data = localStorage.getItem(key);

        if (data) {
          statistics.push({
            date: dateStr,
            ...JSON.parse(data),
          });
        }
      }

      return statistics;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    try {
      return await this.db!.select<any[]>(
        "SELECT * FROM statistics WHERE date >= ? AND date <= ? ORDER BY date",
        [startDate, endDate]
      );
    } catch (error) {
      this.logger.error("获取统计数据失败", error, { action: 'getStatistics', metadata: { startDate, endDate } });
      return [];
    }
  }

  /**
   * 关闭数据库连接
   */
  public async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
      this.initialized = false;
    }
  }
}

// 导出单例实例
export const databaseService = DatabaseService.getInstance();