// 智能任务创建器
import { invoke } from '@tauri-apps/api/core';
import { environmentService } from '../environment/EnvironmentService';
import { getGlobalAIClient } from './AIClient';
import { conversationMemory } from './ConversationMemory';
import { aiDatabase } from '../database/AIDatabase';
import { serviceLocator } from '../services/ServiceLocator';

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
    '预约', '会议', '电话', '邮件', '报告', '文档',
    // 新增常见任务关键词
    '开会', '讨论', '会面', '见面', '沟通', '交流',
    '学习', '复习', '练习', '训练', '研究', '分析',
    '整理', '清理', '检查', '测试', '调试', '修复',
    '设计', '开发', '编程', '编码', '实现', '部署',
    '阅读', '查看', '浏览', '搜索', '调研', '收集',
    '提交', '上传', '下载', '备份', '同步', '更新',
    '参加', '出席', '到场', '前往', '去', '回',
    '购买', '采购', '订购', '预定', '申请', '办理'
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

  // 分析消息是否包含任务意图 - 增强版
  async analyzeTaskIntent(message: string): Promise<TaskIntent> {
    try {
      // 首先进行增强的关键词检测
      const matchedKeywords = this.TASK_INTENT_KEYWORDS.filter(keyword => 
        message.includes(keyword)
      );

      if (matchedKeywords.length === 0) {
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
        console.log('AI客户端不可用，使用增强备用分析');
        return this.fallbackAnalysis(message);
      }

      // 设置分析超时时间
      const timeoutPromise = new Promise<TaskIntent>((_, reject) => {
        setTimeout(() => reject(new Error('AI分析超时')), 10000); // 10秒超时
      });

      const analysisPromise = this.performAIAnalysis(message, aiClient);
      
      try {
        // 使用Promise.race实现超时控制
        const result = await Promise.race([analysisPromise, timeoutPromise]);
        
        // 验证AI分析结果的合理性
        if (this.validateAIResult(result)) {
          return result;
        } else {
          console.warn('AI分析结果验证失败，使用备用分析');
          return this.fallbackAnalysis(message);
        }
        
      } catch (aiError: any) {
        console.warn('AI分析失败，使用备用分析:', aiError?.message || aiError);
        return this.fallbackAnalysis(message);
      }

    } catch (error) {
      console.error('任务意图分析出现异常:', error);
      return this.fallbackAnalysis(message);
    }
  }

  // 执行AI分析的独立方法
  private async performAIAnalysis(message: string, aiClient: any): Promise<TaskIntent> {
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
- 会议、讨论、开会等都是明确的任务意图
- 优先级根据紧急程度判断
- 时间信息要转换为具体日期
- 置信度要根据信息完整度合理评估
`;

    const response = await aiClient.generateResponse(analysisPrompt, {
      useContext: false,
      recordInteraction: false
    });
    
    // 验证响应是否为有效的JSON
    if (!response || response.trim() === '' || response.trim().toLowerCase() === 'none' || response.trim().toLowerCase() === 'null') {
      throw new Error('AI返回了无效响应');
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
    } catch (parseError: any) {
      throw new Error(`JSON解析失败: ${parseError?.message || parseError}`);
    }
    
    // 验证result结构
    if (!result || typeof result !== 'object' || !result.hasOwnProperty('hasTaskIntent')) {
      throw new Error('AI返回的结果格式不正确');
    }
    
    return {
      hasTaskIntent: result.hasTaskIntent,
      confidence: Math.max(0, Math.min(1, result.confidence || 0.5)),
      extractedInfo: result.extractedInfo || { title: '' },
      reasoning: result.reasoning || 'AI分析结果'
    };
  }

  // 验证AI分析结果的合理性
  private validateAIResult(result: TaskIntent): boolean {
    // 基本结构验证
    if (!result || typeof result !== 'object') return false;
    if (typeof result.hasTaskIntent !== 'boolean') return false;
    if (typeof result.confidence !== 'number') return false;
    if (!result.extractedInfo || typeof result.extractedInfo !== 'object') return false;
    
    // 置信度范围验证
    if (result.confidence < 0 || result.confidence > 1) return false;
    
    // 如果声称有任务意图，必须有标题
    if (result.hasTaskIntent && (!result.extractedInfo.title || result.extractedInfo.title.trim() === '')) {
      return false;
    }
    
    return true;
  }

  // 备用分析方法（不依赖AI）- 增强版
  private fallbackAnalysis(message: string): TaskIntent {
    const matchedKeywords = this.TASK_INTENT_KEYWORDS.filter(keyword => 
      message.includes(keyword)
    );

    if (matchedKeywords.length === 0) {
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
    const estimatedDuration = this.extractDuration(message);
    const tags = this.extractTags(message);
    
    // 计算更精确的置信度
    let confidence = 0.5; // 基础分数
    
    // 关键词匹配度加分
    confidence += Math.min(0.3, matchedKeywords.length * 0.1);
    
    // 时间信息加分
    if (dueDate) confidence += 0.15;
    
    // 优先级信息加分
    if (priority !== 'medium') confidence += 0.1;
    
    // 时长信息加分
    if (estimatedDuration && estimatedDuration !== 60) confidence += 0.1;
    
    // 标题质量加分
    if (title.length > 5 && title.length < 100) confidence += 0.1;
    
    // 确保置信度在合理范围内
    confidence = Math.min(0.85, Math.max(0.4, confidence));
    
    return {
      hasTaskIntent: true,
      confidence,
      extractedInfo: {
        title,
        priority,
        dueDate,
        estimatedDuration,
        tags,
        description: message.length > 100 ? message.substring(0, 100) + '...' : message
      },
      reasoning: `基于${matchedKeywords.length}个关键词的增强分析: ${matchedKeywords.slice(0, 3).join(', ')}`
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
    
    // 检查具体日期格式 (如: 12月25日, 2024-12-25)
    const datePatterns = [
      /(\d{1,2})月(\d{1,2})日/,
      /(\d{4})-(\d{1,2})-(\d{1,2})/,
      /(\d{1,2})\/(\d{1,2})/
    ];
    
    for (const pattern of datePatterns) {
      const match = message.match(pattern);
      if (match) {
        try {
          let year = today.getFullYear();
          let month, day;
          
          if (pattern.source.includes('月')) {
            month = parseInt(match[1]) - 1; // JavaScript月份从0开始
            day = parseInt(match[2]);
          } else if (pattern.source.includes('-')) {
            year = parseInt(match[1]);
            month = parseInt(match[2]) - 1;
            day = parseInt(match[3]);
          } else {
            month = parseInt(match[1]) - 1;
            day = parseInt(match[2]);
          }
          
          const date = new Date(year, month, day);
          if (date > today) {
            return date.toISOString().split('T')[0];
          }
        } catch (error) {
          console.warn('日期解析失败:', match[0]);
        }
      }
    }
    
    // 检查相对时间关键词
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

  // 提取任务时长
  private extractDuration(message: string): number {
    // 匹配时长表达式
    const durationPatterns = [
      /(\d+(?:\.\d+)?)小时/,
      /(\d+(?:\.\d+)?)个小时/,
      /(\d+)分钟/,
      /(\d+)min/i,
      /(\d+)h/i
    ];
    
    for (const pattern of durationPatterns) {
      const match = message.match(pattern);
      if (match) {
        const value = parseFloat(match[1]);
        if (pattern.source.includes('分钟') || pattern.source.includes('min')) {
          return value; // 分钟
        } else {
          return value * 60; // 小时转分钟
        }
      }
    }
    
    // 根据任务类型推测默认时长
    if (message.includes('开会') || message.includes('会议')) {
      return 60; // 会议默认1小时
    } else if (message.includes('电话') || message.includes('通话')) {
      return 30; // 电话默认30分钟
    } else if (message.includes('学习') || message.includes('阅读')) {
      return 90; // 学习默认1.5小时
    }
    
    return 60; // 默认1小时
  }

  // 提取标签
  private extractTags(message: string): string[] {
    const tags: string[] = [];
    
    // 工作相关标签
    if (message.includes('工作') || message.includes('项目') || message.includes('会议')) {
      tags.push('工作');
    }
    
    // 学习相关标签
    if (message.includes('学习') || message.includes('复习') || message.includes('研究')) {
      tags.push('学习');
    }
    
    // 个人相关标签
    if (message.includes('个人') || message.includes('私人') || message.includes('家庭')) {
      tags.push('个人');
    }
    
    // 健康相关标签
    if (message.includes('运动') || message.includes('健身') || message.includes('锻炼')) {
      tags.push('健康');
    }
    
    // 购物相关标签
    if (message.includes('买') || message.includes('购买') || message.includes('采购')) {
      tags.push('购物');
    }
    
    return tags;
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
        const result = await serviceLocator.getErrorHandler().handleTauriCommand(
          () => invoke('create_task', { task }),
          {
            fallback: () => {
              // Web环境下保存到localStorage
              const stored = localStorage.getItem('tasks') || '[]';
              const tasks = JSON.parse(stored);
              tasks.push(task);
              localStorage.setItem('tasks', JSON.stringify(tasks));
              return task;
            },
            showNotification: false,
            logError: true
          }
        );
        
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
    
    // 优化阈值：降低最低处理阈值，提高用户体验
    if (!taskIntent.hasTaskIntent || taskIntent.confidence < 0.4) {
      return { taskIntent };
    }

    // 优化创建策略：
    // - 高置信度(>=0.7)：自动创建
    // - 中等置信度(0.4-0.7)：询问用户确认
    // - 低置信度(<0.4)：不处理
    if (taskIntent.confidence >= 0.7) {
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