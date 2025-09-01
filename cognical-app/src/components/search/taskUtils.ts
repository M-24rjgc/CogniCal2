import { Task } from '../../types/Task';

/**
 * 获取优先级对应的颜色
 */
export const getPriorityColor = (priority: string): string => {
  switch (priority) {
    case 'high':
      return 'text-red-600 bg-red-50 border-red-200';
    case 'medium':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'low':
      return 'text-green-600 bg-green-50 border-green-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
};

/**
 * 获取状态徽章样式
 */
export const getStatusBadge = (status: string): { text: string; className: string } => {
  switch (status) {
    case 'completed':
      return {
        text: '已完成',
        className: 'bg-green-100 text-green-800 border-green-200'
      };
    case 'in-progress':
      return {
        text: '进行中',
        className: 'bg-blue-100 text-blue-800 border-blue-200'
      };
    case 'pending':
      return {
        text: '待办',
        className: 'bg-gray-100 text-gray-800 border-gray-200'
      };
    case 'cancelled':
      return {
        text: '已取消',
        className: 'bg-red-100 text-red-800 border-red-200'
      };
    default:
      return {
        text: '未知',
        className: 'bg-gray-100 text-gray-800 border-gray-200'
      };
  }
};

/**
 * 获取优先级徽章样式
 */
export const getPriorityBadge = (priority: string): { text: string; className: string } => {
  switch (priority) {
    case 'high':
      return {
        text: '高',
        className: 'bg-red-100 text-red-800 border-red-200'
      };
    case 'medium':
      return {
        text: '中',
        className: 'bg-yellow-100 text-yellow-800 border-yellow-200'
      };
    case 'low':
      return {
        text: '低',
        className: 'bg-green-100 text-green-800 border-green-200'
      };
    default:
      return {
        text: '无',
        className: 'bg-gray-100 text-gray-800 border-gray-200'
      };
  }
};

/**
 * 格式化日期显示
 */
export const formatDate = (dateString: string): string => {
  if (!dateString) return '';
  
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return '今天';
    } else if (diffDays === 1) {
      return '明天';
    } else if (diffDays === -1) {
      return '昨天';
    } else if (diffDays > 0 && diffDays <= 7) {
      return `${diffDays}天后`;
    } else if (diffDays < 0 && diffDays >= -7) {
      return `${Math.abs(diffDays)}天前`;
    } else {
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
  } catch (error) {
    return dateString;
  }
};

/**
 * 高亮搜索关键词
 */
export const highlightSearchTerm = (text: string, searchTerm: string): string => {
  if (!searchTerm || !text) return text;
  
  const regex = new RegExp(`(${searchTerm})`, 'gi');
  return text.replace(regex, '<mark class="bg-yellow-200 px-1 rounded">$1</mark>');
};

/**
 * 计算任务摘要统计
 */
export const calculateTaskSummary = (tasks: Task[]) => {
  const now = new Date();
  
  return {
    total: tasks.length,
    completed: tasks.filter(task => task.status === 'completed').length,
    inProgress: tasks.filter(task => task.status === 'in-progress').length,
    pending: tasks.filter(task => task.status === 'pending').length,
    overdue: tasks.filter(task => {
      if (!task.dueDate || task.status === 'completed') return false;
      return new Date(task.dueDate) < now;
    }).length
  };
};

/**
 * 检查任务是否逾期
 */
export const isTaskOverdue = (task: Task): boolean => {
  if (!task.dueDate || task.status === 'completed') return false;
  return new Date(task.dueDate) < new Date();
};

/**
 * 获取任务的显示标题（截断长标题）
 */
export const getDisplayTitle = (title: string, maxLength: number = 50): string => {
  if (title.length <= maxLength) return title;
  return title.substring(0, maxLength) + '...';
};

/**
 * 获取任务的显示描述（截断长描述）
 */
export const getDisplayDescription = (description: string, maxLength: number = 100): string => {
  if (!description) return '';
  if (description.length <= maxLength) return description;
  return description.substring(0, maxLength) + '...';
};