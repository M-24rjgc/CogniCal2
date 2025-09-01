import React from 'react';
import { Task } from '../../types/Task';
import { Badge } from '../ui/badge';
import { Calendar, Clock, Tag } from 'lucide-react';
import { TaskActionMenu } from './TaskActionMenu';
import {
  getStatusBadge,
  getPriorityBadge,
  formatDate,
  highlightSearchTerm,
  isTaskOverdue,
  getDisplayTitle,
  getDisplayDescription
} from './taskUtils';

interface TaskCardProps {
  task: Task;
  isSelected?: boolean;
  searchTerm?: string;
  onSelect?: (taskId: number, selected: boolean) => void;
  onView?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  className?: string;
}

export default function TaskCard({
  task,
  isSelected = false,
  searchTerm = '',
  onSelect,
  onView,
  onEdit,
  onToggleComplete,
  onDelete,
  className = ''
}: TaskCardProps) {
  const statusBadge = getStatusBadge(task.status);
  const priorityBadge = getPriorityBadge(task.priority);
  const isOverdue = isTaskOverdue(task);

  const handleSelectChange = (checked: boolean) => {
    onSelect?.(task.id, checked);
  };

  return (
    <div className={`bg-white rounded-lg border p-4 hover:shadow-md transition-shadow ${
      isOverdue ? 'border-red-300 bg-red-50' : 'border-gray-200'
    } ${className}`}>
      {/* 卡片头部 */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-2">
          {onSelect && (
            <input
              type="checkbox"
              checked={isSelected}
              onChange={(e) => {
                 e.stopPropagation();
                 onSelect?.(task.id, e.target.checked);
               }}
              className="rounded mt-1"
            />
          )}
          <div className="flex space-x-2">
            <Badge 
              variant="outline" 
              className={`text-xs ${statusBadge.className}`}
            >
              {statusBadge.text}
            </Badge>
            <Badge 
              variant="outline" 
              className={`text-xs ${priorityBadge.className}`}
            >
              {priorityBadge.text}
            </Badge>
          </div>
        </div>
        
        <TaskActionMenu
          task={task}
          onView={onView}
          onEdit={onEdit}
          onToggleComplete={onToggleComplete}
          onDelete={onDelete}
        />
      </div>

      {/* 任务标题 */}
      <h3 
        className="font-medium text-gray-900 mb-2 cursor-pointer hover:text-blue-600"
        onClick={() => onView?.(task)}
        dangerouslySetInnerHTML={{
          __html: highlightSearchTerm(getDisplayTitle(task.title), searchTerm)
        }}
      />

      {/* 任务描述 */}
      {task.description && (
        <p 
          className="text-sm text-gray-600 mb-3"
          dangerouslySetInnerHTML={{
            __html: highlightSearchTerm(getDisplayDescription(task.description), searchTerm)
          }}
        />
      )}

      {/* 日期信息 */}
      <div className="space-y-2 mb-3">
        {task.dueDate && (
          <div className="flex items-center text-sm text-gray-500">
            <Calendar className="w-4 h-4 mr-1" />
            <span className={isOverdue ? 'text-red-600 font-medium' : ''}>
              截止: {formatDate(task.dueDate)}
            </span>
          </div>
        )}
        
        {task.estimatedTime && (
          <div className="flex items-center text-sm text-gray-500">
            <Clock className="w-4 h-4 mr-1" />
            预估: {task.estimatedTime}小时
          </div>
        )}
        
        <div className="flex items-center text-sm text-gray-500">
          <Calendar className="w-4 h-4 mr-1" />
          创建: {formatDate(task.createdAt)}
        </div>
      </div>

      {/* 标签 */}
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((tag, index) => (
            <Badge key={index} variant="secondary" className="text-xs">
              <Tag className="w-3 h-3 mr-1" />
              {tag}
            </Badge>
          ))}
          {task.tags.length > 3 && (
            <Badge variant="secondary" className="text-xs">
              +{task.tags.length - 3}
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}