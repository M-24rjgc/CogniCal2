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
// 注意：统一使用分钟作为时间单位，避免转换错误
export function convertTauriTaskToStoreTask(tauriTask: any): Task {
  // 输入验证
  if (!tauriTask || typeof tauriTask.id !== 'number') {
    throw new Error('Invalid tauri task data');
  }

  return {
    id: tauriTask.id,
    title: tauriTask.title || '',
    description: tauriTask.description || undefined,
    priority: tauriTask.priority === 3 ? 'high' : tauriTask.priority === 2 ? 'medium' : 'low',
    status: tauriTask.status || 'pending',
    category: tauriTask.category || undefined,
    dueDate: tauriTask.due_date || tauriTask.dueDate || undefined,
    // 保持分钟单位，不进行转换
    estimatedTime: Math.max(0, Math.round(tauriTask.estimated_duration || tauriTask.estimatedTime || 0)),
    actualTime: Math.max(0, Math.round(tauriTask.actual_time || tauriTask.actualTime || 0)),
    completedAt: tauriTask.completed_at || tauriTask.completedAt || undefined,
    createdAt: tauriTask.created_at || tauriTask.createdAt || new Date().toISOString(),
    updatedAt: tauriTask.updated_at || tauriTask.updatedAt || new Date().toISOString(),
    tags: Array.isArray(tauriTask.tags) ? tauriTask.tags : [],
    notes: tauriTask.notes || undefined
  };
}

export function convertStoreTaskToTauriTask(storeTask: Task): any {
  // 输入验证
  if (!storeTask || typeof storeTask.id !== 'number') {
    throw new Error('Invalid store task data');
  }

  return {
    id: storeTask.id,
    title: storeTask.title || '',
    description: storeTask.description || null,
    priority: storeTask.priority === 'high' ? 3 : storeTask.priority === 'medium' ? 2 : 1,
    energy_level: 2, // 默认能量等级
    // 保持分钟单位，不进行转换
    estimated_duration: Math.max(0, Math.round(storeTask.estimatedTime || 0)),
    actual_time: Math.max(0, Math.round(storeTask.actualTime || 0)),
    due_date: storeTask.dueDate || null,
    status: storeTask.status || 'pending',
    created_at: storeTask.createdAt || new Date().toISOString(),
    updated_at: storeTask.updatedAt || new Date().toISOString(),
    completed_at: storeTask.completedAt || null,
    category: storeTask.category || null,
    tags: Array.isArray(storeTask.tags) ? storeTask.tags : [],
    notes: storeTask.notes || null
  };
}
