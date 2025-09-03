import React, { memo, useCallback, useState } from 'react';
import { 
  CheckCircle2,
  Play,
  Clock,
  Calendar,
  Edit3,
  Trash2,
  Star,
  MoreHorizontal,
  GripVertical
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { Task } from '../../types/Task';
import { directDeleteConfirm } from '../../lib/dialog/DirectDeleteConfirm';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { cn } from '../../lib/utils';

interface TaskItemProps {
  task: Task;
  isSelected: boolean;
  onSelect: (taskId: number, checked: boolean) => void;
  onStatusChange: (taskId: number, currentStatus: string) => void;
  onEdit: (taskId: number) => void;
  onDelete: (taskId: string) => void;
  onTaskClick: (taskId: number) => void;
  dragHandleProps?: React.HTMLAttributes<HTMLDivElement>;
  isDragging?: boolean;
}

const TaskItem = memo(({ 
  task, 
  isSelected, 
  onSelect, 
  onStatusChange, 
  onEdit, 
  onDelete, 
  onTaskClick,
  dragHandleProps,
  isDragging = false
}: TaskItemProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const handleSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onSelect(task.id, e.target.checked);
  }, [task.id, onSelect]);

  const handleStatusChange = useCallback(async () => {
    setIsLoading(true);
    try {
      await onStatusChange(task.id, task.status);
    } finally {
      setIsLoading(false);
    }
  }, [task.id, task.status, onStatusChange]);

  const handleEdit = useCallback(() => {
    console.log('编辑按钮被点击，任务ID:', task.id);
    onEdit(task.id);
  }, [task.id, onEdit]);

  const handleDelete = useCallback(async () => {
    console.log('=== 删除按钮被点击 ===');
    console.log('任务ID:', task.id);
    console.log('任务标题:', task.title);
    
    setIsLoading(true);
    try {
      const confirmed = await directDeleteConfirm();
      console.log('确认结果:', confirmed);
      
      if (confirmed) {
        console.log('开始执行删除操作...');
        await onDelete(String(task.id));
        console.log('删除函数已调用');
      } else {
        console.log('用户取消删除');
      }
    } catch (error) {
      console.error('删除过程出错:', error);
    } finally {
      setIsLoading(false);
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
    const iconProps = "w-4 h-4";
    const commonClass = `${iconProps} transition-colors duration-200`;
    
    switch (status) {
      case 'completed': 
        return <CheckCircle2 className={`${commonClass} text-green-600 hover:text-green-700`} />;
      case 'in-progress': 
        return (
          <div className="relative">
            <Play className={`${commonClass} text-blue-600 hover:text-blue-700`} />
            {isLoading && (
              <div className="absolute inset-0 animate-pulse bg-blue-200 rounded-full" />
            )}
          </div>
        );
      case 'pending': 
        return <Clock className={`${commonClass} text-gray-600 hover:text-gray-700`} />;
      default: 
        return <Clock className={`${commonClass} text-gray-600 hover:text-gray-700`} />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-200">已完成</Badge>;
      case 'in-progress':
        return <Badge variant="default" className="bg-blue-100 text-blue-800 hover:bg-blue-200">进行中</Badge>;
      case 'pending':
        return <Badge variant="outline" className="border-gray-300 text-gray-600 hover:bg-gray-50">待办</Badge>;
      default:
        return <Badge variant="outline">未知</Badge>;
    }
  };

  const getDueDateDisplay = () => {
    if (!task.dueDate) return null;
    
    const dueDate = new Date(task.dueDate);
    const now = new Date();
    const diffTime = dueDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let colorClass = 'text-gray-500';
    let label = dueDate.toLocaleDateString('zh-CN');
    
    if (diffDays < 0) {
      colorClass = 'text-red-600';
      label = `已逾期 ${Math.abs(diffDays)} 天`;
    } else if (diffDays === 0) {
      colorClass = 'text-orange-600';
      label = '今天到期';
    } else if (diffDays === 1) {
      colorClass = 'text-yellow-600';
      label = '明天到期';
    } else if (diffDays <= 3) {
      colorClass = 'text-yellow-500';
      label = `${diffDays} 天后到期`;
    }
    
    return (
      <span className={`flex items-center text-xs ${colorClass} transition-colors`}>
        <Calendar className="w-3 h-3 mr-1" />
        {label}
      </span>
    );
  };

  return (
    <div
      className={cn(
        "group relative flex items-center p-4 rounded-lg border transition-all duration-200 ease-in-out",
        "hover:shadow-md hover:border-blue-200 hover:bg-blue-50/30",
        isSelected && "ring-2 ring-blue-500 bg-blue-50 border-blue-300",
        task.status === 'completed' && "opacity-75",
        isLoading && "opacity-50 pointer-events-none"
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* 拖拽手柄 */}
      <div 
        className={cn(
          "mr-2 transition-opacity duration-200",
          (isHovered || isSelected || isDragging) ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}
        {...(dragHandleProps || {})}
      >
        <GripVertical 
          className="w-4 h-4 text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing transition-colors" 
        />
      </div>

      {/* 选择框 */}
      <div className="relative mr-3">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={handleSelect}
          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 focus:ring-2 focus:ring-offset-0 transition-colors"
          disabled={isLoading}
        />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* 状态按钮 */}
      <button
        onClick={handleStatusChange}
        disabled={isLoading}
        className={cn(
          "mr-3 p-2 rounded-full transition-all duration-200 ease-in-out",
          "hover:bg-white hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2",
          isLoading && "animate-pulse"
        )}
        title="点击切换状态"
      >
        {getStatusIcon(task.status)}
      </button>

      {/* 任务主体内容 */}
      <div 
        className="flex-1 cursor-pointer min-w-0"
        onClick={handleTaskClick}
      >
        {/* 标题和状态行 */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-3 flex-1 min-w-0">
            <h4 className={cn(
              "font-medium text-sm transition-all duration-200 truncate",
              task.status === 'completed' 
                ? "line-through text-gray-500" 
                : "text-gray-900 group-hover:text-blue-900"
            )}>
              {task.title}
            </h4>
            {task.status === 'completed' && (
              <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
            )}
          </div>
          
          <div className="flex items-center space-x-2 flex-shrink-0">
            {getStatusBadge(task.status)}
            {/* 优先级标签 */}
            <span className={cn(
              "px-2 py-1 rounded-full text-xs font-medium border transition-colors",
              getPriorityColor(task.priority)
            )}>
              {typeof task.priority === 'number' 
                ? (task.priority === 3 ? '高' : task.priority === 2 ? '中' : '低')
                : (task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低')
              }
            </span>
          </div>
        </div>
        
        {/* 描述和元数据 */}
        <div className="flex items-center justify-between text-sm">
          <p className="text-gray-600 truncate flex-1 mr-4">
            {task.description || '无描述'}
          </p>
          
          <div className="flex items-center space-x-3 text-xs text-gray-500 flex-shrink-0">
            {/* 截止日期 */}
            {getDueDateDisplay()}
            
            {/* 预估时间 */}
            <span className="flex items-center">
              <Clock className="w-3 h-3 mr-1" />
              {task.estimatedTime}h
            </span>
          </div>
        </div>
        
        {/* 标签 */}
        {task.tags && task.tags.length > 0 && (
          <div className="flex items-center space-x-1 mt-2">
            {task.tags.slice(0, 3).map((tag: string, index: number) => (
              <Badge 
                key={index} 
                variant="secondary" 
                className="text-xs px-2 py-0.5 bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
              >
                {tag}
              </Badge>
            ))}
            {task.tags.length > 3 && (
              <span className="text-xs text-gray-500 px-1">+{task.tags.length - 3}</span>
            )}
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <div className={cn(
        "flex items-center space-x-1 ml-3 transition-opacity duration-200",
        !isHovered && !isSelected && "opacity-0 group-hover:opacity-100"
      )}>
        {/* 更多操作菜单 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="p-2 h-8 w-8 hover:bg-white hover:shadow-sm transition-all duration-200"
              disabled={isLoading}
            >
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={handleEdit} className="flex items-center">
              <Edit3 className="w-4 h-4 mr-2" />
              编辑任务
            </DropdownMenuItem>
            <DropdownMenuItem 
              onClick={() => {
                // 快速复制任务
                const newTask = {
                  ...task,
                  title: `${task.title} (复制)`,
                  status: 'pending' as const
                };
                // 这里可以添加复制功能
              }}
              className="flex items-center"
            >
              <Star className="w-4 h-4 mr-2" />
              复制任务
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={handleDelete}
              className="flex items-center text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              删除任务
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* 加载遮罩 */}
      {isLoading && (
        <div className="absolute inset-0 bg-white/50 rounded-lg flex items-center justify-center">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span>处理中...</span>
          </div>
        </div>
      )}
    </div>
  );
});

TaskItem.displayName = 'TaskItem';

export default TaskItem;