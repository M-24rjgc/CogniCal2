// 智能任务调度器 - 基于优先级、时间约束和个人偏好安排任务
import { Task } from '../../types/Task';

export interface ScheduleSlot {
  startTime: Date;
  endTime: Date;
  available: boolean;
  task?: Task;
}

export interface SchedulingPreferences {
  workingHours: {
    start: string; // "09:00"
    end: string;   // "18:00"
  };
  breakDuration: number; // 分钟
  maxContinuousWork: number; // 小时
  preferredTaskTypes: {
    morning: string[];
    afternoon: string[];
    evening: string[];
  };
}

export interface SchedulingResult {
  success: boolean;
  scheduledTime?: Date;
  conflicts?: Task[];
  suggestions?: string[];
  adjustedTasks?: Task[];
}

export class TaskScheduler {
  private preferences: SchedulingPreferences;

  constructor(preferences?: Partial<SchedulingPreferences>) {
    this.preferences = {
      workingHours: {
        start: '09:00',
        end: '18:00'
      },
      breakDuration: 15,
      maxContinuousWork: 3,
      preferredTaskTypes: {
        morning: ['学习', '创作', '重要会议'],
        afternoon: ['会议', '沟通', '协作'],
        evening: ['整理', '总结', '规划']
      },
      ...preferences
    };
  }

  /**
   * 为新任务安排最佳时间
   */
  scheduleTask(newTask: Partial<Task>, existingTasks: Task[]): SchedulingResult {
    const result: SchedulingResult = {
      success: false,
      suggestions: []
    };

    try {
      // 1. 分析任务特征
      const taskAnalysis = this.analyzeTask(newTask);
      
      // 2. 生成可用时间段
      const availableSlots = this.generateAvailableSlots(existingTasks, newTask.dueDate);
      
      // 3. 评估每个时间段的适合度
      const rankedSlots = this.rankTimeSlots(availableSlots, taskAnalysis);
      
      // 4. 选择最佳时间段
      if (rankedSlots.length > 0) {
        const bestSlot = rankedSlots[0];
        result.success = true;
        result.scheduledTime = bestSlot.startTime;
        result.suggestions = this.generateSchedulingSuggestions(bestSlot, taskAnalysis);
      } else {
        // 5. 处理时间冲突
        result.conflicts = this.findConflicts(existingTasks, newTask);
        result.suggestions = this.generateConflictResolutions(result.conflicts, newTask);
      }

    } catch (error) {
      console.error('任务调度失败:', error);
      result.suggestions = ['调度过程中出现错误，请手动安排时间'];
    }

    return result;
  }

  /**
   * 智能插入紧急任务
   */
  insertUrgentTask(urgentTask: Partial<Task>, existingTasks: Task[]): SchedulingResult {
    const result: SchedulingResult = {
      success: false,
      suggestions: [],
      adjustedTasks: []
    };

    // 1. 找到可以调整的任务
    const flexibleTasks = existingTasks.filter(task => 
      task.priority !== 'high' &&
      this.isTaskFlexible(task)
    );

    // 2. 计算插入策略
    const insertionStrategy = this.calculateInsertionStrategy(urgentTask, flexibleTasks);

    if (insertionStrategy.feasible) {
      result.success = true;
      result.scheduledTime = insertionStrategy.insertTime;
      result.adjustedTasks = insertionStrategy.adjustedTasks;
      result.suggestions = [
        `已为紧急任务安排时间：${insertionStrategy.insertTime?.toLocaleString()}`,
        `调整了 ${insertionStrategy.adjustedTasks?.length} 个任务的时间`
      ];
    } else {
      result.suggestions = [
        '无法自动插入紧急任务',
        '建议手动调整现有任务安排',
        '或考虑延期部分非紧急任务'
      ];
    }

    return result;
  }

  /**
   * 分析任务特征
   */
  private analyzeTask(task: Partial<Task>) {
    return {
      priority: task.priority || 2,
      estimatedDuration: task.estimatedTime || 1,
      preferredTimeOfDay: this.getPreferredTimeOfDay(task),
      flexibility: this.calculateTaskFlexibility(task),
      tags: (task as any).tags || []
    };
  }

  /**
   * 生成可用时间段
   */
  private generateAvailableSlots(existingTasks: Task[], dueDate?: string): ScheduleSlot[] {
    const slots: ScheduleSlot[] = [];
    const startDate = new Date();
    const endDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // 按天生成时间段
    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const daySlots = this.generateDaySlots(date, existingTasks);
      slots.push(...daySlots);
    }

    return slots.filter(slot => slot.available);
  }

  /**
   * 生成单日时间段
   */
  private generateDaySlots(date: Date, existingTasks: Task[]): ScheduleSlot[] {
    const slots: ScheduleSlot[] = [];
    const [startHour, startMinute] = this.preferences.workingHours.start.split(':').map(Number);
    const [endHour, endMinute] = this.preferences.workingHours.end.split(':').map(Number);

    const dayStart = new Date(date);
    dayStart.setHours(startHour, startMinute, 0, 0);
    
    const dayEnd = new Date(date);
    dayEnd.setHours(endHour, endMinute, 0, 0);

    // 跳过过去的时间
    const now = new Date();
    const effectiveStart = dayStart < now ? now : dayStart;

    // 以30分钟为单位生成时间段
    for (let time = new Date(effectiveStart); time < dayEnd; time.setMinutes(time.getMinutes() + 30)) {
      const slotEnd = new Date(time.getTime() + 30 * 60 * 1000);
      
      const isAvailable = !existingTasks.some(task => {
        // 更准确的任务时间计算
        const taskStart = this.getTaskStartTime(task);
        const taskEnd = this.getTaskEndTime(task);
        
        if (!taskStart || !taskEnd) return false;
        
        // 检查时间重叠
        return (time < taskEnd && slotEnd > taskStart);
      });

      // 添加休息时间检测
      const isBreakTime = this.isBreakTime(time);
      
      slots.push({
        startTime: new Date(time),
        endTime: slotEnd,
        available: isAvailable && !isBreakTime
      });
    }

    return slots;
  }

  /**
   * 获取任务开始时间
   */
  private getTaskStartTime(task: Task): Date | null {
    if ((task as any).scheduled_time) {
      return new Date((task as any).scheduled_time);
    }
    if (task.dueDate) {
      const dueDate = new Date(task.dueDate);
      // 如果只有截止日期，假设在截止日期前2小时开始
      const estimatedDuration = (task as any).estimated_duration || task.estimatedTime || 1;
      return new Date(dueDate.getTime() - estimatedDuration * 60 * 60 * 1000);
    }
    return null;
  }

  /**
   * 获取任务结束时间
   */
  private getTaskEndTime(task: Task): Date | null {
    const startTime = this.getTaskStartTime(task);
    if (!startTime) return null;
    
    const estimatedDuration = (task as any).estimated_duration || task.estimatedTime || 1;
    return new Date(startTime.getTime() + estimatedDuration * 60 * 60 * 1000);
  }

  /**
   * 检查是否为休息时间
   */
  private isBreakTime(time: Date): boolean {
    const hour = time.getHours();
    const minute = time.getMinutes();
    
    // 午休时间 12:00-13:00
    if (hour === 12 || (hour === 13 && minute === 0)) {
      return true;
    }
    
    // 下午茶时间 15:00-15:30
    if (hour === 15 && minute < 30) {
      return true;
    }
    
    return false;
  }

  /**
   * 对时间段进行排序评分
   */
  private rankTimeSlots(slots: ScheduleSlot[], taskAnalysis: any): ScheduleSlot[] {
    return slots
      .map(slot => ({
        ...slot,
        score: this.calculateSlotScore(slot, taskAnalysis)
      }))
      .sort((a, b) => b.score - a.score);
  }

  /**
   * 计算时间段适合度评分
   */
  private calculateSlotScore(slot: ScheduleSlot, taskAnalysis: any): number {
    let score = 0;
    const hour = slot.startTime.getHours();

    // 时间偏好评分
    if (taskAnalysis.preferredTimeOfDay === 'morning' && hour >= 9 && hour < 12) {
      score += 30;
    } else if (taskAnalysis.preferredTimeOfDay === 'afternoon' && hour >= 13 && hour < 17) {
      score += 30;
    } else if (taskAnalysis.preferredTimeOfDay === 'evening' && hour >= 17 && hour < 20) {
      score += 30;
    }

    // 优先级评分
    if (taskAnalysis.priority === 'high') {
      score += hour >= 9 && hour < 12 ? 20 : 10; // 高优先级任务偏好上午
    }

    // 避免过早或过晚的时间
    if (hour < 8 || hour > 20) {
      score -= 20;
    }

    // 连续工作时间考虑
    if (hour === 12 || hour === 18) { // 午休和下班时间
      score -= 10;
    }

    return score;
  }

  /**
   * 获取任务偏好时间段
   */
  private getPreferredTimeOfDay(task: Partial<Task>): 'morning' | 'afternoon' | 'evening' | 'anytime' {
    const tags: string[] = (task as any).tags || [];
    
    // 基于标签判断
    if (tags.some((tag: string) => this.preferences.preferredTaskTypes.morning.includes(tag))) {
      return 'morning';
    }
    if (tags.some((tag: string) => this.preferences.preferredTaskTypes.afternoon.includes(tag))) {
      return 'afternoon';
    }
    if (tags.some((tag: string) => this.preferences.preferredTaskTypes.evening.includes(tag))) {
      return 'evening';
    }

    // 基于优先级判断
    if (task.priority === 'high') {
      return 'morning'; // 高优先级任务安排在上午
    }

    return 'anytime';
  }

  /**
   * 计算任务灵活性
   */
  private calculateTaskFlexibility(task: Partial<Task>): number {
    let flexibility = 0.5; // 基础灵活性

    // 优先级影响灵活性
    if (task.priority === 'low') flexibility += 0.3;
    else if (task.priority === 'high') flexibility -= 0.3;

    // 截止日期影响灵活性
    if (task.dueDate) {
      const daysUntilDue = (new Date(task.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      if (daysUntilDue > 7) flexibility += 0.2;
      else if (daysUntilDue < 2) flexibility -= 0.3;
    }

    return Math.max(0, Math.min(1, flexibility));
  }

  /**
   * 检查任务是否灵活
   */
  private isTaskFlexible(task: Task): boolean {
    return this.calculateTaskFlexibility(task) > 0.5;
  }

  /**
   * 计算紧急任务插入策略
   */
  private calculateInsertionStrategy(urgentTask: Partial<Task>, flexibleTasks: Task[]) {
    // 简化的插入策略实现
    const requiredTime = urgentTask.estimatedTime || 60;
    const now = new Date();
    
    // 寻找最近的可用时间
    const insertTime = new Date(now.getTime() + 60 * 60 * 1000); // 1小时后
    
    return {
      feasible: flexibleTasks.length > 0,
      insertTime,
      adjustedTasks: flexibleTasks.slice(0, 2) // 最多调整2个任务
    };
  }

  /**
   * 查找时间冲突
   */
  private findConflicts(existingTasks: Task[], newTask: Partial<Task>): Task[] {
    // 简化的冲突检测
    return existingTasks.filter(task => {
      if (!(task as any).scheduled_time || !newTask.dueDate) return false;
      
      const taskDate = new Date((task as any).scheduled_time).toDateString();
      const newTaskDate = new Date(newTask.dueDate).toDateString();
      
      return taskDate === newTaskDate;
    });
  }

  /**
   * 生成调度建议
   */
  private generateSchedulingSuggestions(slot: ScheduleSlot, taskAnalysis: any): string[] {
    const suggestions = [];
    const hour = slot.startTime.getHours();
    
    suggestions.push(`建议时间：${slot.startTime.toLocaleString()}`);
    
    if (taskAnalysis.priority === 'high' && hour >= 9 && hour < 12) {
      suggestions.push('上午时间适合处理重要任务，注意力更集中');
    }
    
    if (taskAnalysis.estimatedDuration > 2) {
      suggestions.push('任务较长，建议预留缓冲时间');
    }
    
    return suggestions;
  }

  /**
   * 生成冲突解决建议
   */
  private generateConflictResolutions(conflicts: Task[], newTask: Partial<Task>): string[] {
    const suggestions = [];
    
    if (conflicts.length > 0) {
      suggestions.push(`发现 ${conflicts.length} 个时间冲突`);
      suggestions.push('建议调整以下任务的时间：');
      conflicts.forEach(task => {
        suggestions.push(`- ${task.title}`);
      });
    } else {
      suggestions.push('当前时间段已满，建议：');
      suggestions.push('1. 选择其他日期');
      suggestions.push('2. 调整任务优先级');
      suggestions.push('3. 缩短某些任务的时间');
    }
    
    return suggestions;
  }

  /**
   * 更新调度偏好
   */
  updatePreferences(newPreferences: Partial<SchedulingPreferences>) {
    this.preferences = { ...this.preferences, ...newPreferences };
  }

  /**
   * 获取当前偏好设置
   */
  getPreferences(): SchedulingPreferences {
    return { ...this.preferences };
  }
}

// 导出单例实例
export const taskScheduler = new TaskScheduler();