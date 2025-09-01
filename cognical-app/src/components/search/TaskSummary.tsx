import React from 'react';
import { Task } from '../../types/Task';
import { calculateTaskSummary } from './taskUtils';

interface TaskSummaryProps {
  tasks: Task[];
  className?: string;
}

export default function TaskSummary({ tasks, className = '' }: TaskSummaryProps) {
  const summary = calculateTaskSummary(tasks);

  return (
    <div className={`grid grid-cols-2 md:grid-cols-5 gap-4 ${className}`}>
      <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
        <div className="text-2xl font-bold text-blue-600">{summary.total}</div>
        <div className="text-sm text-blue-600">总计</div>
      </div>
      
      <div className="bg-green-50 p-3 rounded-lg border border-green-200">
        <div className="text-2xl font-bold text-green-600">{summary.completed}</div>
        <div className="text-sm text-green-600">已完成</div>
      </div>
      
      <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
        <div className="text-2xl font-bold text-yellow-600">{summary.inProgress}</div>
        <div className="text-sm text-yellow-600">进行中</div>
      </div>
      
      <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
        <div className="text-2xl font-bold text-gray-600">{summary.pending}</div>
        <div className="text-sm text-gray-600">待办</div>
      </div>
      
      <div className="bg-red-50 p-3 rounded-lg border border-red-200">
        <div className="text-2xl font-bold text-red-600">{summary.overdue}</div>
        <div className="text-sm text-red-600">已逾期</div>
      </div>
    </div>
  );
}