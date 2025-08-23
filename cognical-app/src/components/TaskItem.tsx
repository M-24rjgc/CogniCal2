import React, { memo, useCallback } from 'react';
import { 
  CheckCircle2,
  Play,
  Clock,
  Calendar,
  Edit3,
  Trash2
} from 'lucide-react';
import { Button } from './ui/button';
import { Task } from '../types/Task';
import { directDeleteConfirm } from '../lib/dialog/DirectDeleteConfirm';

interface TaskItemProps {
  task: Task;
  isSelected: boolean;
  onSelect: (taskId: number, checked: boolean) => void;
  onStatusChange: (taskId: number, currentStatus: string) => void;
  onEdit: (taskId: number) => void;
  onDelete: (taskId: number) => void;
  onTaskClick: (taskId: number) => void;
}

const TaskItem = memo(({ 
  task, 
  isSelected, 
  onSelect, 
  onStatusChange, 
  onEdit, 
  onDelete, 
  onTaskClick 
}: TaskItemProps) => {
  const handleSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onSelect(task.id, e.target.checked);
  }, [task.id, onSelect]);

  const handleStatusChange = useCallback(() => {
    onStatusChange(task.id, task.status);
  }, [task.id, task.status, onStatusChange]);

  const handleEdit = useCallback(() => {
    console.log('编辑按钮被点击，任务ID:', task.id);
    onEdit(task.id);
  }, [task.id, onEdit]);

  const handleDelete = useCallback(async () => {
    console.log('=== 删除按钮被点击 ===');
    console.log('任务ID:', task.id);
    console.log('任务标题:', task.title);
    
    try {
      const confirmed = await directDeleteConfirm();
      console.log('确认结果:', confirmed);
      
      if (confirmed) {
        console.log('开始执行删除操作...');
        onDelete(task.id);
        console.log('删除函数已调用');
      } else {
        console.log('用户取消删除');
      }
    } catch (error) {
      console.error('删除过程出错:', error);
    }
  }, [task.id, task.title, onDelete]);

  const handleTaskClick = useCallback(() => {
    onTaskClick(task.id);
  }, [task.id, onTaskClick]);

  const getPriorityColor = (priority: string | number) => {
    const priorityStr = typeof priority === 'number' 
      ? (priority === 3 ? 'high' : priority === 2 ? 'medium' : 'low')
      : priority;
    
    switch (priorityStr) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-blue-600 bg-blue-50 border-blue-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'in-progress': return <Play className="w-4 h-4 text-blue-600" />;
      case 'pending': return <Clock className="w-4 h-4 text-gray-600" />;
      default: return <Clock className="w-4 h-4 text-gray-600" />;
    }
  };

  return (
    <div
      className={`flex items-center p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors ${
        isSelected ? 'ring-2 ring-blue-500 bg-blue-50' : ''
      }`}
    >
      {/* 选择框 */}
      <input
        type="checkbox"
        checked={isSelected}
        onChange={handleSelect}
        className="mr-3 rounded"
      />

      {/* 状态图标 */}
      <button
        onClick={handleStatusChange}
        className="mr-3 p-1 hover:bg-white rounded transition-colors"
        title="点击切换状态"
      >
        {getStatusIcon(task.status)}
      </button>

      {/* 任务信息 */}
      <div 
        className="flex-1 cursor-pointer"
        onClick={handleTaskClick}
      >
        <div className="flex items-center justify-between mb-1">
          <h4 className={`font-medium ${task.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-900'}`}>
            {task.title}
          </h4>
          <div className="flex items-center space-x-2">
            {/* 优先级标签 */}
            <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getPriorityColor(task.priority)}`}>
              {typeof task.priority === 'number' 
                ? (task.priority === 3 ? '高' : task.priority === 2 ? '中' : '低')
                : (task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低')
              }
            </span>
            
            {/* 截止日期 */}
            {task.dueDate && (
              <span className="flex items-center text-xs text-gray-500">
                <Calendar className="w-3 h-3 mr-1" />
                {new Date(task.dueDate).toLocaleDateString('zh-CN')}
              </span>
            )}
            
            {/* 预估时间 */}
            <span className="flex items-center text-xs text-gray-500">
              <Clock className="w-3 h-3 mr-1" />
              {task.estimatedTime}h
            </span>
          </div>
        </div>
        
        {/* 描述和标签 */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600 truncate">
            {task.description || '无描述'}
          </p>
          <div className="flex items-center space-x-1">
            {task.tags?.slice(0, 2).map((tag: string, index: number) => (
              <span key={index} className="px-1 py-0.5 bg-blue-100 text-blue-700 rounded text-xs">
                {tag}
              </span>
            ))}
            {task.tags && task.tags.length > 2 && (
              <span className="text-xs text-gray-500">+{task.tags.length - 2}</span>
            )}
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div className="flex items-center space-x-1 ml-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={handleEdit}
          className="p-2"
        >
          <Edit3 className="w-4 h-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={handleDelete}
          className="p-2 text-red-600 hover:text-red-700"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
});

TaskItem.displayName = 'TaskItem';

export default TaskItem;