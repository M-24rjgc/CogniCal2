import React from 'react';
import {
  useSortable,
} from '@dnd-kit/sortable';
import {
  CSS,
} from '@dnd-kit/utilities';
import { Task } from '../../types/Task';
import TaskItem from '../core/TaskItem';

interface SortableItemProps {
  task: Task;
  isSelected: boolean;
  onSelect: (taskId: number, checked: boolean) => void;
  onStatusChange: (taskId: number, currentStatus: string) => void;
  onEdit: (taskId: number) => void;
  onDelete: (taskId: number) => void;
  onTaskClick: (taskId: number) => void;
}

export function SortableItem({
  task,
  isSelected,
  onSelect,
  onStatusChange,
  onEdit,
  onDelete,
  onTaskClick,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <TaskItem
        task={task}
        isSelected={isSelected}
        onSelect={onSelect}
        onStatusChange={onStatusChange}
        onEdit={onEdit}
        onDelete={onDelete}
        onTaskClick={onTaskClick}
        dragHandleProps={listeners}
        isDragging={isDragging}
      />
    </div>
  );
}

export default SortableItem;