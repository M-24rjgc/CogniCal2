// 对话记忆管理系统
import { invoke } from '@tauri-apps/api/core';
import { environmentService } from '../environment/EnvironmentService';
import { aiDatabase, ConversationRecord } from '../database/AIDatabase';

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  sessionId: string;
  metadata?: {
    taskCreated?: boolean;
    taskId?: string;
    sentiment?: 'positive' | 'neutral' | 'negative';
    topics?: string[];
  };
}

export interface ConversationSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  messageCount: number;
  summary?: string;
  topics: string[];
}

export interface UserContext {
  preferences: {
    workingHours: { start: string; end: string };
    preferredTaskDuration: number;
    communicationStyle: 'formal' | 'casual' | 'friendly';
    reminderFrequency: 'high' | 'medium' | 'low';
  };
  patterns: {
    mostActiveHours: number[];
    commonTaskTypes: string[];
    averageTaskDuration: number;
    completionRate: number;
  };
  longTermMemory: {
    importantDates: { date: string; description: string }[];
    personalGoals: string[];
    workProjects: string[];
    frequentTopics: string[];
  };
}

class ConversationMemory {
  private currentSessionId: string;
  private messages: ConversationMessage[] = [];
  private userContext: UserContext | null = null;

  constructor() {
    this.currentSessionId = this.generateSessionId();
    this.loadUserContext();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // 添加消息到记忆中
  async addMessage(message: Omit<ConversationMessage, 'id' | 'sessionId'>): Promise<void> {
    const fullMessage: ConversationMessage = {
      ...message,
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      sessionId: this.currentSessionId
    };

    this.messages.push(fullMessage);
    
    // 持久化存储到数据库
    await aiDatabase.saveConversationMessage({
      sessionId: fullMessage.sessionId,
      role: fullMessage.role,
      content: fullMessage.content,
      timestamp: fullMessage.timestamp,
      metadata: fullMessage.metadata
    });
    
    // 分析消息内容更新用户上下文
    if (message.role === 'user') {
      await this.analyzeAndUpdateContext(message.content);
    }
  }

  // 获取相关上下文
  async getRelevantContext(query: string, limit: number = 5): Promise<ConversationMessage[]> {
    try {
      if (environmentService.isTauriEnvironment()) {
        const result = await invoke('search_conversation_history', {
          query,
          limit
        });
        return result as ConversationMessage[];
      } else {
        // Web环境下的简单搜索
        return this.messages
          .filter(msg => msg.content.toLowerCase().includes(query.toLowerCase()))
          .slice(-limit);
      }
    } catch (error) {
      console.error('获取相关上下文失败:', error);
      return this.messages.slice(-limit);
    }
  }

  // 获取当前会话的消息历史
  async getCurrentSessionMessages(limit?: number): Promise<ConversationMessage[]> {
    try {
      // 首先从数据库获取历史消息
      const dbMessages = await aiDatabase.getRecentMessages(this.currentSessionId, limit || 50);
      
      // 转换为ConversationMessage格式
      const conversationMessages = dbMessages.map(msg => ({
        id: msg.id?.toString() || `${Date.now()}`,
        sessionId: msg.sessionId,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.timestamp),
        metadata: msg.metadata
      }));
      
      // 更新内存中的消息
      this.messages = conversationMessages;
      
      return conversationMessages;
    } catch (error) {
      console.error('获取当前会话消息失败:', error);
      // 降级到内存中的消息
      const sessionMessages = this.messages.filter(msg => msg.sessionId === this.currentSessionId);
      return limit ? sessionMessages.slice(-limit) : sessionMessages;
    }
  }

  // 获取最近的消息（兼容方法）
  async getRecentMessages(sessionId?: string, limit: number = 10): Promise<ConversationMessage[]> {
    try {
      const targetSessionId = sessionId || this.currentSessionId;
      const dbMessages = await aiDatabase.getRecentMessages(targetSessionId, limit);
      
      return dbMessages.map(msg => ({
        id: msg.id?.toString() || `${Date.now()}`,
        sessionId: msg.sessionId,
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
        timestamp: new Date(msg.timestamp),
        metadata: msg.metadata
      }));
    } catch (error) {
      console.error('获取最近消息失败:', error);
      const sessionMessages = this.messages.filter(msg => 
        msg.sessionId === (sessionId || this.currentSessionId)
      );
      return sessionMessages.slice(-limit);
    }
  }

  // 清除当前会话
  async clearSession(): Promise<void> {
    try {
      // 保存当前会话摘要
      if (this.messages.length > 0) {
        const summary = await this.generateSessionSummary();
        await this.saveSession({
          id: this.currentSessionId,
          startTime: new Date(this.messages[0]?.timestamp || Date.now()),
          endTime: new Date(),
          messageCount: this.messages.length,
          summary,
          topics: Array.from(new Set(this.messages.flatMap(msg => msg.metadata?.topics || [])))
        });
      }
      
      // 清空当前会话
      this.messages = [];
      this.currentSessionId = this.generateSessionId();
    } catch (error) {
      console.error('清除会话失败:', error);
      // 即使保存失败也要清空内存
      this.messages = [];
      this.currentSessionId = this.generateSessionId();
    }
  }

  // 获取用户上下文
  getUserContext(): UserContext | null {
    return this.userContext;
  }

  // 生成对话摘要
  async generateSessionSummary(): Promise<string> {
    const sessionMessages = await this.getCurrentSessionMessages();
    if (sessionMessages.length === 0) return '';

    const topics = new Set<string>();
    const taskCreated = sessionMessages.some((msg: ConversationMessage) => msg.metadata?.taskCreated);
    
    sessionMessages.forEach((msg: ConversationMessage) => {
      msg.metadata?.topics?.forEach(topic => topics.add(topic));
    });

    return `会话包含${sessionMessages.length}条消息，主要话题：${Array.from(topics).join(', ')}${taskCreated ? '，创建了新任务' : ''}`;
  }

  // 开始新会话
  async startNewSession(): Promise<string> {
    // 保存当前会话摘要
    if (this.messages.length > 0) {
      const summary = await this.generateSessionSummary();
      await this.saveSession({
        id: this.currentSessionId,
        startTime: new Date(this.messages[0]?.timestamp || Date.now()),
        endTime: new Date(),
        messageCount: this.messages.length,
        summary,
        topics: Array.from(new Set(this.messages.flatMap(msg => msg.metadata?.topics || [])))
      });
    }

    // 开始新会话
    this.currentSessionId = this.generateSessionId();
    this.messages = [];
    return this.currentSessionId;
  }

  // 加载会话历史
  async loadSessionHistory(sessionId: string): Promise<void> {
    try {
      const messages = await this.getRecentMessages(sessionId, 100);
      this.messages = messages;
      this.currentSessionId = sessionId;
    } catch (error) {
      console.error('加载会话历史失败:', error);
    }
  }

  // 保存会话信息
  private async saveSession(session: ConversationSession): Promise<void> {
    try {
      if (environmentService.isTauriEnvironment()) {
        // 使用用户偏好系统保存会话信息
        await invoke('set_user_preference', { 
          key: `session_${session.id}`, 
          value: JSON.stringify(session),
          user_id: 'default_user'
        });
      } else {
        const stored = localStorage.getItem('conversation_sessions') || '[]';
        const sessions = JSON.parse(stored);
        sessions.push(session);
        localStorage.setItem('conversation_sessions', JSON.stringify(sessions));
      }
    } catch (error) {
      console.error('保存会话失败:', error);
    }
  }

  // 加载用户上下文
  private async loadUserContext(): Promise<void> {
    try {
      if (environmentService.isTauriEnvironment()) {
        const contextData = await invoke('get_user_preference', {
          key: 'user_context',
          user_id: 'default_user'
        });
        this.userContext = contextData ? JSON.parse(contextData as string) : this.getDefaultUserContext();
      } else {
        const stored = localStorage.getItem('user_context');
        this.userContext = stored ? JSON.parse(stored) : this.getDefaultUserContext();
      }
    } catch (error) {
      console.error('加载用户上下文失败:', error);
      this.userContext = this.getDefaultUserContext();
    }
  }

  // 分析消息内容并更新用户上下文
  private async analyzeAndUpdateContext(content: string): Promise<void> {
    if (!this.userContext) return;

    // 简单的关键词分析
    const workKeywords = ['工作', '项目', '会议', '报告', '任务'];
    const personalKeywords = ['家庭', '健康', '学习', '爱好', '旅行'];
    
    const hasWorkContent = workKeywords.some(keyword => content.includes(keyword));
    const hasPersonalContent = personalKeywords.some(keyword => content.includes(keyword));

    // 更新常见话题
    if (hasWorkContent && !this.userContext.longTermMemory.frequentTopics.includes('工作')) {
      this.userContext.longTermMemory.frequentTopics.push('工作');
    }
    if (hasPersonalContent && !this.userContext.longTermMemory.frequentTopics.includes('个人生活')) {
      this.userContext.longTermMemory.frequentTopics.push('个人生活');
    }

    await this.saveUserContext();
  }

  // 保存用户上下文
  private async saveUserContext(): Promise<void> {
    if (!this.userContext) return;

    try {
      if (environmentService.isTauriEnvironment()) {
        await invoke('set_user_preference', {
          key: 'user_context',
          value: JSON.stringify(this.userContext),
          user_id: 'default_user'
        });
      } else {
        localStorage.setItem('user_context', JSON.stringify(this.userContext));
      }
    } catch (error) {
      console.error('保存用户上下文失败:', error);
    }
  }

  // 获取默认用户上下文
  private getDefaultUserContext(): UserContext {
    return {
      preferences: {
        workingHours: { start: '09:00', end: '18:00' },
        preferredTaskDuration: 60,
        communicationStyle: 'friendly',
        reminderFrequency: 'medium'
      },
      patterns: {
        mostActiveHours: [9, 10, 14, 15],
        commonTaskTypes: [],
        averageTaskDuration: 60,
        completionRate: 0.8
      },
      longTermMemory: {
        importantDates: [],
        personalGoals: [],
        workProjects: [],
        frequentTopics: []
      }
    };
  }
}

// 导出单例实例
export const conversationMemory = new ConversationMemory();
export default ConversationMemory;