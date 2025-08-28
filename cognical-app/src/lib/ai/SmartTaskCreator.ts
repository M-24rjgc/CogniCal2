// 智能任务创建器
import { invoke } from '@tauri-apps/api/core';
import { environmentService } from '../environment/EnvironmentService';
import { getGlobalAIClient } from './AIClient';
import { conversationMemory } from './ConversationMemory';
import { aiDatabase } from '../database/AIDatabase';

export interface TaskIntent {
  hasTaskIntent: boolean;
  confidence: number;
  extractedInfo: {
    title: string;
    description?: string;
    priority?: 'high' | 'medium' | 'low';
    dueDate?: string;
    estimatedDuration?: number;
    tags?: string[];
    category?: string;
  };
  reasoning: string;
}

export interface TaskCreationResult {
  success: boolean;
  taskId?: string;
  task?: any;
  error?: string;
}

class SmartTaskCreator {
  private readonly TASK_INTENT_KEYWORDS = [
    '需要', '要做', '计划', '安排', '提醒我', '别忘了',
    '明天', '下周', '今天', '稍后', '记得', '准备',
    '完成', '处理', '联系', '发送', '写', '买',
    '预约', '会议', '电话', '邮件', '报告', '文档'
  ];

  private readonly PRIORITY_KEYWORDS = {
    high: ['紧急', '重要', '急', '马上', '立即', '优先', '关键'],
    medium: ['一般', '正常', '常规', '普通'],
    low: ['不急', '有空', '闲时', '随时', '可以延后']
  };

  private readonly TIME_KEYWORDS = {
    today: ['今天', '今日', '现在', '马上', '立即'],
    tomorrow: ['明天', '明日'],
    thisWeek: ['本周', '这周', '这个星期'],
    nextWeek: ['下周', '下个星期'],
    thisMonth: ['本月', '这个月'],
    nextMonth: ['下月', '下个月']
  };

  // 分析消息是否包含任务意图
  async analyzeTaskIntent(message: string): Promise<TaskIntent> {
    try {
      // 首先进行基础关键词检测
      const hasBasicIntent = this.TASK_INTENT_KEYWORDS.some(keyword => 
        message.includes(keyword)
      );

      if (!hasBasicIntent) {
        return {
          hasTaskIntent: false,
          confidence: 0,
          extractedInfo: { title: '' },
          reasoning: '未检测到任务相关关键词'
        };
      }

      // 使用AI进行深度分析
      const aiClient = getGlobalAIClient();
      if (!aiClient) {
        return this.fallbackAnalysis(message);
      }

      const analysisPrompt = `
分析以下消息是否包含任务创建意图，并提取任务信息：

消息："${message}"

请以JSON格式返回分析结果：
{
  "hasTaskIntent": boolean,
  "confidence": number (0-1),
  "extractedInfo": {
    "title": "任务标题",
    "description": "详细描述（可选）",
    "priority": "high|medium|low（可选）",
    "dueDate": "YYYY-MM-DD格式（可选）",
    "estimatedDuration": number（分钟，可选）,
    "tags": ["标签1", "标签2"]（可选）,
    "category": "分类（可选）"
  },
  "reasoning": "分析理由"
}

注意：
- 只有明确表达要做某事的消息才算有任务意图
- 纯粹的问题或讨论不算任务意图
- 优先级根据紧急程度判断
- 时间信息要转换为具体日期
`;

      const response = await aiClient.generateResponse(analysisPrompt);
      
      // 验证响应是否为有效的JSON
      if (!response || response.trim() === '' || response.trim().toLowerCase() === 'none' || response.trim().toLowerCase() === 'null') {
        console.warn('AI返回了无效响应，使用备用分析:', response);
        return this.fallbackAnalysis(message);
      }
      
      // 处理可能的markdown格式响应
      let cleanResponse = response.trim();
      if (cleanResponse.startsWith('```json')) {
        cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanResponse.startsWith('```')) {
        cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      let result;
      try {
        result = JSON.parse(cleanResponse);
      } catch (parseError) {
        console.error('AI响应JSON解析失败:', parseError, '原始响应:', response);
        return this.fallbackAnalysis(message);
      }
      
      // 验证result结构
      if (!result || typeof result !== 'object') {
        console.warn('AI返回的结果格式不正确，使用备用分析:', result);
        return this.fallbackAnalysis(message);
      }
      
      return {
        hasTaskIntent: result.hasTaskIntent,
        confidence: result.confidence,
        extractedInfo: result.extractedInfo,
        reasoning: result.reasoning
      };

    } catch (error) {
      console.error('AI任务意图分析失败:', error);
      return this.fallbackAnalysis(message);
    }
  }

  // 备用分析方法（不依赖AI）
  private fallbackAnalysis(message: string): TaskIntent {
    const hasIntent = this.TASK_INTENT_KEYWORDS.some(keyword => 
      message.includes(keyword)
    );

    if (!hasIntent) {
      return {
        hasTaskIntent: false,
        confidence: 0,
        extractedInfo: { title: '' },
        reasoning: '未检测到任务关键词'
      };
    }

    // 提取基本信息
    const title = this.extractTitle(message);
    const priority = this.extractPriority(message);
    const dueDate = this.extractDueDate(message);
    
    return {
      hasTaskIntent: true,
      confidence: 0.7,
      extractedInfo: {
        title,
        priority,
        dueDate,
        description: message
      },
      reasoning: '基于关键词的基础分析'
    };
  }

  // 提取任务标题
  private extractTitle(message: string): string {
    // 简单的标题提取逻辑
    const sentences = message.split(/[。！？.!?]/);
    const mainSentence = sentences.find(s => 
      this.TASK_INTENT_KEYWORDS.some(keyword => s.includes(keyword))
    ) || sentences[0];
    
    return mainSentence.trim().substring(0, 50);
  }

  // 提取优先级
  private extractPriority(message: string): 'high' | 'medium' | 'low' {
    for (const [priority, keywords] of Object.entries(this.PRIORITY_KEYWORDS)) {
      if (keywords.some(keyword => message.includes(keyword))) {
        return priority as 'high' | 'medium' | 'low';
      }
    }
    return 'medium';
  }

  // 提取截止日期
  private extractDueDate(message: string): string | undefined {
    const today = new Date();
    
    for (const [timeType, keywords] of Object.entries(this.TIME_KEYWORDS)) {
      if (keywords.some(keyword => message.includes(keyword))) {
        switch (timeType) {
          case 'today':
            return today.toISOString().split('T')[0];
          case 'tomorrow':
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            return tomorrow.toISOString().split('T')[0];
          case 'thisWeek':
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() + (7 - today.getDay()));
            return endOfWeek.toISOString().split('T')[0];
          case 'nextWeek':
            const nextWeek = new Date(today);
            nextWeek.setDate(today.getDate() + 7);
            return nextWeek.toISOString().split('T')[0];
        }
      }
    }
    
    return undefined;
  }

  // 创建任务
  async createTask(taskInfo: TaskIntent['extractedInfo'], sourceMessage?: string): Promise<TaskCreationResult> {
    try {
      const task = {
        id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: taskInfo.title,
        description: taskInfo.description || '',
        priority: taskInfo.priority || 'medium',
        status: 'pending' as const,
        dueDate: taskInfo.dueDate ? new Date(taskInfo.dueDate) : undefined,
        estimatedDuration: taskInfo.estimatedDuration || 60,
        tags: taskInfo.tags || [],
        category: taskInfo.category || 'AI创建',
        createdAt: new Date(),
        updatedAt: new Date(),
        aiCreated: true,
        ai_generated: true,
        ai_source: sourceMessage,
        ai_metadata: JSON.stringify({
          extractedAt: new Date().toISOString(),
          extractionMethod: 'smart_task_creator',
          originalMessage: sourceMessage
        })
      };

      if (environmentService.isTauriEnvironment()) {
        const result = await invoke('create_task', { task });
        
        // 记录任务创建行为
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'ai_task_creation',
          behaviorData: {
            taskTitle: taskInfo.title,
            priority: taskInfo.priority,
            method: 'smart_extraction'
          },
          contextData: {
            sourceMessage: sourceMessage
          }
        });
        
        return {
          success: true,
          taskId: task.id,
          task: result
        };
      } else {
        // Web环境下保存到localStorage
        const stored = localStorage.getItem('tasks') || '[]';
        const tasks = JSON.parse(stored);
        tasks.push(task);
        localStorage.setItem('tasks', JSON.stringify(tasks));
        
        // 记录任务创建行为
        await aiDatabase.recordUserBehavior({
          userId: 'default_user',
          behaviorType: 'ai_task_creation',
          behaviorData: {
            taskTitle: taskInfo.title,
            priority: taskInfo.priority,
            method: 'smart_extraction'
          },
          contextData: {
            sourceMessage: sourceMessage
          }
        });
        
        return {
          success: true,
          taskId: task.id,
          task
        };
      }
    } catch (error: any) {
      console.error('创建任务失败:', error);
      return {
        success: false,
        error: error.message || '创建任务失败'
      };
    }
  }

  // 处理用户消息，自动检测并创建任务
  async processMessage(message: string, sessionId?: string): Promise<{
    taskIntent: TaskIntent;
    creationResult?: TaskCreationResult;
  }> {
    // 记录AI交互行为
    await aiDatabase.recordUserBehavior({
      userId: 'default_user',
      behaviorType: 'ai_interaction',
      behaviorData: {
        messageLength: message.length,
        interactionType: 'task_analysis'
      },
      sessionId: sessionId,
      contextData: {
        message: message.slice(0, 100) // 只记录前100个字符
      }
    });
    
    const taskIntent = await this.analyzeTaskIntent(message);
    
    if (!taskIntent.hasTaskIntent || taskIntent.confidence < 0.6) {
      return { taskIntent };
    }

    // 自动创建任务（高置信度）或询问用户确认（中等置信度）
    if (taskIntent.confidence >= 0.8) {
      const creationResult = await this.createTask(taskIntent.extractedInfo, message);
      
      // 记录任务创建到对话记忆
      if (creationResult.success) {
        await conversationMemory.addMessage({
          role: 'assistant',
          content: `已为您创建任务：${taskIntent.extractedInfo.title}`,
          timestamp: new Date(),
          metadata: {
            taskCreated: true,
            taskId: creationResult.taskId,
            topics: ['任务管理']
          }
        });
      }
      
      return { taskIntent, creationResult };
    }
    
    return { taskIntent };
  }

  // 获取任务创建建议
  async getTaskSuggestions(context: string, userId: string = 'default_user'): Promise<string[]> {
    try {
      const aiClient = getGlobalAIClient();
      if (!aiClient) return [];

      // 获取用户历史行为数据来改进建议
      const behaviorStats = await aiDatabase.getUserBehaviorStats(userId, 30);
      const taskCreationStats = behaviorStats.filter(b => b.behaviorType === 'ai_task_creation');
      
      // 分析用户偏好
      const userPreferences = await this.analyzeUserPreferences(taskCreationStats);
      const userContext = conversationMemory.getUserContext();
      const recentMessages = await conversationMemory.getCurrentSessionMessages(5);
      
      const prompt = `
基于以下上下文，建议3-5个可能的任务：

当前对话："${context}"

用户偏好：${JSON.stringify(userContext?.preferences)}

用户历史偏好：${JSON.stringify(userPreferences)}

最近对话：${recentMessages.map((m: any) => `${m.role}: ${m.content}`).join('\n')}

请返回JSON格式的任务建议数组：
["任务建议1", "任务建议2", "任务建议3"]
`;

      const response = await aiClient.generateResponse(prompt);
      
      // 验证响应是否为有效的JSON
      if (!response || response.trim() === '' || response.trim().toLowerCase() === 'none' || response.trim().toLowerCase() === 'null') {
        console.warn('AI返回了无效响应，返回空数组:', response);
        return [];
      }
      
      // 处理可能的markdown格式响应
      let cleanResponse = response.trim();
      if (cleanResponse.startsWith('```json')) {
        cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanResponse.startsWith('```')) {
        cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      let suggestions;
      try {
        suggestions = JSON.parse(cleanResponse);
      } catch (parseError) {
        console.error('任务建议JSON解析失败:', parseError, '原始响应:', response);
        return [];
      }
      
      // 验证suggestions是否为数组
      if (!Array.isArray(suggestions)) {
        console.warn('AI返回的建议不是数组格式，返回空数组:', suggestions);
        return [];
      }
      
      return suggestions;
    } catch (error) {
      console.error('获取任务建议失败:', error);
      return [];
    }
  }

  // 分析用户偏好
  private async analyzeUserPreferences(taskStats: any[]): Promise<any> {
    const preferences: any = {};
    
    if (taskStats.length > 0) {
      // 分析优先级偏好
      const priorities = taskStats.map(s => s.behaviorData?.priority).filter(Boolean);
      if (priorities.length > 0) {
        const priorityCount: Record<string, number> = priorities.reduce((acc, p) => {
          acc[p] = (acc[p] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        preferences.preferredPriority = Object.keys(priorityCount).reduce((a, b) => 
          priorityCount[a] > priorityCount[b] ? a : b
        );
      }
      
      // 分析任务创建时间模式
      const creationHours = taskStats.map(s => new Date(s.timestamp).getHours());
      if (creationHours.length > 0) {
        const hourCount: Record<number, number> = creationHours.reduce((acc, h) => {
          acc[h] = (acc[h] || 0) + 1;
          return acc;
        }, {} as Record<number, number>);
        preferences.commonTaskTimes = Object.keys(hourCount)
          .filter(h => hourCount[parseInt(h)] >= 2) // 至少出现2次
          .map(h => parseInt(h));
      }
      
      // 估算平均任务持续时间
      preferences.averageTaskDuration = 30; // 默认值
      preferences.averageMeetingDuration = 60; // 默认值
    }
    
    return preferences;
  }
}

// 导出单例实例
export const smartTaskCreator = new SmartTaskCreator();
export default SmartTaskCreator;