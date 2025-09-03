import Database from "@tauri-apps/plugin-sql";
import { createComponentLogger } from "../logging";

/**
 * 事务管理器 - 提供统一的事务管理功能
 */
export class TransactionManager {
  private db: Database;
  private logger = createComponentLogger('TransactionManager');
  private activeTransactions = new Set<string>();
  private transactionTimeout = 30000; // 30秒超时

  constructor(database: Database) {
    this.db = database;
  }

  /**
   * 执行事务操作
   * @param operations 事务中要执行的操作
   * @param transactionId 事务ID，用于跟踪
   * @returns 事务执行结果
   */
  async executeTransaction<T>(
    operations: (db: Database) => Promise<T>,
    transactionId?: string
  ): Promise<T> {
    const txId = transactionId || this.generateTransactionId();
    
    if (this.activeTransactions.has(txId)) {
      throw new Error(`事务 ${txId} 已在执行中`);
    }

    this.activeTransactions.add(txId);
    this.logger.info(`开始事务 ${txId}`, { action: 'beginTransaction', transactionId: txId });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`事务 ${txId} 执行超时`));
      }, this.transactionTimeout);
    });

    try {
      await this.db.execute('BEGIN TRANSACTION');
      
      const result = await Promise.race([
        operations(this.db),
        timeoutPromise
      ]);
      
      await this.db.execute('COMMIT');
      this.logger.info(`事务 ${txId} 提交成功`, { action: 'commitTransaction', transactionId: txId });
      
      return result;
    } catch (error) {
      this.logger.error(`事务 ${txId} 执行失败，正在回滚`, error, { 
        action: 'rollbackTransaction', 
        transactionId: txId 
      });
      
      try {
        await this.db.execute('ROLLBACK');
        this.logger.info(`事务 ${txId} 回滚成功`, { action: 'rollbackTransaction', transactionId: txId });
      } catch (rollbackError) {
        this.logger.error(`事务 ${txId} 回滚失败`, rollbackError, { 
          action: 'rollbackTransaction', 
          transactionId: txId 
        });
      }
      
      throw error;
    } finally {
      this.activeTransactions.delete(txId);
    }
  }

  /**
   * 批量执行SQL操作
   * @param operations SQL操作数组
   * @param transactionId 事务ID
   */
  async executeBatch(
    operations: Array<{ sql: string; params?: any[] }>,
    transactionId?: string
  ): Promise<void> {
    await this.executeTransaction(async (db) => {
      for (const operation of operations) {
        await db.execute(operation.sql, operation.params);
      }
    }, transactionId);
  }

  /**
   * 检查事务是否活跃
   * @param transactionId 事务ID
   */
  isTransactionActive(transactionId: string): boolean {
    return this.activeTransactions.has(transactionId);
  }

  /**
   * 获取活跃事务数量
   */
  getActiveTransactionCount(): number {
    return this.activeTransactions.size;
  }

  /**
   * 设置事务超时时间
   * @param timeout 超时时间（毫秒）
   */
  setTransactionTimeout(timeout: number): void {
    this.transactionTimeout = timeout;
  }

  /**
   * 生成事务ID
   */
  private generateTransactionId(): string {
    return `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 强制清理所有活跃事务（紧急情况使用）
   */
  async forceCleanup(): Promise<void> {
    this.logger.warn('强制清理所有活跃事务', { 
      action: 'forceCleanup', 
      activeCount: this.activeTransactions.size 
    });
    
    try {
      await this.db.execute('ROLLBACK');
    } catch (error) {
      this.logger.error('强制回滚失败', error, { action: 'forceCleanup' });
    }
    
    this.activeTransactions.clear();
  }
}