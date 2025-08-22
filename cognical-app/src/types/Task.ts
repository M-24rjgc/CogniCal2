export interface Task {
  id: number;
  title: string;
  description?: string;
  status: 'pending' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high';
  category?: string;
  dueDate?: string;
  estimatedTime?: number; // 预估时间（分钟）
  actualTime?: number; // 实际时间（分钟）
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
  notes?: string;
}

export type TaskStatus = 'pending' | 'in-progress' | 'completed' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high';

// 类型转换工具函数
export function convertTauriTaskToStoreTask(tauriTask: any): Task {
  return {
    id: tauriTask.id,
    title: tauriTask.title,
    description: tauriTask.description,
    priority: tauriTask.priority === 3 ? 'high' : tauriTask.priority === 2 ? 'medium' : 'low',
    status: tauriTask.status || 'pending',
    category: tauriTask.category,
    dueDate: tauriTask.due_date || tauriTask.dueDate,
    estimatedTime: Math.round((tauriTask.estimated_duration || tauriTask.estimatedTime || 60) / 60), // 转换分钟为小时
    actualTime: Math.round((tauriTask.actual_time || tauriTask.actualTime || 0) / 60), // 转换分钟为小时
    completedAt: tauriTask.completed_at || tauriTask.completedAt,
    createdAt: tauriTask.created_at || tauriTask.createdAt,
    updatedAt: tauriTask.updated_at || tauriTask.updatedAt,
    tags: tauriTask.tags || []
  };
}

export function convertStoreTaskToTauriTask(storeTask: Task): any {
  return {
    id: storeTask.id,
    title: storeTask.title,
    description: storeTask.description,
    priority: storeTask.priority === 'high' ? 3 : storeTask.priority === 'medium' ? 2 : 1,
    energy_level: 2,
    estimated_duration: (storeTask.estimatedTime || 1) * 60, // 转换小时为分钟
    actual_time: (storeTask.actualTime || 0) * 60, // 转换小时为分钟
    due_date: storeTask.dueDate,
    status: storeTask.status,
    created_at: storeTask.createdAt,
    updated_at: storeTask.updatedAt,
    completed_at: storeTask.completedAt
  };
}
