/**
 * 任务搜索结果组件
 * 显示高级搜索和过滤的结果
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Search, 
  List, 
  Grid, 
  Calendar, 
  Clock, 
  User, 
  Tag, 
  Flag,
  MoreHorizontal,
  Eye,
  Edit3,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Task } from '../../types/Task';
import TaskSummary from '../search/TaskSummary';
import TaskListView from '../search/TaskListView';
import TaskGridView from '../search/TaskGridView';

interface TaskSearchResultsProps {
  tasks: Task[];
  totalCount: number;
  searchQuery?: string;
  onTaskSelect: (taskId: number) => void;
  onTaskEdit: (taskId: number) => void;
  onTaskDelete: (taskId: number) => void;
  onTaskComplete: (taskId: number) => void;
  className?: string;
}

type ViewMode = 'list' | 'grid';

export default function TaskSearchResults({
  tasks,
  totalCount,
  searchQuery,
  onTaskSelect,
  onTaskEdit,
  onTaskDelete,
  onTaskComplete,
  className = ''
}: TaskSearchResultsProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());

  // 任务选择处理
  const handleTaskSelect = (taskId: number) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  // 适配器函数：将子组件的选择事件转换为父组件期望的格式
  const handleChildTaskSelect = (taskId: number, selected: boolean) => {
    if (selected) {
      onTaskSelect(taskId);
    }
    handleTaskSelect(taskId);
  };

  // 转换为数组格式供子组件使用
  const selectedTaskIds = Array.from(selectedTasks);





  return (
    <Card className={`w-full ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Search className="w-5 h-5" />
            <span>搜索结果</span>
            {searchQuery && (
              <Badge variant="outline">
                "{searchQuery}"
              </Badge>
            )}
          </CardTitle>

          <div className="flex items-center space-x-2">
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('list')}
            >
              <List className="w-4 h-4" />
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('grid')}
            >
              <Grid className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <TaskSummary tasks={tasks} />
      </CardHeader>

      <CardContent>
        {tasks.length === 0 ? (
          <div className="text-center py-12">
            <Search className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">
              {searchQuery ? `没有找到包含 "${searchQuery}" 的任务` : '没有找到匹配的任务'}
            </p>
          </div>
        ) : (
          <>
            {viewMode === 'list' ? (
              <TaskListView
                tasks={tasks}
                searchTerm={searchQuery}
                selectedTasks={selectedTaskIds}
                onTaskSelect={handleChildTaskSelect}
                onEdit={(task) => onTaskEdit(task.id)}
                onToggleComplete={(task) => onTaskComplete(task.id)}
                onDelete={(task) => onTaskDelete(task.id)}
              />
            ) : (
              <TaskGridView
                tasks={tasks}
                searchTerm={searchQuery}
                selectedTasks={selectedTaskIds}
                onTaskSelect={handleChildTaskSelect}
                onEdit={(task) => onTaskEdit(task.id)}
                onToggleComplete={(task) => onTaskComplete(task.id)}
                onDelete={(task) => onTaskDelete(task.id)}
              />
            )}
            
            {selectedTasks.size > 0 && (
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700">
                  已选择 {selectedTasks.size} 个任务
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}