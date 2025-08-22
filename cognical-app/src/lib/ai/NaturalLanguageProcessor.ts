// 自然语言处理器 - 解析用户输入的自然语言并提取任务信息
export interface ParsedTaskInfo {
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high';
  estimatedTime?: number;
  dueDate?: string;
  tags?: string[];
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'anytime';
  urgency?: boolean;
}

export class NaturalLanguageProcessor {
  // 优先级关键词映射
  private priorityKeywords = {
    high: ['紧急', '重要', '急', '马上', '立即', '优先', '关键', '必须'],
    medium: ['一般', '普通', '正常', '中等'],
    low: ['不急', '有空', '闲时', '低优先级', '可延期']
  };

  // 时间关键词映射
  private timeKeywords = {
    morning: ['早上', '上午', '晨', '早晨', '9点前', '10点前'],
    afternoon: ['下午', '午后', '中午后', '13点', '14点', '15点', '16点'],
    evening: ['晚上', '傍晚', '夜间', '18点后', '19点', '20点', '21点']
  };

  // 时长关键词映射
  private durationPatterns = [
    { pattern: /(\d+(?:\.\d+)?)\s*小时/g, multiplier: 1 },
    { pattern: /(\d+(?:\.\d+)?)\s*分钟/g, multiplier: 1/60 },
    { pattern: /(\d+(?:\.\d+)?)\s*天/g, multiplier: 8 }, // 假设一天8小时工作
    { pattern: /半小时/g, value: 0.5 },
    { pattern: /一小时/g, value: 1 },
    { pattern: /两小时/g, value: 2 }
  ];

  // 日期关键词映射
  private dateKeywords = {
    today: ['今天', '今日'],
    tomorrow: ['明天', '明日'],
    dayAfterTomorrow: ['后天'],
    thisWeek: ['本周', '这周'],
    nextWeek: ['下周', '下星期'],
    thisMonth: ['本月', '这个月'],
    nextMonth: ['下月', '下个月']
  };

  /**
   * 解析自然语言输入
   */
  parse(input: string): ParsedTaskInfo {
    const cleanInput = input.trim();
    
    return {
      title: this.extractTitle(cleanInput),
      description: this.extractDescription(cleanInput),
      priority: this.extractPriority(cleanInput),
      estimatedTime: this.extractDuration(cleanInput),
      dueDate: this.extractDueDate(cleanInput),
      tags: this.extractTags(cleanInput),
      timeOfDay: this.extractTimeOfDay(cleanInput),
      urgency: this.extractUrgency(cleanInput)
    };
  }

  /**
   * 提取任务标题
   */
  private extractTitle(input: string): string {
    // 移除时间、优先级等修饰词，提取核心任务
    let title = input;
    
    // 移除常见的时间表达式
    title = title.replace(/今天|明天|后天|本周|下周|上午|下午|晚上/g, '');
    title = title.replace(/\d+点|\d+:\d+/g, '');
    title = title.replace(/\d+小时|\d+分钟/g, '');
    
    // 移除优先级词汇
    Object.values(this.priorityKeywords).flat().forEach(keyword => {
      title = title.replace(new RegExp(keyword, 'g'), '');
    });
    
    // 清理多余空格并截取合理长度
    title = title.replace(/\s+/g, ' ').trim();
    
    // 如果标题太短，使用原始输入的前部分
    if (title.length < 3) {
      title = input.substring(0, Math.min(50, input.length));
    }
    
    return title || '新任务';
  }

  /**
   * 提取任务描述
   */
  private extractDescription(input: string): string | undefined {
    // 如果输入较长，将其作为描述
    if (input.length > 20) {
      return input;
    }
    return undefined;
  }

  /**
   * 提取优先级
   */
  private extractPriority(input: string): 'low' | 'medium' | 'high' {
    const lowerInput = input.toLowerCase();
    
    // 检查高优先级关键词
    if (this.priorityKeywords.high.some(keyword => lowerInput.includes(keyword))) {
      return 'high';
    }
    
    // 检查低优先级关键词
    if (this.priorityKeywords.low.some(keyword => lowerInput.includes(keyword))) {
      return 'low';
    }
    
    // 检查中等优先级关键词或默认为中等
    return 'medium';
  }

  /**
   * 提取预估时长
   */
  private extractDuration(input: string): number | undefined {
    // 重置正则表达式的lastIndex
    this.durationPatterns.forEach(pattern => {
      if (pattern.pattern.global) {
        pattern.pattern.lastIndex = 0;
      }
    });

    for (const { pattern, multiplier, value } of this.durationPatterns) {
      if (value !== undefined) {
        if (pattern.test(input)) {
          pattern.lastIndex = 0; // 重置正则状态
          return value;
        }
      } else {
        pattern.lastIndex = 0; // 重置正则状态
        const match = input.match(pattern);
        if (match) {
          const duration = parseFloat(match[1]);
          return duration * multiplier;
        }
      }
    }
    
    // 智能预估基于关键词和任务复杂度
    const complexityKeywords = ['项目', '报告', '文档', '设计', '开发', '研究', '分析'];
    const simpleKeywords = ['打电话', '发邮件', '回复', '确认', '检查', '整理'];
    
    const hasComplexKeywords = complexityKeywords.some(keyword => input.includes(keyword));
    const hasSimpleKeywords = simpleKeywords.some(keyword => input.includes(keyword));
    
    if (hasComplexKeywords) return 3; // 复杂任务3小时
    if (hasSimpleKeywords) return 0.5; // 简单任务30分钟
    if (input.length > 50) return 2; // 描述详细的任务2小时
    if (input.length > 20) return 1; // 中等任务1小时
    return 0.5; // 默认30分钟
  }

  /**
   * 提取截止日期
   */
  private extractDueDate(input: string): string | undefined {
    const today = new Date();
    
    // 检查相对日期关键词
    if (this.dateKeywords.today.some(keyword => input.includes(keyword))) {
      return today.toISOString().split('T')[0];
    }
    
    if (this.dateKeywords.tomorrow.some(keyword => input.includes(keyword))) {
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      return tomorrow.toISOString().split('T')[0];
    }
    
    if (this.dateKeywords.dayAfterTomorrow.some(keyword => input.includes(keyword))) {
      const dayAfter = new Date(today);
      dayAfter.setDate(today.getDate() + 2);
      return dayAfter.toISOString().split('T')[0];
    }
    
    if (this.dateKeywords.nextWeek.some(keyword => input.includes(keyword))) {
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      return nextWeek.toISOString().split('T')[0];
    }

    // 检查本周/下周的具体星期
    const weekdayPatterns = [
      { pattern: /本周([一二三四五六日天])/, offset: 0 },
      { pattern: /下周([一二三四五六日天])/, offset: 7 },
      { pattern: /周([一二三四五六日天])/, offset: 0 }
    ];

    const weekdayMap: { [key: string]: number } = {
      '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0
    };

    for (const { pattern, offset } of weekdayPatterns) {
      const match = input.match(pattern);
      if (match) {
        const targetWeekday = weekdayMap[match[1]];
        const currentWeekday = today.getDay();
        let daysToAdd = targetWeekday - currentWeekday + offset;
        
        if (offset === 0 && daysToAdd <= 0) {
          daysToAdd += 7; // 如果是本周但已过去，则指向下周
        }
        
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + daysToAdd);
        return targetDate.toISOString().split('T')[0];
      }
    }
    
    // 检查具体日期格式 (YYYY-MM-DD, MM-DD, DD号等)
    const datePatterns = [
      { pattern: /(\d{4})-(\d{1,2})-(\d{1,2})/, type: 'full' },
      { pattern: /(\d{1,2})-(\d{1,2})/, type: 'month-day' },
      { pattern: /(\d{1,2})号/, type: 'day' },
      { pattern: /(\d{1,2})月(\d{1,2})日/, type: 'chinese' }
    ];
    
    for (const { pattern, type } of datePatterns) {
      const match = input.match(pattern);
      if (match) {
        try {
          let year = today.getFullYear();
          let month: number;
          let day: number;

          switch (type) {
            case 'full':
              year = parseInt(match[1]);
              month = parseInt(match[2]);
              day = parseInt(match[3]);
              break;
            case 'month-day':
              month = parseInt(match[1]);
              day = parseInt(match[2]);
              break;
            case 'day':
              month = today.getMonth() + 1;
              day = parseInt(match[1]);
              // 如果日期已过，则指向下个月
              if (day <= today.getDate()) {
                month += 1;
                if (month > 12) {
                  month = 1;
                  year += 1;
                }
              }
              break;
            case 'chinese':
              month = parseInt(match[1]);
              day = parseInt(match[2]);
              break;
            default:
              continue;
          }

          // 验证日期有效性
          const targetDate = new Date(year, month - 1, day);
          if (targetDate.getFullYear() === year && 
              targetDate.getMonth() === month - 1 && 
              targetDate.getDate() === day) {
            return targetDate.toISOString().split('T')[0];
          }
        } catch (error) {
          console.warn('日期解析错误:', error);
        }
      }
    }
    
    return undefined;
  }

  /**
   * 提取标签
   */
  private extractTags(input: string): string[] {
    const tags: string[] = [];
    
    // 工作相关标签
    if (/工作|项目|会议|报告|文档/.test(input)) {
      tags.push('工作');
    }
    
    // 学习相关标签
    if (/学习|课程|培训|阅读|研究/.test(input)) {
      tags.push('学习');
    }
    
    // 生活相关标签
    if (/购物|家务|运动|健身|娱乐/.test(input)) {
      tags.push('生活');
    }
    
    // 健康相关标签
    if (/医院|体检|锻炼|健身|跑步/.test(input)) {
      tags.push('健康');
    }
    
    return tags;
  }

  /**
   * 提取时间偏好
   */
  private extractTimeOfDay(input: string): 'morning' | 'afternoon' | 'evening' | 'anytime' {
    for (const [timeOfDay, keywords] of Object.entries(this.timeKeywords)) {
      if (keywords.some(keyword => input.includes(keyword))) {
        return timeOfDay as 'morning' | 'afternoon' | 'evening';
      }
    }
    return 'anytime';
  }

  /**
   * 提取紧急程度
   */
  private extractUrgency(input: string): boolean {
    const urgentKeywords = ['紧急', '急', '马上', '立即', '赶紧', '快'];
    return urgentKeywords.some(keyword => input.includes(keyword));
  }

  /**
   * 获取解析建议
   */
  getParsingTips(): string[] {
    return [
      '可以说"明天上午写报告，大概需要2小时"',
      '可以说"紧急：今天下午开会"',
      '可以说"下周学习新技术，不急"',
      '可以说"本月底前完成项目文档"',
      '支持时间：今天、明天、下周等',
      '支持优先级：紧急、重要、不急等',
      '支持时长：2小时、30分钟等'
    ];
  }
}

// 导出单例实例
export const nlpProcessor = new NaturalLanguageProcessor();