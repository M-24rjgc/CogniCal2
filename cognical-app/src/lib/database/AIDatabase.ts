/**
 * AI功能数据库管理器
 * 处理对话历史、用户偏好、AI记忆等数据的存储和检索
 */

import { invoke } from '@tauri-apps/api/core';
import { createComponentLogger } from '../logging';
import { serviceLocator } from '../services/ServiceLocator';

export interface ConversationRecord {
  id?: number;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  metadata?: any;
}

export interface UserPreference {
  id?: number;
  userId: string;
  preferenceKey: string;
  preferenceValue: string;
  preferenceType: 'string' | 'number' | 'boolean' | 'json';
  category: string;
  description?: string;
}

export interface AIMemoryRecord {
  id?: number;
  memoryType: 'context' | 'pattern' | 'preference' | 'insight';
  memoryKey: string;
  memoryValue: any;
  confidenceScore: number;
  usageCount: number;
  lastAccessed: Date;
  expiresAt?: Date;
  tags?: string[];
}

export interface UserBehaviorStat {
  id?: number;
  userId: string;
  behaviorType: string;
  behaviorData: any;
  timestamp: Date;
  sessionId?: string;
  contextData?: any;
}

export interface AISuggestion {
  id?: number;
  userId: string;
  suggestionType: string;
  title: string;
  description: string;
  confidenceScore: number;
  estimatedImpact: 'high' | 'medium' | 'low';
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  metadata?: any;
  expiresAt?: Date;
}

class AIDatabase {
  private isInitialized = false;
  private isTauri = typeof window !== 'undefined' && (window as any).__TAURI__;
  private memoryStorage = new Map();
  private logger = createComponentLogger('AIDatabase');

  constructor() {
    this.initializeFallbackStrategies();
  }

  /**
   * 初始化降级策略
   */
  private initializeFallbackStrategies(): void {
    // 数据库初始化降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('aiDatabase.initialize', {
      name: 'memory-storage-fallback',
      description: '使用内存存储作为数据库初始化失败的降级方案',
      execute: async () => {
        this.logger.info('使用内存存储作为降级方案');
        this.isInitialized = true;
        return Promise.resolve();
      }
    });

    // 数据保存降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('aiDatabase.save', {
      name: 'localStorage-fallback',
      description: '使用localStorage作为数据保存失败的降级方案',
      execute: async () => {
        this.logger.info('使用localStorage作为数据保存降级方案');
        return Promise.resolve();
      }
    });
  }

  /**
   * 初始化数据库
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        if (this.isTauri) {
          this.logger.info('初始化Tauri AI数据库');
          await invoke('init_ai_database');
          this.logger.info('Tauri AI数据库初始化完成');
        } else {
          this.logger.info('初始化浏览器AI数据库');
          await this.initWebDatabase();
          this.logger.info('浏览器AI数据库初始化完成');
        }
        this.isInitialized = true;
      },
      'aiDatabase.initialize',
      {
        retryOptions: {
          maxAttempts: 2,
          baseDelay: 500
        },
        enableFallback: true
      }
    ).catch((error: any) => {
      this.logger.error('AI数据库初始化失败，使用内存存储', { error });
      // 即使初始化失败，也标记为已初始化，使用内存存储
      this.isInitialized = true;
    });
  }

  /**
   * Web环境数据库初始化
   */
  private async initWebDatabase(): Promise<void> {
    // 在Web环境中，我们使用localStorage作为简单的存储方案
    // 在生产环境中，建议使用IndexedDB
    const tables = [
      'conversation_history',
      'user_preferences',
      'ai_memory',
      'user_behavior_stats',
      'ai_suggestions'
    ];

    tables.forEach(table => {
      if (!localStorage.getItem(table)) {
        localStorage.setItem(table, JSON.stringify([]));
      }
    });

    // 初始化默认用户偏好
    await this.initDefaultPreferences();
  }

  /**
   * 初始化默认用户偏好
   */
  private async initDefaultPreferences(): Promise<void> {
    const defaultPreferences: Omit<UserPreference, 'id'>[] = [
      {
        userId: 'default_user',
        preferenceKey: 'ai_voice_enabled',
        preferenceValue: 'false',
        preferenceType: 'boolean',
        category: 'ai',
        description: '是否启用AI语音功能'
      },
      {
        userId: 'default_user',
        preferenceKey: 'ai_context_memory',
        preferenceValue: 'true',
        preferenceType: 'boolean',
        category: 'ai',
        description: '是否启用上下文记忆'
      },
      {
        userId: 'default_user',
        preferenceKey: 'ai_task_creation',
        preferenceValue: 'true',
        preferenceType: 'boolean',
        category: 'ai',
        description: '是否启用智能任务创建'
      },
      {
        userId: 'default_user',
        preferenceKey: 'ai_personalization',
        preferenceValue: 'true',
        preferenceType: 'boolean',
        category: 'ai',
        description: '是否启用个性化学习'
      },
      {
        userId: 'default_user',
        preferenceKey: 'ai_voice_language',
        preferenceValue: 'zh-CN',
        preferenceType: 'string',
        category: 'ai',
        description: '语音识别和合成语言'
      }
    ];

    for (const pref of defaultPreferences) {
      const existing = await this.getUserPreference(pref.userId, pref.preferenceKey);
      if (!existing) {
        await this.setUserPreference(pref);
      }
    }
  }

  // ==================== 对话历史管理 ====================

  /**
   * 保存对话消息
   */
  async saveConversationMessage(message: Omit<ConversationRecord, 'id'>): Promise<number> {
    await this.initialize();
    
    if (this.isTauri) {
      const tauriMessage = {
        id: null,
        session_id: message.sessionId,
        role: message.role,
        content: message.content,
        timestamp: message.timestamp.getTime(),
        user_context: message.metadata ? JSON.stringify(message.metadata) : null
      };
      
      return await serviceLocator.getErrorHandler().executeWithErrorHandling(
        async () => {
          try {
            return await invoke('save_conversation_message', { message: tauriMessage });
          } catch (error) {
            // Fallback to localStorage
            const messages = this.getLocalStorageData<ConversationRecord>('conversation_history');
            const newMessage = {
              ...message,
              id: Date.now(),
              timestamp: new Date(message.timestamp)
            };
            messages.push(newMessage);
            localStorage.setItem('conversation_history', JSON.stringify(messages));
            return newMessage.id;
          }
        },
        'save_conversation_message'
      );
    } else {
      const messages = this.getLocalStorageData<ConversationRecord>('conversation_history');
      const newMessage = {
        ...message,
        id: Date.now(),
        timestamp: new Date(message.timestamp)
      };
      messages.push(newMessage);
      localStorage.setItem('conversation_history', JSON.stringify(messages));
      return newMessage.id;
    }
  }

  /**
   * 获取会话的最近消息
   */
  async getRecentMessages(sessionId: string, limit: number = 10): Promise<ConversationRecord[]> {
    await this.initialize();
    
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_recent_messages', { session_id: sessionId, limit }),
        {
          fallback: () => {
            const messages = this.getLocalStorageData<ConversationRecord>('conversation_history');
            return messages
              .filter(msg => msg.sessionId === sessionId)
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, limit)
              .reverse();
          },
          showNotification: false,
          logError: true,
          transform: (result: any[]) => result.map(msg => ({
            id: msg.id,
            sessionId: msg.session_id,
            role: msg.role,
            content: msg.content,
            timestamp: new Date(msg.timestamp),
            metadata: msg.user_context ? JSON.parse(msg.user_context) : undefined
          }))
        }
      );
    } else {
      const messages = this.getLocalStorageData<ConversationRecord>('conversation_history');
      return messages
        .filter(msg => msg.sessionId === sessionId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, limit)
        .reverse();
    }
  }

  /**
   * 清空会话历史
   */
  async clearSessionHistory(sessionId: string): Promise<void> {
    await this.initialize();
    
    if (this.isTauri) {
      await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('clear_session_history', { session_id: sessionId }),
        {
          fallback: () => Promise.resolve(),
          showNotification: false,
          logError: true
        }
      );
    }
    
    // 同时清除本地存储
    const messages = this.getLocalStorageData<ConversationRecord>('conversation_history');
    const filteredMessages = messages.filter(msg => msg.sessionId !== sessionId);
    localStorage.setItem('conversation_history', JSON.stringify(filteredMessages));
  }

  // ==================== 用户偏好管理 ====================

  /**
   * 获取用户偏好
   */
  async getUserPreference(userId: string, key: string): Promise<UserPreference | null> {
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_user_preference', { key, user_id: userId }),
        {
          fallback: () => {
            const preferences = this.getLocalStorageData<UserPreference>('user_preferences');
            return preferences.find(p => p.userId === userId && p.preferenceKey === key) || null;
          },
          showNotification: false,
          logError: true,
          transform: (result: any) => result ? {
            id: Date.now(),
            userId,
            preferenceKey: key,
            preferenceValue: result as string,
            preferenceType: 'string',
            category: 'general'
          } : null
        }
      );
    } else {
      const preferences = this.getLocalStorageData<UserPreference>('user_preferences');
      return preferences.find(p => p.userId === userId && p.preferenceKey === key) || null;
    }
  }

  /**
   * 设置用户偏好
   */
  async setUserPreference(preference: Omit<UserPreference, 'id'>): Promise<void> {
    try {
      if (this.isTauri) {
        await invoke('set_user_preference', {
          key: preference.preferenceKey,
          value: preference.preferenceValue,
          user_id: preference.userId
        });
      } else {
        const preferences = this.getLocalStorageData<UserPreference>('user_preferences');
        const existingIndex = preferences.findIndex(
          p => p.userId === preference.userId && p.preferenceKey === preference.preferenceKey
        );
        
        if (existingIndex >= 0) {
          preferences[existingIndex] = { ...preferences[existingIndex], ...preference };
        } else {
          preferences.push({ ...preference, id: Date.now() });
        }
        
        localStorage.setItem('user_preferences', JSON.stringify(preferences));
      }
    } catch (error) {
      this.logger.error('设置用户偏好失败', { error });
      throw error;
    }
  }

  /**
   * 获取用户所有偏好
   */
  async getUserPreferences(userId: string): Promise<UserPreference[]> {
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_user_preferences', { user_id: userId }),
        {
          fallback: () => this.getLocalStorageData<UserPreference>('user_preferences')
            .filter(p => p.userId === userId),
          showNotification: false,
          logError: true,
          transform: (result: any) => {
            const preferences: UserPreference[] = [];
            if (result && typeof result === 'object') {
              Object.entries(result as Record<string, string>).forEach(([key, value]) => {
                preferences.push({
                  id: Date.now() + Math.random(),
                  userId,
                  preferenceKey: key,
                  preferenceValue: value,
                  preferenceType: 'string',
                  category: 'general'
                });
              });
            }
            return preferences;
          }
        }
      );
    } else {
      const preferences = this.getLocalStorageData<UserPreference>('user_preferences');
      return preferences.filter(p => p.userId === userId);
    }
  }

  // ==================== AI记忆管理 ====================

  /**
   * 保存AI记忆
   */
  async saveAIMemory(memory: Omit<AIMemoryRecord, 'id' | 'usageCount' | 'lastAccessed'>): Promise<number> {
    const memoryRecord = {
      ...memory,
      usageCount: 0,
      lastAccessed: new Date()
    };

    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('save_ai_memory', { memory: memoryRecord }),
        {
          fallback: () => {
            const memories = this.getLocalStorageData<AIMemoryRecord>('ai_memory');
            const newMemory = {
              ...memoryRecord,
              id: Date.now()
            };
            memories.push(newMemory);
            localStorage.setItem('ai_memory', JSON.stringify(memories));
            return newMemory.id;
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const memories = this.getLocalStorageData<AIMemoryRecord>('ai_memory');
      const newMemory = {
        ...memoryRecord,
        id: Date.now()
      };
      memories.push(newMemory);
      localStorage.setItem('ai_memory', JSON.stringify(memories));
      return newMemory.id;
    }
  }

  /**
   * 获取AI记忆
   */
  async getAIMemory(memoryType: string, memoryKey?: string): Promise<AIMemoryRecord[]> {
    if (this.isTauri) {
      const query = memoryKey ? `${memoryType}:${memoryKey}` : memoryType;
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_ai_memory', { query, user_id: 'default' }),
        {
          fallback: () => {
            const memories = this.getLocalStorageData<AIMemoryRecord>('ai_memory');
            return memories.filter(m => {
              if (m.memoryType !== memoryType) return false;
              if (memoryKey && m.memoryKey !== memoryKey) return false;
              if (m.expiresAt && new Date(m.expiresAt) < new Date()) return false;
              return true;
            });
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const memories = this.getLocalStorageData<AIMemoryRecord>('ai_memory');
      return memories.filter(m => {
        if (m.memoryType !== memoryType) return false;
        if (memoryKey && m.memoryKey !== memoryKey) return false;
        if (m.expiresAt && new Date(m.expiresAt) < new Date()) return false;
        return true;
      });
    }
  }

  // ==================== 用户行为统计 ====================

  /**
   * 记录用户行为
   */
  async recordUserBehavior(behavior: Omit<UserBehaviorStat, 'id' | 'timestamp'>): Promise<void> {
    const behaviorRecord = {
      ...behavior,
      timestamp: new Date()
    };

    if (this.isTauri) {
      await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('record_user_behavior', { behavior: behaviorRecord }),
        {
          fallback: () => {
            const behaviors = this.getLocalStorageData<UserBehaviorStat>('user_behavior_stats');
            behaviors.push({
              ...behaviorRecord,
              id: Date.now()
            });
            localStorage.setItem('user_behavior_stats', JSON.stringify(behaviors));
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const behaviors = this.getLocalStorageData<UserBehaviorStat>('user_behavior_stats');
      behaviors.push({
        ...behaviorRecord,
        id: Date.now()
      });
      localStorage.setItem('user_behavior_stats', JSON.stringify(behaviors));
    }
  }

  /**
   * 获取用户行为统计
   */
  async getUserBehaviorStats(userId: string, days: number = 30): Promise<UserBehaviorStat[]> {
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_user_behavior_stats', { user_id: userId, days }),
        {
          fallback: () => {
            const behaviors = this.getLocalStorageData<UserBehaviorStat>('user_behavior_stats');
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - days);
            
            return behaviors.filter(b => 
              b.userId === userId && 
              new Date(b.timestamp) >= cutoffDate
            );
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const behaviors = this.getLocalStorageData<UserBehaviorStat>('user_behavior_stats');
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
      
      return behaviors.filter(b => 
        b.userId === userId && 
        new Date(b.timestamp) >= cutoffDate
      );
    }
  }

  // ==================== AI建议管理 ====================

  /**
   * 保存AI建议
   */
  async saveAISuggestion(suggestion: Omit<AISuggestion, 'id'>): Promise<number> {
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('save_ai_suggestion', { suggestion }),
        {
          fallback: () => {
            const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
            const newSuggestion = {
              ...suggestion,
              id: Date.now()
            };
            suggestions.push(newSuggestion);
            localStorage.setItem('ai_suggestions', JSON.stringify(suggestions));
            return newSuggestion.id;
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
      const newSuggestion = {
        ...suggestion,
        id: Date.now()
      };
      suggestions.push(newSuggestion);
      localStorage.setItem('ai_suggestions', JSON.stringify(suggestions));
      return newSuggestion.id;
    }
  }

  /**
   * 获取用户的AI建议
   */
  async getAISuggestions(userId: string, status?: string): Promise<AISuggestion[]> {
    if (this.isTauri) {
      return await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('get_ai_suggestions', { user_id: userId, status }),
        {
          fallback: () => {
            const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
            return suggestions.filter(s => {
              if (s.userId !== userId) return false;
              if (status && s.status !== status) return false;
              if (s.expiresAt && new Date(s.expiresAt) < new Date()) return false;
              return true;
            });
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
      return suggestions.filter(s => {
        if (s.userId !== userId) return false;
        if (status && s.status !== status) return false;
        if (s.expiresAt && new Date(s.expiresAt) < new Date()) return false;
        return true;
      });
    }
  }

  /**
   * 更新AI建议状态
   */
  async updateAISuggestionStatus(suggestionId: number, status: string): Promise<void> {
    if (this.isTauri) {
      await serviceLocator.getErrorHandler().handleTauriCommand(
        () => invoke('update_ai_suggestion_status', { suggestion_id: suggestionId, status }),
        {
          fallback: () => {
            const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
            const suggestion = suggestions.find(s => s.id === suggestionId);
            if (suggestion) {
              suggestion.status = status as any;
              localStorage.setItem('ai_suggestions', JSON.stringify(suggestions));
            }
          },
          showNotification: false,
          logError: true
        }
      );
    } else {
      const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
      const suggestion = suggestions.find(s => s.id === suggestionId);
      if (suggestion) {
        suggestion.status = status as any;
        localStorage.setItem('ai_suggestions', JSON.stringify(suggestions));
      }
    }
  }

  // ==================== 辅助方法 ====================

  /**
   * 从localStorage获取数据
   */
  private getLocalStorageData<T>(key: string): T[] {
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      this.logger.error('获取localStorage数据失败', { key, error });
      return [];
    }
  }

  /**
   * 清理过期数据
   */
  async cleanupExpiredData(): Promise<void> {
    try {
      if (this.isTauri) {
        const deletedCount = await invoke('cleanup_expired_data', { days: 30 });
        this.logger.info('清理过期数据完成', { metadata: { deletedCount } });
      } else {
        // Web环境下的数据清理
        const now = new Date();
        
        // 清理过期的AI记忆
        const memories = this.getLocalStorageData<AIMemoryRecord>('ai_memory');
        const validMemories = memories.filter(m => !m.expiresAt || new Date(m.expiresAt) > now);
        localStorage.setItem('ai_memory', JSON.stringify(validMemories));
        
        // 清理过期的建议
        const suggestions = this.getLocalStorageData<AISuggestion>('ai_suggestions');
        const validSuggestions = suggestions.filter(s => !s.expiresAt || new Date(s.expiresAt) > now);
        localStorage.setItem('ai_suggestions', JSON.stringify(validSuggestions));
      }
    } catch (error) {
      this.logger.error('清理过期数据失败', { error });
    }
  }
}

// 导出单例实例
export const aiDatabase = new AIDatabase();

// 自动初始化
aiDatabase.initialize().catch(console.error);

// 定期清理过期数据（每小时执行一次）
setInterval(() => {
  aiDatabase.cleanupExpiredData().catch(console.error);
}, 60 * 60 * 1000);

export default aiDatabase;