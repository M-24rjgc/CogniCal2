import { invoke } from '@tauri-apps/api/core';
import { serviceLocator } from './services/ServiceLocator';

// 检查是否在Tauri环境中
const isTauri = typeof window !== 'undefined' && (window as any).__TAURI__;

export interface Task {
  id: number;
  title: string;
  description?: string;
  priority: number;
  energy_level: number;
  estimated_duration: number;
  due_date?: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ParsedTask {
  title: string;
  priority: number;
  energy_level: number;
  estimated_duration: number;
  suggestions: {
    priority_reason: string;
    energy_reason: string;
    duration_reason: string;
  };
}

// 智能解析自然语言输入
export async function parseNaturalLanguage(input: string): Promise<ParsedTask> {
  if (isTauri) {
    return await serviceLocator.getErrorHandler().handleTauriCommand(
      () => invoke('parse_natural_language', { input }),
      {
        showNotification: true,
        logError: true,
        retryCount: 1
      }
    );
  } else {
    // 浏览器环境下的模拟解析
    return simulateNaturalLanguageParsing(input);
  }
}

// 模拟自然语言解析（用于开发和测试）
function simulateNaturalLanguageParsing(input: string): ParsedTask {
  const inputLower = input.toLowerCase();
  let priority = 1;
  let energy_level = 1;
  let estimated_duration = 30;
  
  // 优先级判断
  if (inputLower.includes('紧急') || inputLower.includes('重要') || inputLower.includes('急')) {
    priority = 3;
  } else if (inputLower.includes('一般') || inputLower.includes('普通')) {
    priority = 2;
  }
  
  // 精力需求判断
  if (inputLower.includes('复杂') || inputLower.includes('困难') || inputLower.includes('重要')) {
    energy_level = 3;
  } else if (inputLower.includes('简单') || inputLower.includes('轻松')) {
    energy_level = 1;
  } else {
    energy_level = 2;
  }
  
  // 时间估算
  if (inputLower.includes('小时')) {
    const match = inputLower.match(/(\d+)\s*小时/);
    if (match) {
      estimated_duration = parseInt(match[1]) * 60;
    }
  } else if (inputLower.includes('分钟')) {
    const match = inputLower.match(/(\d+)\s*分钟/);
    if (match) {
      estimated_duration = parseInt(match[1]);
    }
  }
  
  // 提取任务标题
  let title = input.trim();
  // 移除时间相关的词汇
  title = title.replace(/明天|今天|下午|上午|晚上|大概|需要|\d+小时|\d+分钟/g, '').trim();
  if (title.length > 50) {
    title = title.substring(0, 47) + '...';
  }
  
  return {
    title: title || '新任务',
    priority,
    energy_level,
    estimated_duration,
    suggestions: {
      priority_reason: getPriorityReason(priority),
      energy_reason: getEnergyReason(energy_level),
      duration_reason: `基于任务描述估算需要 ${estimated_duration} 分钟`,
    },
  };
}

function getPriorityReason(priority: number): string {
  switch (priority) {
    case 3: return '检测到紧急或重要关键词，设为高优先级';
    case 2: return '任务具有一定重要性，设为中优先级';
    default: return '常规任务，设为低优先级';
  }
}

function getEnergyReason(energy: number): string {
  switch (energy) {
    case 3: return '任务较为复杂，需要高精力投入';
    case 2: return '任务难度适中，需要中等精力';
    default: return '任务相对简单，精力需求较低';
  }
}

// 模拟数据库操作（暂时使用本地存储）
const TASKS_KEY = 'cognical_tasks';

// 获取所有任务
export async function getTasks(): Promise<Task[]> {
  try {
    const tasksJson = localStorage.getItem(TASKS_KEY);
    return tasksJson ? JSON.parse(tasksJson) : [];
  } catch (error) {
    console.error('获取任务失败:', error);
    return [];
  }
}

// 创建新任务
export async function createTask(task: {
  title: string;
  description?: string;
  priority?: number;
  energy_level?: number;
  estimated_duration?: number;
  due_date?: string;
}): Promise<number> {
  try {
    const tasks = await getTasks();
    const newTask: Task = {
      id: Date.now(), // 简单的ID生成
      title: task.title,
      description: task.description,
      priority: task.priority || 1,
      energy_level: task.energy_level || 1,
      estimated_duration: task.estimated_duration || 30,
      due_date: task.due_date,
      status: 'pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    
    tasks.unshift(newTask);
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    return newTask.id;
  } catch (error) {
    console.error('创建任务失败:', error);
    throw error;
  }
}

// 更新任务
export async function updateTask(
  id: number,
  updates: {
    title?: string;
    description?: string;
    priority?: number;
    energy_level?: number;
    estimated_duration?: number;
    due_date?: string;
    status?: string;
  }
): Promise<void> {
  try {
    const tasks = await getTasks();
    const taskIndex = tasks.findIndex(task => task.id === id);
    
    if (taskIndex === -1) {
      throw new Error('任务不存在');
    }
    
    tasks[taskIndex] = {
      ...tasks[taskIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error('更新任务失败:', error);
    throw error;
  }
}

// 删除任务
export async function deleteTask(id: number): Promise<void> {
  try {
    const tasks = await getTasks();
    const filteredTasks = tasks.filter(task => task.id !== id);
    localStorage.setItem(TASKS_KEY, JSON.stringify(filteredTasks));
  } catch (error) {
    console.error('删除任务失败:', error);
    throw error;
  }
}