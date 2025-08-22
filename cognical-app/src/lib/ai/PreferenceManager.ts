// 个人偏好管理器 - 学习和管理用户的任务偏好
import { Task } from '../../types/Task';
import { LocalStorage } from '../storage';

export interface UserPreferences {
  // 工作时间偏好
  workingHours: {
    start: string;
    end: string;
    preferredBreaks: string[];
  };
  
  // 任务类型偏好
  taskTypePreferences: {
    [taskType: string]: {
      preferredTime: 'morning' | 'afternoon' | 'evening';
      averageCompletionTime: number;
      successRate: number;
    };
  };
  
  // 工作模式偏好
  workingStyle: {
    prefersContinuousWork: boolean;
    maxContinuousHours: number;
    preferredBreakDuration: number;
    multitaskingTolerance: 'low' | 'medium' | 'high';
  };
  
  // 通知偏好
  notificationPreferences: {
    reminderMinutes: number[];
    quietHours: { start: string; end: string };
    urgentTasksOnly: boolean;
  };
  
  // 学习到的模式
  learnedPatterns: {
    mostProductiveHours: number[];
    commonTaskDurations: { [taskType: string]: number };
    frequentTaskSequences: string[][];
    procrastinationTriggers: string[];
  };
}

export interface TaskCompletionData {
  taskId: number;
  title: string;
  tags: string[];
  scheduledTime: Date;
  actualStartTime: Date;
  actualEndTime: Date;
  estimatedDuration: number;
  actualDuration: number;
  completionQuality: 'poor' | 'good' | 'excellent';
  userSatisfaction: number; // 1-5
}

export class PreferenceManager {
  private preferences: UserPreferences;
  private completionHistory: TaskCompletionData[] = [];
  private readonly STORAGE_KEY = 'user_preferences';
  private readonly HISTORY_KEY = 'completion_history';

  constructor() {
    this.preferences = this.loadPreferences();
    this.completionHistory = this.loadCompletionHistory();
  }

  /**
   * 加载用户偏好
   */
  private loadPreferences(): UserPreferences {
    const saved = LocalStorage.loadSettings();
    return {
      workingHours: {
        start: saved.workingHours?.start || '09:00',
        end: saved.workingHours?.end || '18:00',
        preferredBreaks: ['12:00', '15:00']
      },
      taskTypePreferences: {},
      workingStyle: {
        prefersContinuousWork: true,
        maxContinuousHours: 3,
        preferredBreakDuration: 15,
        multitaskingTolerance: 'medium'
      },
      notificationPreferences: {
        reminderMinutes: [15, 5],
        quietHours: { start: '22:00', end: '08:00' },
        urgentTasksOnly: false
      },
      learnedPatterns: {
        mostProductiveHours: [9, 10, 14, 15],
        commonTaskDurations: {},
        frequentTaskSequences: [],
        procrastinationTriggers: []
      }
    };
  }

  /**
   * 加载完成历史
   */
  private loadCompletionHistory(): TaskCompletionData[] {
    try {
      const saved = localStorage.getItem(this.HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  /**
   * 保存偏好设置
   */
  private savePreferences() {
    LocalStorage.saveSettings({
      ...LocalStorage.loadSettings(),
      workingHours: this.preferences.workingHours,
      userPreferences: this.preferences
    });
  }

  /**
   * 保存完成历史
   */
  private saveCompletionHistory() {
    try {
      localStorage.setItem(this.HISTORY_KEY, JSON.stringify(this.completionHistory));
    } catch (error) {
      console.error('保存完成历史失败:', error);
    }
  }

  /**
   * 记录任务完成数据
   */
  recordTaskCompletion(completionData: TaskCompletionData) {
    this.completionHistory.push(completionData);
    
    // 保持历史记录在合理范围内
    if (this.completionHistory.length > 1000) {
      this.completionHistory = this.completionHistory.slice(-800);
    }
    
    this.saveCompletionHistory();
    this.updateLearnedPatterns();
  }

  /**
   * 更新学习到的模式
   */
  private updateLearnedPatterns() {
    this.updateProductiveHours();
    this.updateTaskDurations();
    this.updateTaskSequences();
    this.updateProcrastinationTriggers();
    this.savePreferences();
  }

  /**
   * 更新最高效工作时间
   */
  private updateProductiveHours() {
    const hourlyPerformance: { [hour: number]: { total: number; count: number } } = {};
    
    this.completionHistory.forEach(completion => {
      const hour = completion.actualStartTime.getHours();
      const performance = this.calculateTaskPerformance(completion);
      
      if (!hourlyPerformance[hour]) {
        hourlyPerformance[hour] = { total: 0, count: 0 };
      }
      
      hourlyPerformance[hour].total += performance;
      hourlyPerformance[hour].count += 1;
    });
    
    // 计算平均表现并排序
    const averagePerformance = Object.entries(hourlyPerformance)
      .map(([hour, data]) => ({
        hour: parseInt(hour),
        avgPerformance: data.total / data.count
      }))
      .sort((a, b) => b.avgPerformance - a.avgPerformance)
      .slice(0, 4)
      .map(item => item.hour);
    
    this.preferences.learnedPatterns.mostProductiveHours = averagePerformance;
  }

  /**
   * 更新常见任务时长
   */
  private updateTaskDurations() {
    const taskDurations: { [type: string]: number[] } = {};
    
    this.completionHistory.forEach(completion => {
      completion.tags.forEach(tag => {
        if (!taskDurations[tag]) {
          taskDurations[tag] = [];
        }
        taskDurations[tag].push(completion.actualDuration);
      });
    });
    
    // 计算每种任务类型的平均时长
    Object.entries(taskDurations).forEach(([type, durations]) => {
      const avgDuration = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      this.preferences.learnedPatterns.commonTaskDurations[type] = avgDuration;
    });
  }

  /**
   * 更新频繁任务序列
   */
  private updateTaskSequences() {
    // 简化实现：找出经常连续完成的任务类型
    const sequences: string[][] = [];
    
    for (let i = 0; i < this.completionHistory.length - 1; i++) {
      const current = this.completionHistory[i];
      const next = this.completionHistory[i + 1];
      
      // 如果两个任务在2小时内完成，认为是序列
      const timeDiff = next.actualStartTime.getTime() - current.actualEndTime.getTime();
      if (timeDiff < 2 * 60 * 60 * 1000) {
        sequences.push([current.tags[0] || 'unknown', next.tags[0] || 'unknown']);
      }
    }
    
    // 统计最频繁的序列
    const sequenceCount: { [key: string]: number } = {};
    sequences.forEach((seq: string[]) => {
      const key = seq.join(' -> ');
      sequenceCount[key] = (sequenceCount[key] || 0) + 1;
    });
    
    this.preferences.learnedPatterns.frequentTaskSequences = Object.entries(sequenceCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([seq]) => seq.split(' -> '));
  }

  /**
   * 更新拖延触发因素
   */
  private updateProcrastinationTriggers() {
    const triggers: string[] = [];
    
    this.completionHistory.forEach(completion => {
      const delay = completion.actualStartTime.getTime() - completion.scheduledTime.getTime();
      const delayHours = delay / (1000 * 60 * 60);
      
      // 如果延迟超过1小时，分析可能的触发因素
      if (delayHours > 1) {
        const hour = completion.scheduledTime.getHours();
        const dayOfWeek = completion.scheduledTime.getDay();
        
        if (hour < 9) triggers.push('早晨时间');
        if (hour > 17) triggers.push('晚间时间');
        if (dayOfWeek === 1) triggers.push('周一');
        if (dayOfWeek === 5) triggers.push('周五');
        
        completion.tags.forEach((tag: string) => {
          if (['学习', '文档', '报告'].includes(tag)) {
            triggers.push(`${tag}类任务`);
          }
        });
      }
    });
    
    // 统计最常见的触发因素
    const triggerCount: { [key: string]: number } = {};
    triggers.forEach((trigger: string) => {
      triggerCount[trigger] = (triggerCount[trigger] || 0) + 1;
    });
    
    this.preferences.learnedPatterns.procrastinationTriggers = Object.entries(triggerCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([trigger]) => trigger);
  }

  /**
   * 计算任务表现分数
   */
  private calculateTaskPerformance(completion: TaskCompletionData): number {
    let score = 0;
    
    // 按时完成加分
    const delay = completion.actualStartTime.getTime() - completion.scheduledTime.getTime();
    if (delay <= 0) score += 30;
    else if (delay <= 30 * 60 * 1000) score += 20; // 30分钟内
    else if (delay <= 60 * 60 * 1000) score += 10; // 1小时内
    
    // 时间估算准确性加分
    const timeAccuracy = 1 - Math.abs(completion.actualDuration - completion.estimatedDuration) / completion.estimatedDuration;
    score += timeAccuracy * 30;
    
    // 完成质量加分
    const qualityScore = {
      'poor': 0,
      'good': 20,
      'excellent': 40
    };
    score += qualityScore[completion.completionQuality];
    
    // 用户满意度加分
    score += completion.userSatisfaction * 4;
    
    return Math.max(0, Math.min(100, score));
  }

  /**
   * 获取任务建议
   */
  getTaskSuggestions(task: Partial<Task>): string[] {
    const suggestions: string[] = [];
    const taskTags: string[] = (task as any).tags || [];
    
    // 基于最高效时间的建议
    const productiveHours = this.preferences.learnedPatterns.mostProductiveHours;
    if (productiveHours.length > 0) {
      suggestions.push(`建议在 ${productiveHours.join('点、')}点 等高效时段安排此任务`);
    }
    
    // 基于任务类型的时长建议
    const relevantDurations = taskTags
      .map(tag => this.preferences.learnedPatterns.commonTaskDurations[tag])
      .filter(duration => duration !== undefined);
    
    if (relevantDurations.length > 0) {
      const avgDuration = relevantDurations.reduce((sum, d) => sum + d, 0) / relevantDurations.length;
      suggestions.push(`根据历史数据，此类任务通常需要 ${avgDuration.toFixed(1)} 小时`);
    }
    
    // 基于拖延触发因素的建议
    const triggers = this.preferences.learnedPatterns.procrastinationTriggers;
    const hasRiskyFactors = triggers.some(trigger => 
      taskTags.some(tag => trigger.includes(tag)) ||
      (task.dueDate && this.isRiskyTime(new Date(task.dueDate), trigger))
    );
    
    if (hasRiskyFactors) {
      suggestions.push('此任务可能容易拖延，建议设置多个提醒或分解为小任务');
    }
    
    // 基于任务序列的建议
    const sequences = this.preferences.learnedPatterns.frequentTaskSequences;
    const matchingSequences = sequences.filter(seq => 
      taskTags.some(tag => seq.includes(tag))
    );
    
    if (matchingSequences.length > 0) {
      suggestions.push(`建议与 ${matchingSequences[0].join('、')} 类任务一起安排`);
    }
    
    return suggestions;
  }

  /**
   * 检查是否为风险时间
   */
  private isRiskyTime(date: Date, trigger: string): boolean {
    const hour = date.getHours();
    const dayOfWeek = date.getDay();
    
    if (trigger === '早晨时间' && hour < 9) return true;
    if (trigger === '晚间时间' && hour > 17) return true;
    if (trigger === '周一' && dayOfWeek === 1) return true;
    if (trigger === '周五' && dayOfWeek === 5) return true;
    
    return false;
  }

  /**
   * 更新偏好设置
   */
  updatePreferences(updates: Partial<UserPreferences>) {
    this.preferences = { ...this.preferences, ...updates };
    this.savePreferences();
  }

  /**
   * 获取当前偏好
   */
  getPreferences(): UserPreferences {
    return { ...this.preferences };
  }

  /**
   * 获取学习统计
   */
  getLearningStats() {
    return {
      totalTasksCompleted: this.completionHistory.length,
      averageTaskPerformance: this.completionHistory.length > 0 
        ? this.completionHistory.reduce((sum, task) => sum + this.calculateTaskPerformance(task), 0) / this.completionHistory.length
        : 0,
      mostProductiveHours: this.preferences.learnedPatterns.mostProductiveHours,
      commonProcrastinationTriggers: this.preferences.learnedPatterns.procrastinationTriggers,
      taskTypeInsights: Object.entries(this.preferences.learnedPatterns.commonTaskDurations)
        .map(([type, duration]) => ({ type, averageDuration: duration }))
    };
  }
}

// 导出单例实例
export const preferenceManager = new PreferenceManager();