// AI分析协调器 - 整合所有AI功能模块
import { nlpProcessor, ParsedTaskInfo } from './NaturalLanguageProcessor';
import { taskScheduler, SchedulingResult } from './TaskScheduler';
import { preferenceManager } from './PreferenceManager';
import { Task } from '../../types/Task';

export interface AIAnalysisResult {
  parsedTask: ParsedTaskInfo;
  schedulingSuggestion: SchedulingResult;
  personalizedTips: string[];
  confidenceScore: number;
  alternativeOptions?: {
    timeSlots: Date[];
    priorityAdjustments: string[];
    durationEstimates: number[];
  };
}

export interface TaskOptimizationSuggestion {
  type: 'time' | 'priority' | 'breakdown' | 'sequence';
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  actionRequired: boolean;
}

export class AIAnalyzer {
  /**
   * 分析自然语言输入并提供智能建议
   */
  async analyzeTaskInput(input: string, existingTasks: Task[]): Promise<AIAnalysisResult> {
    try {
      // 1. 自然语言解析
      const parsedTask = nlpProcessor.parse(input);
      
      // 2. 任务调度分析
      const taskForScheduling = this.convertToTaskFormat(parsedTask);
      const schedulingSuggestion = taskScheduler.scheduleTask(taskForScheduling, existingTasks);
      
      // 3. 个性化建议
      const personalizedTips = preferenceManager.getTaskSuggestions(taskForScheduling);
      
      // 4. 计算置信度
      const confidenceScore = this.calculateConfidenceScore(parsedTask, schedulingSuggestion);
      
      // 5. 生成替代选项
      const alternativeOptions = this.generateAlternativeOptions(parsedTask, existingTasks);
      
      return {
        parsedTask,
        schedulingSuggestion,
        personalizedTips,
        confidenceScore,
        alternativeOptions
      };
      
    } catch (error) {
      console.error('AI分析失败:', error);
      return this.getFallbackAnalysis(input);
    }
  }

  /**
   * 分析现有任务并提供优化建议
   */
  analyzeTaskOptimization(tasks: Task[]): TaskOptimizationSuggestion[] {
    const suggestions: TaskOptimizationSuggestion[] = [];
    
    // 1. 时间冲突检测
    const conflicts = this.detectTimeConflicts(tasks);
    if (conflicts.length > 0) {
      suggestions.push({
        type: 'time',
        title: '发现时间冲突',
        description: `有 ${conflicts.length} 个任务存在时间冲突，建议重新安排`,
        impact: 'high',
        actionRequired: true
      });
    }
    
    // 2. 优先级分析
    const priorityIssues = this.analyzePriorityDistribution(tasks);
    if (priorityIssues) {
      suggestions.push(priorityIssues);
    }
    
    // 3. 任务分解建议
    const breakdownSuggestions = this.suggestTaskBreakdown(tasks);
    suggestions.push(...breakdownSuggestions);
    
    // 4. 任务序列优化
    const sequenceOptimization = this.optimizeTaskSequence(tasks);
    if (sequenceOptimization) {
      suggestions.push(sequenceOptimization);
    }
    
    // 5. 基于历史数据的建议
    const historicalSuggestions = this.getHistoricalInsights(tasks);
    suggestions.push(...historicalSuggestions);
    
    return suggestions.sort((a, b) => {
      const impactWeight = { high: 3, medium: 2, low: 1 };
      return impactWeight[b.impact] - impactWeight[a.impact];
    });
  }

  /**
   * 智能插入紧急任务
   */
  async insertUrgentTask(urgentTask: Partial<Task>, existingTasks: Task[]): Promise<SchedulingResult> {
    // 使用任务调度器的紧急插入功能
    const result = taskScheduler.insertUrgentTask(urgentTask, existingTasks);
    
    // 添加个性化建议
    const personalizedTips = preferenceManager.getTaskSuggestions(urgentTask);
    result.suggestions = [...(result.suggestions || []), ...personalizedTips];
    
    return result;
  }

  /**
   * 学习用户行为模式
   */
  learnFromUserBehavior(completedTask: Task, actualDuration: number, userSatisfaction: number) {
    const completionData = {
      taskId: completedTask.id,
      title: completedTask.title,
      tags: (completedTask as any).tags || [],
      scheduledTime: new Date((completedTask as any).scheduled_time || completedTask.createdAt),
      actualStartTime: new Date(), // 实际应该从任务开始时记录
      actualEndTime: new Date(),
      estimatedDuration: (completedTask as any).estimated_time || completedTask.estimatedTime || 1,
      actualDuration,
      completionQuality: userSatisfaction > 4 ? 'excellent' : userSatisfaction > 2 ? 'good' : 'poor' as 'excellent' | 'good' | 'poor',
      userSatisfaction
    };
    
    preferenceManager.recordTaskCompletion(completionData);
  }

  /**
   * 获取智能提醒建议
   */
  getSmartReminders(tasks: Task[]): Array<{
    task: Task;
    reminderTime: Date;
    message: string;
    priority: 'low' | 'medium' | 'high';
  }> {
    const reminders: Array<{
      task: Task;
      reminderTime: Date;
      message: string;
      priority: 'low' | 'medium' | 'high';
    }> = [];
    
    const now = new Date();
    const preferences = preferenceManager.getPreferences();
    
    tasks.forEach(task => {
      if (task.status === 'completed') return;
      
      const taskDate = new Date(task.dueDate || (task as any).scheduled_time || task.createdAt);
      const timeDiff = taskDate.getTime() - now.getTime();
      const hoursUntilDue = timeDiff / (1000 * 60 * 60);
      
      // 基于优先级和时间距离生成提醒
      if (hoursUntilDue > 0 && hoursUntilDue <= 24) {
        let reminderPriority: 'low' | 'medium' | 'high' = 'medium';
        let message = `任务"${task.title}"即将到期`;
        
        const isHighPriority = typeof task.priority === 'number' ? task.priority === 3 : task.priority === 'high';
        if (isHighPriority && hoursUntilDue <= 2) {
          reminderPriority = 'high';
          message = `紧急：任务"${task.title}"将在${Math.round(hoursUntilDue)}小时内到期！`;
        } else if (hoursUntilDue <= 1) {
          reminderPriority = 'high';
          message = `任务"${task.title}"将在1小时内到期`;
        }
        
        // 计算提醒时间
        const reminderMinutes = preferences.notificationPreferences.reminderMinutes[0] || 15;
        const reminderTime = new Date(taskDate.getTime() - reminderMinutes * 60 * 1000);
        
        if (reminderTime > now) {
          reminders.push({
            task,
            reminderTime,
            message,
            priority: reminderPriority
          });
        }
      }
    });
    
    return reminders.sort((a, b) => a.reminderTime.getTime() - b.reminderTime.getTime());
  }

  /**
   * 智能工作负载分析
   */
  analyzeWorkload(tasks: Task[]): {
    currentLoad: 'light' | 'moderate' | 'heavy' | 'overloaded';
    weeklyTrend: number[];
    burnoutRisk: number;
    recommendations: string[];
  } {
    const now = new Date();
    const weekTasks = tasks.filter(task => {
      const taskDate = new Date(task.createdAt);
      const daysDiff = (now.getTime() - taskDate.getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff <= 7;
    });

    // 计算当前工作负载
    const totalHours = weekTasks.reduce((sum, task) => {
      return sum + ((task as any).estimated_time || (task as any).estimated_duration || 1);
    }, 0);

    let currentLoad: 'light' | 'moderate' | 'heavy' | 'overloaded';
    if (totalHours < 20) currentLoad = 'light';
    else if (totalHours < 40) currentLoad = 'moderate';
    else if (totalHours < 60) currentLoad = 'heavy';
    else currentLoad = 'overloaded';

    // 生成每日趋势
    const weeklyTrend: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(now.getDate() - i);
      const dayStr = date.toISOString().split('T')[0];
      
      const dayTasks = tasks.filter(task => {
        const taskDate = new Date(task.createdAt).toISOString().split('T')[0];
        return taskDate === dayStr;
      });
      
      const dayHours = dayTasks.reduce((sum, task) => {
        return sum + ((task as any).estimated_time || 1);
      }, 0);
      
      weeklyTrend.push(dayHours);
    }

    // 计算倦怠风险
    const highPriorityTasks = tasks.filter(task => 
      typeof task.priority === 'number' ? task.priority === 3 : task.priority === 'high'
    ).length;
    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate) return false;
      return new Date(task.dueDate) < now && task.status !== 'completed';
    }).length;

    const burnoutRisk = Math.min(100, 
      (totalHours / 60 * 40) + 
      (highPriorityTasks * 5) + 
      (overdueTasks * 10)
    );

    // 生成建议
    const recommendations: string[] = [];
    if (currentLoad === 'overloaded') {
      recommendations.push('工作负载过重，建议延期或委托部分任务');
      recommendations.push('考虑将大任务分解为小任务');
    } else if (currentLoad === 'heavy') {
      recommendations.push('工作负载较重，注意合理安排休息时间');
    } else if (currentLoad === 'light') {
      recommendations.push('当前负载较轻，可以考虑承担更多任务');
    }

    if (burnoutRisk > 70) {
      recommendations.push('倦怠风险较高，建议适当减少工作强度');
    }

    return {
      currentLoad,
      weeklyTrend,
      burnoutRisk,
      recommendations
    };
  }

  /**
   * 智能时间块分析
   */
  analyzeTimeBlocks(tasks: Task[]): {
    optimalBlocks: Array<{
      startTime: string;
      duration: number;
      taskType: string;
      efficiency: number;
    }>;
    fragmentedTime: number;
    suggestions: string[];
  } {
    const preferences = preferenceManager.getPreferences();
    const productiveHours = preferences.learnedPatterns.mostProductiveHours;
    
    // 分析最优时间块
    const optimalBlocks = productiveHours.map(hour => ({
      startTime: `${hour}:00`,
      duration: 2, // 2小时块
      taskType: hour < 12 ? '创造性工作' : hour < 16 ? '会议沟通' : '整理总结',
      efficiency: hour >= 9 && hour <= 11 ? 95 : hour >= 14 && hour <= 16 ? 85 : 75
    }));

    // 计算碎片化时间
    const scheduledTasks = tasks.filter(task => (task as any).scheduled_time);
    let fragmentedTime = 0;
    
    for (let i = 0; i < scheduledTasks.length - 1; i++) {
      const current = new Date((scheduledTasks[i] as any).scheduled_time);
      const next = new Date((scheduledTasks[i + 1] as any).scheduled_time);
      const gap = (next.getTime() - current.getTime()) / (1000 * 60); // 分钟
      
      if (gap > 15 && gap < 60) {
        fragmentedTime += gap;
      }
    }

    // 生成建议
    const suggestions: string[] = [];
    if (fragmentedTime > 120) {
      suggestions.push(`发现${Math.round(fragmentedTime)}分钟碎片时间，可用于处理小任务`);
    }
    
    if (optimalBlocks.length > 0) {
      suggestions.push(`在${optimalBlocks[0].startTime}安排重要任务，效率最高`);
    }

    return {
      optimalBlocks,
      fragmentedTime,
      suggestions
    };
  }

  /**
   * 获取每日智能总结
   */
  getDailySummary(tasks: Task[]): {
    completedTasks: number;
    pendingTasks: number;
    productivity: number;
    insights: string[];
    tomorrowSuggestions: string[];
    workloadAnalysis: ReturnType<AIAnalyzer['analyzeWorkload']>;
    timeBlockAnalysis: ReturnType<AIAnalyzer['analyzeTimeBlocks']>;
  } {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    const todayTasks = tasks.filter(task => {
      const taskDate = new Date(task.createdAt).toISOString().split('T')[0];
      return taskDate === todayStr;
    });
    
    const completedTasks = todayTasks.filter(task => task.status === 'completed').length;
    const pendingTasks = todayTasks.filter(task => task.status !== 'completed').length;
    
    // 计算生产力分数
    const totalTasks = todayTasks.length;
    const productivity = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // 获取工作负载和时间块分析
    const workloadAnalysis = this.analyzeWorkload(tasks);
    const timeBlockAnalysis = this.analyzeTimeBlocks(tasks);
    
    // 生成洞察
    const insights: string[] = [];
    if (productivity >= 80) {
      insights.push('今天的完成率很高，保持这个节奏！');
    } else if (productivity >= 50) {
      insights.push('今天完成了一半以上的任务，还有提升空间');
    } else {
      insights.push('今天的任务完成率较低，明天可以调整计划');
    }
    
    if (pendingTasks > 0) {
      insights.push(`还有 ${pendingTasks} 个任务待完成`);
    }

    // 添加工作负载洞察
    if (workloadAnalysis.currentLoad === 'overloaded') {
      insights.push('⚠️ 当前工作负载过重，注意休息');
    } else if (workloadAnalysis.burnoutRisk > 70) {
      insights.push('⚠️ 倦怠风险较高，建议适当调整');
    }

    // 添加时间管理洞察
    if (timeBlockAnalysis.fragmentedTime > 60) {
      insights.push(`💡 发现${Math.round(timeBlockAnalysis.fragmentedTime)}分钟碎片时间可利用`);
    }
    
    // 明天的建议
    const tomorrowSuggestions: string[] = [];
    if (pendingTasks > 0) {
      tomorrowSuggestions.push('优先处理今天未完成的任务');
    }
    
    const preferences = preferenceManager.getPreferences();
    const productiveHours = preferences.learnedPatterns.mostProductiveHours;
    if (productiveHours.length > 0) {
      tomorrowSuggestions.push(`在 ${productiveHours.join('点、')}点 安排重要任务`);
    }

    // 添加工作负载建议
    tomorrowSuggestions.push(...workloadAnalysis.recommendations);
    
    // 添加时间块建议
    tomorrowSuggestions.push(...timeBlockAnalysis.suggestions);
    
    return {
      completedTasks,
      pendingTasks,
      productivity,
      insights,
      tomorrowSuggestions,
      workloadAnalysis,
      timeBlockAnalysis
    };
  }

  // 私有辅助方法

  private convertToTaskFormat(parsedTask: ParsedTaskInfo): Partial<Task> {
    return {
      title: parsedTask.title,
      description: parsedTask.description,
      priority: typeof parsedTask.priority === 'string' 
        ? parsedTask.priority as 'low' | 'medium' | 'high'
        : parsedTask.priority === 1 ? 'low' : parsedTask.priority === 2 ? 'medium' : 'high',
      estimatedTime: parsedTask.estimatedTime,
      dueDate: parsedTask.dueDate,
      tags: parsedTask.tags
    };
  }

  private calculateConfidenceScore(parsedTask: ParsedTaskInfo, scheduling: SchedulingResult): number {
    let score = 50; // 基础分数
    
    // 解析质量评分
    if (parsedTask.title && parsedTask.title.length > 3) score += 20;
    if (parsedTask.dueDate) score += 15;
    if (parsedTask.estimatedTime) score += 10;
    if (parsedTask.priority !== 'medium') score += 5; // 明确指定优先级
    
    // 调度成功评分
    if (scheduling.success) score += 20;
    else score -= 10;
    
    return Math.max(0, Math.min(100, score));
  }

  private generateAlternativeOptions(parsedTask: ParsedTaskInfo, existingTasks: Task[]) {
    const now = new Date();
    const timeSlots: Date[] = [];
    
    // 生成接下来3天的可选时间段
    for (let i = 0; i < 3; i++) {
      const date = new Date(now);
      date.setDate(now.getDate() + i);
      date.setHours(9, 0, 0, 0); // 上午9点
      timeSlots.push(new Date(date));
      
      date.setHours(14, 0, 0, 0); // 下午2点
      timeSlots.push(new Date(date));
    }
    
    return {
      timeSlots,
      priorityAdjustments: ['提高优先级', '降低优先级', '保持当前优先级'],
      durationEstimates: [0.5, 1, 1.5, 2, 3].filter(d => d !== parsedTask.estimatedTime)
    };
  }

  private getFallbackAnalysis(input: string): AIAnalysisResult {
    return {
      parsedTask: {
        title: input.substring(0, 50),
        priority: 'medium',
        estimatedTime: 1
      },
      schedulingSuggestion: {
        success: false,
        suggestions: ['AI分析暂时不可用，请手动安排任务']
      },
      personalizedTips: ['建议设置明确的截止日期', '考虑任务的优先级'],
      confidenceScore: 30
    };
  }

  private detectTimeConflicts(tasks: Task[]): Task[] {
    const conflicts: Task[] = [];
    
    for (let i = 0; i < tasks.length; i++) {
      for (let j = i + 1; j < tasks.length; j++) {
        const task1 = tasks[i];
        const task2 = tasks[j];
        
        if (this.tasksOverlap(task1, task2)) {
          if (!conflicts.includes(task1)) conflicts.push(task1);
          if (!conflicts.includes(task2)) conflicts.push(task2);
        }
      }
    }
    
    return conflicts;
  }

  private tasksOverlap(task1: Task, task2: Task): boolean {
    if (!(task1 as any).scheduled_time || !(task2 as any).scheduled_time) return false;
    
    const start1 = new Date((task1 as any).scheduled_time);
    const end1 = new Date(start1.getTime() + ((task1 as any).estimated_time || (task1 as any).estimated_duration || 1) * 60 * 60 * 1000);
    
    const start2 = new Date((task2 as any).scheduled_time);
    const end2 = new Date(start2.getTime() + ((task2 as any).estimated_time || (task2 as any).estimated_duration || 1) * 60 * 60 * 1000);
    
    return start1 < end2 && start2 < end1;
  }

  private analyzePriorityDistribution(tasks: Task[]): TaskOptimizationSuggestion | null {
    const priorityCounts = {
      high: tasks.filter(t => (typeof t.priority === 'number' ? t.priority === 3 : (t.priority as string) === 'high')).length,
      medium: tasks.filter(t => (typeof t.priority === 'number' ? t.priority === 2 : (t.priority as string) === 'medium')).length,
      low: tasks.filter(t => (typeof t.priority === 'number' ? t.priority === 1 : (t.priority as string) === 'low')).length
    };
    
    const total = tasks.length;
    if (total === 0) return null;
    
    const highRatio = priorityCounts.high / total;
    
    if (highRatio > 0.6) {
      return {
        type: 'priority',
        title: '高优先级任务过多',
        description: `${Math.round(highRatio * 100)}% 的任务都是高优先级，建议重新评估优先级分配`,
        impact: 'medium',
        actionRequired: true
      };
    }
    
    return null;
  }

  private suggestTaskBreakdown(tasks: Task[]): TaskOptimizationSuggestion[] {
    const suggestions: TaskOptimizationSuggestion[] = [];
    
    const longTasks = tasks.filter(task => ((task as any).estimated_time || (task as any).estimated_duration || 0) > 4);
    
    if (longTasks.length > 0) {
      suggestions.push({
        type: 'breakdown',
        title: '建议分解长任务',
        description: `有 ${longTasks.length} 个任务预计超过4小时，建议分解为小任务`,
        impact: 'medium',
        actionRequired: false
      });
    }
    
    return suggestions;
  }

  private optimizeTaskSequence(tasks: Task[]): TaskOptimizationSuggestion | null {
    const preferences = preferenceManager.getPreferences();
    const sequences = preferences.learnedPatterns.frequentTaskSequences;
    
    if (sequences.length > 0) {
      return {
        type: 'sequence',
        title: '优化任务顺序',
        description: `基于历史数据，建议将相关任务安排在一起执行`,
        impact: 'low',
        actionRequired: false
      };
    }
    
    return null;
  }

  private getHistoricalInsights(tasks: Task[]): TaskOptimizationSuggestion[] {
    const suggestions: TaskOptimizationSuggestion[] = [];
    const stats = preferenceManager.getLearningStats();
    
    if (stats.commonProcrastinationTriggers.length > 0) {
      suggestions.push({
        type: 'time',
        title: '注意拖延风险',
        description: `根据历史数据，${stats.commonProcrastinationTriggers.join('、')} 容易导致拖延`,
        impact: 'medium',
        actionRequired: false
      });
    }
    
    return suggestions;
  }
}

// 导出单例实例
export const aiAnalyzer = new AIAnalyzer();