import React from 'react';
import { Task } from '../../types/Task';
import { Card, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Calendar, Clock, User, Tag } from 'lucide-react';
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

interface TaskListViewProps {
  tasks: Task[];
  selectedTasks?: number[];
  searchTerm?: string;
  onTaskSelect?: (taskId: number, selected: boolean) => void;
  onView?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  className?: string;
}

export default function TaskListView({
  tasks,
  selectedTasks = [],
  searchTerm = '',
  onTaskSelect,
  onView,
  onEdit,
  onToggleComplete,
  onDelete,
  className = ''
}: TaskListViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <div className="text-lg font-medium mb-2">没有找到匹配的任务</div>
        <div className="text-sm">尝试调整搜索条件或创建新任务</div>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {tasks.map((task) => {
        const statusBadge = getStatusBadge(task.status);
        const priorityBadge = getPriorityBadge(task.priority);
        const isOverdue = isTaskOverdue(task);
        const isSelected = selectedTasks.includes(task.id);

        return (
          <div
            key={task.id}
            className={`bg-white rounded-lg border p-4 hover:shadow-sm transition-shadow ${
              isOverdue ? 'border-red-300 bg-red-50' : 'border-gray-200'
            }`}
          >
            <div className="flex items-start space-x-4">
              {/* 选择框 */}
              {onTaskSelect && (
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={(e) => onTaskSelect(task.id, e.target.checked)}
                  className="mt-1"
                />
              )}

              {/* 任务内容 */}
              <div className="flex-1 min-w-0">
                {/* 标题和状态 */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h3 
                      className="font-medium text-gray-900 cursor-pointer hover:text-blue-600 mb-1"
                      onClick={() => onView?.(task)}
                      dangerouslySetInnerHTML={{
                        __html: highlightSearchTerm(getDisplayTitle(task.title, 80), searchTerm)
                      }}
                    />
                    
                    <div className="flex items-center space-x-2">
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

                {/* 描述 */}
                {task.description && (
                  <p 
                    className="text-sm text-gray-600 mb-3"
                    dangerouslySetInnerHTML={{
                      __html: highlightSearchTerm(getDisplayDescription(task.description, 150), searchTerm)
                    }}
                  />
                )}

                {/* 日期和时间信息 */}
                <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-3">
                  {task.dueDate && (
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 mr-1" />
                      <span className={isOverdue ? 'text-red-600 font-medium' : ''}>
                        截止: {formatDate(task.dueDate)}
                      </span>
                    </div>
                  )}
                  
                  {task.estimatedTime && (
                    <div className="flex items-center">
                      <Clock className="w-4 h-4 mr-1" />
                      预估: {task.estimatedTime}小时
                    </div>
                  )}
                  
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    创建: {formatDate(task.createdAt)}
                  </div>
                </div>

                {/* 标签 */}
                {task.tags && task.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {task.tags.slice(0, 5).map((tag, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        <Tag className="w-3 h-3 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                    {task.tags.length > 5 && (
                      <Badge variant="secondary" className="text-xs">
                        +{task.tags.length - 5}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}