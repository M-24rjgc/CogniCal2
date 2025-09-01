import React from 'react';
import { Task } from '../../types/Task';
import TaskCard from './TaskCard';

interface TaskGridViewProps {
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

export default function TaskGridView({
  tasks,
  selectedTasks = [],
  searchTerm = '',
  onTaskSelect,
  onView,
  onEdit,
  onToggleComplete,
  onDelete,
  className = ''
}: TaskGridViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <div className="text-lg font-medium mb-2">没有找到匹配的任务</div>
        <div className="text-sm">尝试调整搜索条件或创建新任务</div>
      </div>
    );
  }

  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 ${className}`}>
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          isSelected={selectedTasks.includes(task.id)}
          searchTerm={searchTerm}
          onSelect={onTaskSelect}
          onView={onView}
          onEdit={onEdit}
          onToggleComplete={onToggleComplete}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}