import { databaseService } from "./DatabaseService";
import { environmentService } from "../environment/EnvironmentService";

/**
 * 初始化数据库并从localStorage迁移数据
 */
export async function initDatabase(): Promise<void> {
  try {
    console.log("开始初始化数据库...");

    // 初始化数据库结构
    await databaseService.initialize();

    // 检查是否需要迁移数据
    const migrated = await databaseService.getSetting("data_migrated");

    if (!migrated) {
      console.log("检测到首次使用SQLite，开始从localStorage迁移数据...");
      await databaseService.migrateFromLocalStorage();
      await databaseService.saveSetting("data_migrated", "true");
      console.log("数据迁移完成");
    } else {
      console.log("数据库已初始化，无需迁移");
    }

    return Promise.resolve();
  } catch (error) {
    console.error("数据库初始化失败:", error);
    return Promise.reject(error);
  }
}

/**
 * 检查是否可以使用SQLite
 * 使用统一的环境服务进行检测
 */
export function canUseSQLite(): boolean {
  return environmentService.canUseSQLite();
}
