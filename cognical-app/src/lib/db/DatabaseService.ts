import Database from "@tauri-apps/plugin-sql";
import { Task } from "../../types/Task";
import { environmentService } from "../environment/EnvironmentService";
import { createComponentLogger } from "../logging";
import { TransactionManager } from "./TransactionManager";
import { InputValidator } from "./InputValidator";
import { CacheManager } from "./CacheManager";

/**
 * 数据库服务类 - 负责处理所有与SQLite数据库的交互
 */
export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database | null = null;
  private initialized = false;
  private transactionManager: TransactionManager | null = null;
  private cacheManager = new CacheManager<any>(1000, 300000); // 1000项，5分钟TTL
  private logger = createComponentLogger("DatabaseService");
  private connectionHealthy = true;
  private lastHealthCheck = 0;
  private readonly HEALTH_CHECK_INTERVAL = 30000; // 30秒

  private constructor() {}

  /**
   * 检查数据库连接健康状态
   */
  public async checkConnectionHealth(): Promise<boolean> {
    const now = Date.now();
    if (now - this.lastHealthCheck < this.HEALTH_CHECK_INTERVAL) {
      return this.connectionHealthy;
    }

    try {
      if (this.db) {
        await this.db.select("SELECT 1");
        this.connectionHealthy = true;
      }
    } catch (error) {
      this.logger.error("数据库连接健康检查失败", error, {
        action: "checkConnectionHealth",
      });
      this.connectionHealthy = false;
    }

    this.lastHealthCheck = now;
    return this.connectionHealthy;
  }

  /**
   * 重新连接数据库
   */
  public async reconnect(): Promise<void> {
    this.logger.info("尝试重新连接数据库", { action: "reconnect" });

    try {
      if (this.db) {
        await this.db.close();
      }

      this.db = await Database.load("sqlite:cognical.db");
      this.transactionManager = new TransactionManager(this.db);
      this.connectionHealthy = true;

      this.logger.info("数据库重连成功", { action: "reconnect" });
    } catch (error) {
      this.logger.error("数据库重连失败", error, { action: "reconnect" });
      throw error;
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
      this.logger.info("正在初始化数据库", { action: "initialize" });

      // 检查是否在Tauri环境中
      if (!environmentService.canUseSQLite()) {
        this.logger.info("当前运行在浏览器环境中，跳过SQLite初始化", {
          action: "initialize",
        });
        this.initialized = true;
        return;
      }

      // 连接到SQLite数据库
      this.db = await Database.load("sqlite:cognical.db");
      this.transactionManager = new TransactionManager(this.db);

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
      this.logger.info("数据库初始化成功", { action: "initialize" });
    } catch (error) {
      this.logger.error("数据库初始化失败", error, { action: "initialize" });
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
        this.logger.info("任务表创建成功", {
          action: "ensureTasksTableStructure",
        });
      } else {
        // 表存在，检查列结构
        const columns = await this.db!.select<
          Array<{ name: string; type: string }>
        >(`PRAGMA table_info(tasks)`);
        const columnNames = columns.map((col) => col.name);

        // 检查是否缺少必要的列
        const requiredColumns = ["createdAt", "updatedAt"];
        const missingColumns = requiredColumns.filter(
          (col) => !columnNames.includes(col)
        );

        if (missingColumns.length > 0) {
          this.logger.info(
            `检测到缺少列: ${missingColumns.join(", ")}, 重建表结构...`,
            {
              action: "ensureTasksTableStructure",
              metadata: { missingColumns },
            }
          );

          // 备份现有数据
          const existingTasks = await this.db!.select<Array<any>>(
            `SELECT * FROM tasks`
          );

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
            await this.db!.execute(
              `
              INSERT INTO tasks (
                id, title, description, status, priority, createdAt, updatedAt,
                dueDate, completedAt, tags, category, estimatedTime, actualTime
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
              [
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
                task.actualTime,
              ]
            );
          }

          this.logger.info(
            `表结构更新完成，恢复了 ${existingTasks.length} 条记录`,
            {
              action: "ensureTasksTableStructure",
              metadata: { recordCount: existingTasks.length },
            }
          );
        } else {
          this.logger.info("任务表结构正确", {
            action: "ensureTasksTableStructure",
          });
        }
      }
    } catch (error) {
      this.logger.error("检查任务表结构失败", error, {
        action: "ensureTasksTableStructure",
      });
      throw error;
    }
  }

  /**
   * 从localStorage迁移数据到SQLite
   */
  public async migrateFromLocalStorage(): Promise<void> {
    try {
      this.logger.info("开始从localStorage迁移数据", {
        action: "migrateFromLocalStorage",
      });

      // 迁移任务数据
      const tasksJson = localStorage.getItem("tasks");
      if (tasksJson) {
        const tasks = JSON.parse(tasksJson) as Task[];
        this.logger.info(`发现 ${tasks.length} 个任务需要迁移`, {
          action: "migrateFromLocalStorage",
          metadata: { taskCount: tasks.length },
        });

        let migratedCount = 0;
        for (const task of tasks) {
          try {
            // 确保任务有必要的字段
            const taskToMigrate: Task = {
              ...task,
              createdAt: task.createdAt || new Date().toISOString(),
              updatedAt: task.updatedAt || new Date().toISOString(),
              status: task.status || "pending",
              priority: task.priority || "medium",
            };

            await this.saveTask(taskToMigrate);
            migratedCount++;
            this.logger.info(`成功迁移任务: ${task.title}`, {
              action: "migrateFromLocalStorage",
              metadata: { taskTitle: task.title },
            });
          } catch (error) {
            this.logger.error(`迁移任务失败: ${task.title}`, error, {
              action: "migrateFromLocalStorage",
              metadata: { taskTitle: task.title },
            });
          }
        }
        this.logger.info(`成功迁移 ${migratedCount}/${tasks.length} 个任务`, {
          action: "migrateFromLocalStorage",
          metadata: { migratedCount, totalCount: tasks.length },
        });
      } else {
        this.logger.info("未发现localStorage中的任务数据", {
          action: "migrateFromLocalStorage",
        });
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
            this.logger.info(`成功迁移设置: ${key}`, {
              action: "migrateFromLocalStorage",
              metadata: { settingKey: key },
            });
          } catch (error) {
            this.logger.error(`迁移设置失败: ${key}`, error, {
              action: "migrateFromLocalStorage",
              metadata: { settingKey: key },
            });
          }
        }
      }

      this.logger.info("数据迁移完成", { action: "migrateFromLocalStorage" });
    } catch (error) {
      this.logger.error("数据迁移失败", error, {
        action: "migrateFromLocalStorage",
      });
      throw error;
    }
  }

  /**
   * 保存任务到数据库
   */
  public async saveTask(task: Task): Promise<number> {
    // 输入验证
    InputValidator.validateTask(task);

    if (!environmentService.canUseSQLite()) {
      throw new Error("SQLite不可用，当前运行在浏览器环境中");
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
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
          this.logger.info("更新任务结果", {
            action: "saveTask",
            taskId: task.id.toString(),
            metadata: { updateResult },
          });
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
          this.logger.info("显式ID插入任务结果", {
            action: "saveTask",
            taskId: task.id.toString(),
            metadata: { insertResult },
          });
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
        this.logger.info("自增ID插入任务结果", {
          action: "saveTask",
          metadata: { insertResult },
        });
        result = insertResult.lastInsertId as number;
      }

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");

      return result;
    } catch (error) {
      this.logger.error("保存任务失败", error, {
        action: "saveTask",
        taskId: task.id?.toString(),
      });
      throw error;
    }
  }

  /**
   * 获取所有任务（带缓存）
   */
  public async getAllTasks(): Promise<Task[]> {
    const cacheKey = "tasks_all";
    const cached = this.cacheManager.get(cacheKey);
    if (cached) {
      return cached;
    }

    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取任务
      const tasksJson = localStorage.getItem("tasks");
      const tasks = tasksJson ? JSON.parse(tasksJson) : [];
      this.cacheManager.set(cacheKey, tasks);
      return tasks;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      // 先查询表中的总记录数
      const countResult = await this.db!.select<Array<{ count: number }>>(
        "SELECT COUNT(*) as count FROM tasks"
      );
      this.logger.info("数据库中任务总数", {
        action: "getAllTasks",
        metadata: { count: countResult[0]?.count || 0 },
      });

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

      this.logger.debug("查询到的原始任务数据", {
        action: "getAllTasks",
        metadata: { resultCount: result.length },
      });

      // 处理JSON字段
      const tasks = result.map((task: any) => ({
        ...task,
        tags: task.tags
          ? typeof task.tags === "string"
            ? JSON.parse(task.tags)
            : task.tags
          : [],
      }));

      this.logger.debug("处理后的任务数据", {
        action: "getAllTasks",
        metadata: { taskCount: tasks.length },
      });

      // 缓存结果
      this.cacheManager.set(cacheKey, tasks);

      return tasks;
    } catch (error) {
      this.logger.error("获取任务失败", error, { action: "getAllTasks" });
      return [];
    }
  }

  /**
   * 根据ID获取任务
   */
  public async getTaskById(id: number): Promise<Task | null> {
    // 输入验证
    InputValidator.validateId(id);

    const cacheKey = `task_${id}`;
    const cached = this.cacheManager.get(cacheKey);
    if (cached) {
      return cached;
    }

    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取任务
      const tasksJson = localStorage.getItem("tasks");
      const tasks = tasksJson ? JSON.parse(tasksJson) : [];
      const task = tasks.find((task: Task) => task.id === id) || null;
      if (task) {
        this.cacheManager.set(cacheKey, task);
      }
      return task;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      this.logger.info(`正在查询任务 ID: ${id}`, {
        action: "getTaskById",
        taskId: id.toString(),
      });

      const result = await this.db!.select<Task[]>(
        "SELECT * FROM tasks WHERE id = ?",
        [id]
      );

      this.logger.debug(`查询任务 ${id} 的结果`, {
        action: "getTaskById",
        taskId: id.toString(),
        metadata: { found: result.length > 0 },
      });

      if (result.length === 0) {
        this.logger.warn(`任务 ${id} 未找到`, {
          action: "getTaskById",
          taskId: id.toString(),
        });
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

      this.logger.info(`成功获取任务 ${id}`, {
        action: "getTaskById",
        taskId: id.toString(),
        metadata: { taskTitle: processedTask.title },
      });

      // 缓存结果
      this.cacheManager.set(cacheKey, processedTask);

      return processedTask;
    } catch (error) {
      this.logger.error(`获取任务 ${id} 失败`, error, {
        action: "getTaskById",
        taskId: id.toString(),
      });
      return null;
    }
  }

  /**
   * 删除任务
   */
  public async deleteTask(id: number): Promise<boolean> {
    // 输入验证
    InputValidator.validateId(id);

    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage删除任务
      const tasksJson = localStorage.getItem("tasks");
      const tasks = tasksJson ? JSON.parse(tasksJson) : [];
      const updatedTasks = tasks.filter((task: Task) => task.id !== id);
      localStorage.setItem("tasks", JSON.stringify(updatedTasks));

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");
      this.cacheManager.delete(`task_${id}`);

      return true;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      await this.db!.execute("DELETE FROM tasks WHERE id = ?", [id]);

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");
      this.cacheManager.delete(`task_${id}`);

      return true;
    } catch (error) {
      this.logger.error(`删除任务 ${id} 失败`, error, {
        action: "deleteTask",
        taskId: id.toString(),
      });
      return false;
    }
  }

  // 批量插入任务（使用事务）
  public async insertTasksBulk(
    tasks: Array<Omit<Task, "id"> | Task>
  ): Promise<number[]> {
    if (!tasks || tasks.length === 0) return [];

    // 验证所有任务
    tasks.forEach((task) => InputValidator.validateTask(task));

    if (!environmentService.canUseSQLite()) {
      // 浏览器环境：写入 localStorage
      const tasksJson = localStorage.getItem("tasks");
      const existing: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
      const validIds = existing
        .map((t) => t.id)
        .filter((id) => !isNaN(id) && id > 0);
      let maxId = validIds.length > 0 ? Math.max(...validIds) : 0;

      const now = new Date().toISOString();
      const insertedIds: number[] = [];
      const toAppend: Task[] = tasks.map((t: any) => {
        const hasId = typeof t.id === "number" && t.id > 0;
        const id = hasId ? t.id : ++maxId;
        insertedIds.push(id);
        return {
          id,
          title: t.title,
          description: t.description ?? undefined,
          status: t.status ?? "pending",
          priority: t.priority ?? "medium",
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
      localStorage.setItem("tasks", JSON.stringify(updated));

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");

      return insertedIds;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    if (!this.transactionManager) {
      throw new Error("事务管理器未初始化");
    }

    const insertedIds: number[] = [];
    const now = new Date().toISOString();

    try {
      const result = await this.transactionManager.executeTransaction(
        async (db) => {
          const ids: number[] = [];

          for (const raw of tasks as any[]) {
            const hasId = typeof raw.id === "number" && raw.id > 0;
            if (hasId) {
              // 显式ID插入
              const insertResult = await db.execute(
                `INSERT INTO tasks (
                id, title, description, status, priority, createdAt, updatedAt,
                dueDate, completedAt, tags, category, estimatedTime, actualTime
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  raw.id,
                  raw.title,
                  raw.description ?? null,
                  raw.status ?? "pending",
                  raw.priority ?? "medium",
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
              ids.push(raw.id);
            } else {
              // 自增ID插入
              const insertResult = await db.execute(
                `INSERT INTO tasks (
                title, description, status, priority, createdAt, updatedAt,
                dueDate, completedAt, tags, category, estimatedTime, actualTime
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  raw.title,
                  raw.description ?? null,
                  raw.status ?? "pending",
                  raw.priority ?? "medium",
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
              ids.push(insertResult.lastInsertId as number);
            }
          }

          return ids;
        },
        `insertTasksBulk_${Date.now()}`
      );

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");

      return result;
    } catch (error) {
      this.logger.error("批量插入任务失败", error, {
        action: "insertTasksBulk",
        metadata: { count: tasks.length },
      });
      throw error;
    }
  }

  // 批量删除任务（使用事务）
  public async deleteTasksBulk(ids: number[]): Promise<number> {
    if (!ids || ids.length === 0) return 0;

    // 验证ID数组
    InputValidator.validateIdArray(ids, 500); // 限制最多500个

    if (!environmentService.canUseSQLite()) {
      const tasksJson = localStorage.getItem("tasks");
      const existing: Task[] = tasksJson ? JSON.parse(tasksJson) : [];
      const after = existing.filter((t) => !ids.includes(t.id));
      const deletedCount = existing.length - after.length;
      localStorage.setItem("tasks", JSON.stringify(after));

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");

      return deletedCount;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    if (!this.transactionManager) {
      throw new Error("事务管理器未初始化");
    }

    try {
      await this.transactionManager.executeTransaction(async (db) => {
        // 分批删除以避免SQL语句过长
        const batchSize = 100;
        for (let i = 0; i < ids.length; i += batchSize) {
          const batch = ids.slice(i, i + batchSize);
          const placeholders = batch.map(() => "?").join(", ");
          await db.execute(
            `DELETE FROM tasks WHERE id IN (${placeholders})`,
            batch as any
          );
        }
      }, `deleteTasksBulk_${Date.now()}`);

      // 清除相关缓存
      this.cacheManager.deleteByPattern("tasks*");

      return ids.length;
    } catch (error) {
      this.logger.error("批量删除任务失败", error, {
        action: "deleteTasksBulk",
        metadata: { count: ids.length },
      });
      throw error;
    }
  }

  /**
   * 保存设置
   */
  public async saveSetting(key: string, value: string): Promise<void> {
    // 输入验证
    if (!key || typeof key !== "string" || key.trim().length === 0) {
      throw new Error("设置键不能为空");
    }
    if (typeof value !== "string") {
      throw new Error("设置值必须是字符串");
    }

    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中保存到localStorage
      localStorage.setItem(`setting_${key}`, value);
      // 更新缓存
      this.cacheManager.set(`setting_${key}`, value);
      return;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      // 使用REPLACE语法，如果键存在则更新，不存在则插入
      await this.db!.execute(
        "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
        [key, value]
      );

      // 更新缓存
      this.cacheManager.set(`setting_${key}`, value);
    } catch (error) {
      this.logger.error(`保存设置 ${key} 失败`, error, {
        action: "saveSetting",
        metadata: { settingKey: key },
      });
      throw error;
    }
  }

  /**
   * 获取设置
   */
  public async getSetting(key: string): Promise<string | null> {
    // 输入验证
    if (!key || typeof key !== "string" || key.trim().length === 0) {
      throw new Error("设置键不能为空");
    }

    const cacheKey = `setting_${key}`;
    const cached = this.cacheManager.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    if (!environmentService.canUseSQLite()) {
      // 在浏览器环境中从localStorage获取设置
      const value = localStorage.getItem(`setting_${key}`);
      this.cacheManager.set(cacheKey, value);
      return value;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      const result = await this.db!.select<{ value: string }[]>(
        "SELECT value FROM settings WHERE key = ?",
        [key]
      );

      const value = result.length > 0 ? result[0].value : null;

      // 缓存结果
      this.cacheManager.set(cacheKey, value);

      return value;
    } catch (error) {
      this.logger.error(`获取设置 ${key} 失败`, error, {
        action: "getSetting",
        metadata: { settingKey: key },
      });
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
      this.logger.error("保存通知失败", error, {
        action: "saveNotification",
        metadata: { notificationId: notification.id },
      });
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
      this.logger.error("获取通知失败", error, {
        action: "getAllNotifications",
      });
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
      this.logger.error(`删除通知 ${id} 失败`, error, {
        action: "deleteNotification",
        metadata: { notificationId: id },
      });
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
    // 输入验证
    if (
      !date ||
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      throw new Error("日期格式无效，应为 YYYY-MM-DD");
    }
    if (!stats || Object.keys(stats).length === 0) {
      throw new Error("统计数据不能为空");
    }

    // 验证数值字段
    Object.entries(stats).forEach(([key, value]) => {
      if (value !== undefined && (typeof value !== "number" || value < 0)) {
        throw new Error(`统计字段 ${key} 必须是非负数`);
      }
    });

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

      // 清除统计缓存
      this.cacheManager.deleteByPattern("statistics*");
      return;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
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

      // 清除统计缓存
      this.cacheManager.deleteByPattern("statistics*");
    } catch (error) {
      this.logger.error("更新统计数据失败", error, {
        action: "updateStatistics",
        metadata: { date },
      });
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
    // 输入验证
    if (
      !startDate ||
      typeof startDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
    ) {
      throw new Error("开始日期格式无效，应为 YYYY-MM-DD");
    }
    if (
      !endDate ||
      typeof endDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
    ) {
      throw new Error("结束日期格式无效，应为 YYYY-MM-DD");
    }
    if (startDate > endDate) {
      throw new Error("开始日期不能晚于结束日期");
    }

    const cacheKey = `statistics_${startDate}_${endDate}`;
    const cached = this.cacheManager.get(cacheKey);
    if (cached) {
      return cached;
    }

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

      // 缓存结果
      this.cacheManager.set(cacheKey, statistics);
      return statistics;
    }

    if (!this.db || !this.initialized) {
      await this.initialize();
    }

    // 检查连接健康状态
    if (!(await this.checkConnectionHealth())) {
      await this.reconnect();
    }

    try {
      const result = await this.db!.select<any[]>(
        "SELECT * FROM statistics WHERE date >= ? AND date <= ? ORDER BY date",
        [startDate, endDate]
      );

      // 缓存结果
      this.cacheManager.set(cacheKey, result);

      return result;
    } catch (error) {
      this.logger.error("获取统计数据失败", error, {
        action: "getStatistics",
        metadata: { startDate, endDate },
      });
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
