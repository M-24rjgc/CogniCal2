import React from 'react';
import { Task } from '../../types/Task';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Button } from '../ui/button';
import { MoreHorizontal, Eye, Edit, Check, Trash2 } from 'lucide-react';

interface TaskActionMenuProps {
  task: Task;
  onView?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  className?: string;
}

export function TaskActionMenu({
  task,
  onView,
  onEdit,
  onToggleComplete,
  onDelete,
  className = ''
}: TaskActionMenuProps) {
  const handleView = () => {
    onView?.(task);
  };

  const handleEdit = () => {
    onEdit?.(task);
  };

  const handleToggleComplete = () => {
    onToggleComplete?.(task);
  };

  const handleDelete = () => {
    if (window.confirm('确定要删除这个任务吗？')) {
      onDelete?.(task);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className={`h-8 w-8 p-0 ${className}`}
        >
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">打开菜单</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {onView && (
          <DropdownMenuItem onClick={handleView}>
            <Eye className="mr-2 h-4 w-4" />
            查看详情
          </DropdownMenuItem>
        )}
        
        {onEdit && (
          <DropdownMenuItem onClick={handleEdit}>
            <Edit className="mr-2 h-4 w-4" />
            编辑
          </DropdownMenuItem>
        )}
        
        {onToggleComplete && (
          <DropdownMenuItem onClick={handleToggleComplete}>
            <Check className="mr-2 h-4 w-4" />
            {task.status === 'completed' ? '标记未完成' : '标记完成'}
          </DropdownMenuItem>
        )}
        
        {onDelete && (
          <DropdownMenuItem 
            onClick={handleDelete}
            className="text-red-600 focus:text-red-600"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            删除
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}