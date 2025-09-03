// 个性化学习引擎
import { invoke } from '@tauri-apps/api/core';
import { aiDatabase } from '../database/AIDatabase';
import { environmentService } from '../environment/EnvironmentService';
import { conversationMemory, UserContext } from './ConversationMemory';
import { getGlobalAIClient } from './AIClient';
import { serviceLocator } from '../services/ServiceLocator';

export interface UserBehaviorPattern {
  activityType: string;
  frequency: number;
  timeOfDay: number[];
  dayOfWeek: number[];
  duration: number;
  success_rate: number;
  context: string[];
}

export interface PersonalizedSuggestion {
  id: string;
  type: 'task_scheduling' | 'productivity_tip' | 'workflow_optimization' | 'reminder_setting';
  title: string;
  description: string;
  confidence: number;
  reasoning: string;
  actionable: boolean;
  estimatedImpact: 'low' | 'medium' | 'high';
  category: string;
  metadata?: {
    relatedPatterns?: string[];
    timeframe?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
  };
}

export interface LearningInsight {
  insight: string;
  evidence: string[];
  confidence: number;
  actionable_suggestions: string[];
  trend: 'improving' | 'declining' | 'stable';
}

class PersonalizationEngine {
  private behaviorPatterns: Map<string, UserBehaviorPattern> = new Map();
  private learningHistory: LearningInsight[] = [];
  private lastAnalysisTime: Date | null = null;
  private readonly ANALYSIS_INTERVAL = 24 * 60 * 60 * 1000; // 24小时

  constructor() {
    this.initializeFallbackStrategies();
    this.loadBehaviorPatterns();
    this.schedulePeriodicAnalysis();
  }

  /**
   * 初始化降级策略
   */
  private initializeFallbackStrategies(): void {
    // 行为模式保存降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('personalization.saveBehaviorPatterns', {
      name: 'memory-only-patterns',
      description: '使用内存存储行为模式',
      execute: async () => {
        console.log('行为模式保存失败，使用内存存储');
        return Promise.resolve();
      }
    });

    // 学习历史保存降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('personalization.saveLearningHistory', {
      name: 'memory-only-history',
      description: '使用内存存储学习历史',
      execute: async () => {
        console.log('学习历史保存失败，使用内存存储');
        return Promise.resolve();
      }
    });

    // 用户偏好保存降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('personalization.saveUserPreferences', {
      name: 'memory-only-preferences',
      description: '使用内存存储用户偏好',
      execute: async () => {
        console.log('用户偏好保存失败，使用内存存储');
        return Promise.resolve();
      }
    });

    // 行为模式加载降级策略
    serviceLocator.getErrorHandler().registerFallbackStrategy('personalization.loadBehaviorPatterns', {
      name: 'default-patterns',
      description: '使用默认行为模式',
      execute: async () => {
        console.log('行为模式加载失败，使用默认配置');
        this.behaviorPatterns = new Map();
        return Promise.resolve();
      }
    });
  }

  // 记录用户行为
  async recordUserBehavior(activity: {
    type: string;
    timestamp: Date;
    duration?: number;
    success: boolean;
    context?: string[];
  }): Promise<void> {
    try {
      const hour = activity.timestamp.getHours();
      const dayOfWeek = activity.timestamp.getDay();
      const patternKey = activity.type;

      let pattern = this.behaviorPatterns.get(patternKey);
      
      if (!pattern) {
        pattern = {
          activityType: activity.type,
          frequency: 0,
          timeOfDay: [],
          dayOfWeek: [],
          duration: 0,
          success_rate: 0,
          context: []
        };
      }

      // 更新模式数据
      pattern.frequency += 1;
      pattern.timeOfDay.push(hour);
      pattern.dayOfWeek.push(dayOfWeek);
      
      if (activity.duration) {
        pattern.duration = (pattern.duration + activity.duration) / 2; // 平均时长
      }
      
      // 更新成功率
      const totalAttempts = pattern.frequency;
      const successCount = pattern.success_rate * (totalAttempts - 1) + (activity.success ? 1 : 0);
      pattern.success_rate = successCount / totalAttempts;
      
      // 更新上下文
      if (activity.context) {
        pattern.context = [...new Set([...pattern.context, ...activity.context])];
      }

      this.behaviorPatterns.set(patternKey, pattern);
      
      // 使用AIDatabase记录行为
      await aiDatabase.recordUserBehavior({
        userId: 'default_user',
        behaviorType: activity.type,
        behaviorData: {
          activity: activity.type,
          duration: activity.duration,
          success: activity.success,
          context: activity.context
        },
        contextData: activity.context
      });
      
      await this.saveBehaviorPatterns();
      
    } catch (error) {
      console.error('记录用户行为失败:', error);
    }
  }

  // 分析用户模式并生成建议
  async generatePersonalizedSuggestions(): Promise<PersonalizedSuggestion[]> {
    try {
      const userContext = conversationMemory.getUserContext();
      const patterns = Array.from(this.behaviorPatterns.values());
      const recentInsights = this.learningHistory.slice(-5);
      
      // 从数据库获取用户行为统计
      const behaviorStats = await aiDatabase.getUserBehaviorStats('default_user', 30);
      const userPrefs = await aiDatabase.getUserPreferences('default_user');
      
      // 使用AI分析模式并生成建议
      const aiClient = getGlobalAIClient();
      if (!aiClient) {
        return this.generateBasicSuggestions(patterns, behaviorStats);
      }

      const analysisPrompt = `
基于以下用户数据，生成个性化建议：

用户上下文：${JSON.stringify(userContext, null, 2)}

行为模式：${JSON.stringify(patterns, null, 2)}

数据库统计：${JSON.stringify(behaviorStats, null, 2)}

用户偏好：${JSON.stringify(userPrefs, null, 2)}

最近洞察：${JSON.stringify(recentInsights, null, 2)}

请生成3-5个个性化建议，以JSON数组格式返回：
[
  {
    "id": "suggestion_1",
    "type": "task_scheduling|productivity_tip|workflow_optimization|reminder_setting",
    "title": "建议标题",
    "description": "详细描述",
    "confidence": 0.8,
    "reasoning": "基于什么数据得出的建议",
    "actionable": true,
    "estimatedImpact": "high|medium|low",
    "category": "分类",
    "metadata": {
      "relatedPatterns": ["相关模式"],
      "timeframe": "实施时间框架",
      "difficulty": "easy|medium|hard"
    }
  }
]

注意：
- 建议要具体可行
- 基于实际数据模式
- 考虑用户偏好和习惯
- 提供清晰的实施指导
`;

      const response = await aiClient.generateResponse(analysisPrompt);
      
      // 验证响应是否为有效的JSON
      if (!response || response.trim() === '' || response.trim().toLowerCase() === 'none' || response.trim().toLowerCase() === 'null') {
        console.warn('AI返回了无效响应，使用基础建议:', response);
        return this.generateBasicSuggestions(patterns, behaviorStats);
      }
      
      let suggestions;
      try {
        suggestions = JSON.parse(response);
      } catch (parseError: any) {
        console.error('AI响应JSON解析失败:', parseError, '原始响应:', response);
        return this.generateBasicSuggestions(patterns, behaviorStats);
      }
      
      // 验证suggestions是否为数组
      if (!Array.isArray(suggestions)) {
        console.warn('AI返回的建议不是数组格式，使用基础建议:', suggestions);
        return this.generateBasicSuggestions(patterns, behaviorStats);
      }
      
      // 保存生成的建议到数据库
      for (const suggestion of suggestions) {
        await aiDatabase.saveAISuggestion({
          userId: 'default_user',
          suggestionType: suggestion.type,
          title: suggestion.title,
          description: suggestion.description,
          confidenceScore: suggestion.confidence,
          estimatedImpact: suggestion.estimatedImpact,
          status: 'pending',
          metadata: suggestion.metadata
        });
      }
      
      return suggestions.map((s: PersonalizedSuggestion) => ({
        ...s,
        id: s.id || `suggestion_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      }));
      
    } catch (error) {
      console.error('生成个性化建议失败:', error);
      return this.generateBasicSuggestions(Array.from(this.behaviorPatterns.values()));
    }
  }

  // 基础建议生成（不依赖AI）
  private generateBasicSuggestions(patterns: UserBehaviorPattern[], behaviorStats?: any[]): PersonalizedSuggestion[] {
    const suggestions: PersonalizedSuggestion[] = [];
    
    // 分析最活跃的时间段
    const allHours = patterns.flatMap(p => p.timeOfDay);
    const hourCounts = allHours.reduce((acc, hour) => {
      acc[hour] = (acc[hour] || 0) + 1;
      return acc;
    }, {} as Record<number, number>);
    
    const peakHour = Object.entries(hourCounts)
      .sort(([,a], [,b]) => b - a)[0]?.[0];
    
    if (peakHour) {
      suggestions.push({
        id: `peak_time_${Date.now()}`,
        type: 'task_scheduling',
        title: '优化任务安排时间',
        description: `根据您的活动模式，${peakHour}点是您最活跃的时间，建议将重要任务安排在这个时段。`,
        confidence: 0.7,
        reasoning: '基于历史活动时间分析',
        actionable: true,
        estimatedImpact: 'medium',
        category: '时间管理'
      });
    }
    
    // 分析成功率较低的活动
    const lowSuccessPatterns = patterns.filter(p => p.success_rate < 0.6 && p.frequency > 3);
    
    if (lowSuccessPatterns.length > 0) {
      suggestions.push({
        id: `improve_success_${Date.now()}`,
        type: 'workflow_optimization',
        title: '改进任务完成策略',
        description: `您在${lowSuccessPatterns[0].activityType}方面的完成率较低，建议分解任务或调整执行方式。`,
        confidence: 0.6,
        reasoning: '基于任务完成率分析',
        actionable: true,
        estimatedImpact: 'high',
        category: '效率提升'
      });
    }
    
    return suggestions;
  }

  // 学习用户偏好
  async learnUserPreferences(interactions: {
    action: string;
    context: string;
    outcome: 'positive' | 'negative' | 'neutral';
    timestamp: Date;
  }[]): Promise<void> {
    try {
      const userContext = conversationMemory.getUserContext();
      if (!userContext) return;

      // 分析交互模式
      const positiveActions = interactions.filter(i => i.outcome === 'positive');
      const negativeActions = interactions.filter(i => i.outcome === 'negative');
      
      // 更新偏好
      const preferences = userContext.preferences;
      
      // 分析沟通风格偏好
      const formalActions = positiveActions.filter(a => 
        a.context.includes('正式') || a.context.includes('专业')
      );
      const casualActions = positiveActions.filter(a => 
        a.context.includes('随意') || a.context.includes('轻松')
      );
      
      let communicationStyle = 'balanced';
      if (formalActions.length > casualActions.length) {
        communicationStyle = 'formal';
        preferences.communicationStyle = 'formal';
      } else if (casualActions.length > formalActions.length) {
        communicationStyle = 'casual';
        preferences.communicationStyle = 'casual';
      }
      
      // 保存沟通风格偏好到数据库
      await aiDatabase.setUserPreference({
        userId: 'default_user',
        preferenceKey: 'communication_style',
        preferenceValue: communicationStyle,
        preferenceType: 'string',
        category: 'communication'
      });
      
      // 分析提醒频率偏好
      const reminderActions = interactions.filter(i => i.action.includes('提醒'));
      const positiveReminders = reminderActions.filter(i => i.outcome === 'positive');
      const negativeReminders = reminderActions.filter(i => i.outcome === 'negative');
      
      let reminderFrequency = 'medium';
      if (positiveReminders.length > negativeReminders.length * 2) {
        reminderFrequency = 'high';
        preferences.reminderFrequency = 'high';
      } else if (negativeReminders.length > positiveReminders.length) {
        reminderFrequency = 'low';
        preferences.reminderFrequency = 'low';
      }
      
      // 保存提醒频率偏好到数据库
      await aiDatabase.setUserPreference({
        userId: 'default_user',
        preferenceKey: 'reminder_frequency',
        preferenceValue: reminderFrequency,
        preferenceType: 'string',
        category: 'reminders'
      });
      
      await this.saveUserPreferences(userContext);
      
    } catch (error) {
      console.error('学习用户偏好失败:', error);
    }
  }

  // 生成学习洞察
  async generateLearningInsights(): Promise<LearningInsight[]> {
    try {
      const patterns = Array.from(this.behaviorPatterns.values());
      const userContext = conversationMemory.getUserContext();
      
      const insights: LearningInsight[] = [];
      
      // 分析生产力趋势
      const recentPatterns = patterns.filter(p => p.frequency > 5);
      const avgSuccessRate = recentPatterns.reduce((sum, p) => sum + p.success_rate, 0) / recentPatterns.length;
      
      if (avgSuccessRate > 0.8) {
        insights.push({
          insight: '您的任务完成率很高，保持良好的工作习惯',
          evidence: [`平均完成率: ${(avgSuccessRate * 100).toFixed(1)}%`],
          confidence: 0.9,
          actionable_suggestions: ['继续保持当前的工作节奏', '可以考虑承担更具挑战性的任务'],
          trend: 'improving'
        });
      } else if (avgSuccessRate < 0.6) {
        insights.push({
          insight: '任务完成率有待提升，建议优化工作方式',
          evidence: [`平均完成率: ${(avgSuccessRate * 100).toFixed(1)}%`],
          confidence: 0.8,
          actionable_suggestions: ['分解大任务为小任务', '设置更现实的截止日期', '减少同时进行的任务数量'],
          trend: 'declining'
        });
      }
      
      // 分析时间模式
      const allHours = patterns.flatMap(p => p.timeOfDay);
      const hourCounts = allHours.reduce((acc, hour) => {
        acc[hour] = (acc[hour] || 0) + 1;
        return acc;
      }, {} as Record<number, number>);
      
      const peakHours = Object.entries(hourCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3)
        .map(([hour]) => parseInt(hour));
      
      if (peakHours.length > 0) {
        insights.push({
          insight: `您的高效时段主要集中在${peakHours.join('、')}点`,
          evidence: [`活动频率最高的时段: ${peakHours.join('、')}点`],
          confidence: 0.7,
          actionable_suggestions: [
            '将重要任务安排在高效时段',
            '在低效时段安排简单或机械性任务',
            '保护高效时段，避免会议干扰'
          ],
          trend: 'stable'
        });
      }
      
      this.learningHistory.push(...insights);
      
      // 只保留最近50个洞察
      if (this.learningHistory.length > 50) {
        this.learningHistory = this.learningHistory.slice(-50);
      }
      
      await this.saveLearningHistory();
      
      return insights;
      
    } catch (error) {
      console.error('生成学习洞察失败:', error);
      return [];
    }
  }

  // 获取个性化提醒设置
  getPersonalizedReminderSettings(): {
    optimalTimes: number[];
    frequency: 'high' | 'medium' | 'low';
    style: 'gentle' | 'assertive' | 'motivational';
  } {
    const userContext = conversationMemory.getUserContext();
    const patterns = Array.from(this.behaviorPatterns.values());
    
    // 分析最佳提醒时间
    const allHours = patterns.flatMap(p => p.timeOfDay);
    const hourCounts = allHours.reduce((acc, hour) => {
      acc[hour] = (acc[hour] || 0) + 1;
      return acc;
    }, {} as Record<number, number>);
    
    const optimalTimes = Object.entries(hourCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));
    
    return {
      optimalTimes,
      frequency: userContext?.preferences.reminderFrequency || 'medium',
      style: userContext?.preferences.communicationStyle === 'formal' ? 'assertive' : 'gentle'
    };
  }

  // 定期分析
  private schedulePeriodicAnalysis(): void {
    setInterval(async () => {
      if (!this.lastAnalysisTime || 
          Date.now() - this.lastAnalysisTime.getTime() > this.ANALYSIS_INTERVAL) {
        await this.generateLearningInsights();
        this.lastAnalysisTime = new Date();
      }
    }, 60 * 60 * 1000); // 每小时检查一次
  }

  // 保存行为模式
  private async saveBehaviorPatterns(): Promise<void> {
    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        const data = Object.fromEntries(this.behaviorPatterns);
        
        if (environmentService.isTauriEnvironment()) {
          await invoke('save_behavior_patterns', { patterns: data });
        } else {
          localStorage.setItem('behavior_patterns', JSON.stringify(data));
        }
      },
      'personalization.saveBehaviorPatterns',
      {
        retryOptions: {
          maxAttempts: 2,
          baseDelay: 500
        },
        enableFallback: true
      }
    );
  }

  // 加载行为模式
  private async loadBehaviorPatterns(): Promise<void> {
    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        let data: Record<string, UserBehaviorPattern> = {};
        
        if (environmentService.isTauriEnvironment()) {
          data = await invoke('load_behavior_patterns') || {};
        } else {
          const stored = localStorage.getItem('behavior_patterns');
          data = stored ? JSON.parse(stored) : {};
        }
        
        this.behaviorPatterns = new Map(Object.entries(data));
      },
      'personalization.loadBehaviorPatterns',
      {
        retryOptions: {
          maxAttempts: 3,
          baseDelay: 1000
        },
        enableFallback: true
      }
    );
  }

  // 保存学习历史
  private async saveLearningHistory(): Promise<void> {
    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        if (environmentService.isTauriEnvironment()) {
          await invoke('save_learning_history', { history: this.learningHistory });
        } else {
          localStorage.setItem('learning_history', JSON.stringify(this.learningHistory));
        }
      },
      'personalization.saveLearningHistory',
      {
        retryOptions: {
          maxAttempts: 2,
          baseDelay: 500
        },
        enableFallback: true
      }
    );
  }

  // 保存用户偏好
  private async saveUserPreferences(userContext: UserContext): Promise<void> {
    return await serviceLocator.getErrorHandler().executeWithErrorHandling(
      async () => {
        if (environmentService.isTauriEnvironment()) {
          await invoke('save_user_context', { context: userContext });
        } else {
          localStorage.setItem('user_context', JSON.stringify(userContext));
        }
      },
      'personalization.saveUserPreferences',
      {
        retryOptions: {
          maxAttempts: 2,
          baseDelay: 500
        },
        enableFallback: true
      }
    );
  }

  // 获取行为模式统计
  getBehaviorStatistics(): {
    totalActivities: number;
    averageSuccessRate: number;
    mostCommonActivity: string;
    peakHours: number[];
  } {
    const patterns = Array.from(this.behaviorPatterns.values());
    const totalActivities = patterns.reduce((sum, p) => sum + p.frequency, 0);
    const averageSuccessRate = patterns.reduce((sum, p) => sum + p.success_rate, 0) / patterns.length;
    
    const mostCommonPattern = patterns.sort((a, b) => b.frequency - a.frequency)[0];
    const mostCommonActivity = mostCommonPattern?.activityType || '无';
    
    const allHours = patterns.flatMap(p => p.timeOfDay);
    const hourCounts = allHours.reduce((acc, hour) => {
      acc[hour] = (acc[hour] || 0) + 1;
      return acc;
    }, {} as Record<number, number>);
    
    const peakHours = Object.entries(hourCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));
    
    return {
      totalActivities,
      averageSuccessRate: isNaN(averageSuccessRate) ? 0 : averageSuccessRate,
      mostCommonActivity,
      peakHours
    };
  }
}

// 导出单例实例
export const personalizationEngine = new PersonalizationEngine();
export default PersonalizationEngine;