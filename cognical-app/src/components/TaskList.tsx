import React, { useState, useMemo, useCallback, memo } from 'react';
import { 
  Search, 
  Filter, 
  CheckSquare, 
  Clock, 
  Calendar, 
  AlertCircle,
  MoreHorizontal,
  Trash2,
  Edit3,
  CheckCircle2,
  Play,
  Pause,
  X,
  GripVertical
} from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useTaskStore } from '../store/useTaskStore';
import { Task } from '../types/Task';
import TaskItem from './TaskItem';
import { showConfirmDialog } from '../lib/dialog/ConfirmationDialog';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  SortableItem,
} from './ui/sortable-item';

interface TaskListProps {
  onTaskSelect: (taskId: number) => void;
  onTaskEdit: (taskId: number) => void;
}

type SortOption = 'dueDate' | 'priority' | 'createdAt' | 'title';
type FilterOption = 'all' | 'pending' | 'in-progress' | 'completed' | 'high-priority';

export default function TaskList({ onTaskSelect, onTaskEdit }: TaskListProps) {
  const { tasks, updateTask, deleteTask, reorderTasks } = useTaskStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('dueDate');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [showBatchActions, setShowBatchActions] = useState(false);
  const [activeId, setActiveId] = useState<string | number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 拖拽传感器配置
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // 过滤和排序任务
  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks;

    // 搜索过滤
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query) ||
        task.tags?.some(tag => tag.toLowerCase().includes(query))
      );
    }

    // 状态过滤
    switch (filterBy) {
      case 'pending':
        filtered = filtered.filter(task => task.status === 'pending');
        break;
      case 'in-progress':
        filtered = filtered.filter(task => task.status === 'in-progress');
        break;
      case 'completed':
        filtered = filtered.filter(task => task.status === 'completed');
        break;
      case 'high-priority':
        filtered = filtered.filter(task => 
          (typeof task.priority === 'number' ? task.priority === 3 : task.priority === 'high')
        );
        break;
    }

    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'dueDate':
          if (!a.dueDate && !b.dueDate) return 0;
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
        
        case 'priority':
          const getPriorityValue = (priority: string | number) => {
            if (typeof priority === 'number') return priority;
            return priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;
          };
          return getPriorityValue(b.priority) - getPriorityValue(a.priority);
        
        case 'createdAt':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        
        case 'title':
          return a.title.localeCompare(b.title);
        
        default:
          return 0;
      }
    });

    return filtered;
  }, [tasks, searchQuery, sortBy, filterBy]);

  // 处理任务选择
  const handleTaskSelect = useCallback((taskId: number, checked: boolean) => {
    const newSelected = new Set(selectedTasks);
    if (checked) {
      newSelected.add(taskId);
    } else {
      newSelected.delete(taskId);
    }
    setSelectedTasks(newSelected);
    setShowBatchActions(newSelected.size > 0);
  }, [selectedTasks]);

  // 全选/取消全选
  const handleSelectAll = useCallback((checked: boolean) => {
    if (checked) {
      setSelectedTasks(new Set(filteredAndSortedTasks.map(task => task.id)));
      setShowBatchActions(true);
    } else {
      setSelectedTasks(new Set());
      setShowBatchActions(false);
    }
  }, [filteredAndSortedTasks]);

  // 批量操作
  const handleBatchAction = useCallback(async (action: 'complete' | 'delete' | 'start' | 'pause') => {
    const selectedTaskIds = Array.from(selectedTasks);
    
    switch (action) {
      case 'complete':
        selectedTaskIds.forEach(id => {
          updateTask(id, { status: 'completed' });
        });
        break;
      case 'delete':
        const confirmed = await showConfirmDialog(`确定要删除选中的 ${selectedTaskIds.length} 个任务吗？此操作无法撤销。`, '批量删除任务');
        if (confirmed) {
          selectedTaskIds.forEach(id => {
            deleteTask(id);
          });
        }
        break;
      case 'start':
        selectedTaskIds.forEach(id => {
          updateTask(id, { status: 'in-progress' });
        });
        break;
      case 'pause':
        selectedTaskIds.forEach(id => {
          updateTask(id, { status: 'pending' });
        });
        break;
    }
    
    setSelectedTasks(new Set());
    setShowBatchActions(false);
  }, [selectedTasks, updateTask, deleteTask]);

  // 快速状态切换
  const handleQuickStatusChange = useCallback((taskId: number, currentStatus: string) => {
    let newStatus: string;
    switch (currentStatus) {
      case 'pending':
        newStatus = 'in-progress';
        break;
      case 'in-progress':
        newStatus = 'completed';
        break;
      case 'completed':
        newStatus = 'pending';
        break;
      default:
        newStatus = 'pending';
    }
    updateTask(taskId, { status: newStatus as any });
  }, [updateTask]);

  // 拖拽开始事件
  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id);
    setIsDragging(true);
  }, []);

  // 拖拽结束事件
  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setIsDragging(false);

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = filteredAndSortedTasks.findIndex(task => task.id === active.id);
    const newIndex = filteredAndSortedTasks.findIndex(task => task.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const newOrder = arrayMove(filteredAndSortedTasks, oldIndex, newIndex);
      const taskIds = newOrder.map(task => task.id);
      
      try {
        await reorderTasks(taskIds);
      } catch (error) {
        console.error('拖拽排序失败:', error);
      }
    }
  }, [filteredAndSortedTasks, reorderTasks]);


  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="p-6 space-y-6">
        {/* 页面标题 */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">任务管理</h1>
          <p className="text-gray-600">管理和跟踪您的所有任务</p>
        </div>

        {/* 搜索和过滤栏 */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row gap-4">
              {/* 搜索框 */}
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="搜索任务标题、描述或标签..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* 过滤器 */}
              <Select value={filterBy} onValueChange={(value: FilterOption) => setFilterBy(value)}>
                <SelectTrigger className="w-40">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部任务</SelectItem>
                  <SelectItem value="pending">待办任务</SelectItem>
                  <SelectItem value="in-progress">进行中</SelectItem>
                  <SelectItem value="completed">已完成</SelectItem>
                  <SelectItem value="high-priority">高优先级</SelectItem>
                </SelectContent>
              </Select>

              {/* 排序 */}
              <Select value={sortBy} onValueChange={(value: SortOption) => setSortBy(value)}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dueDate">截止日期</SelectItem>
                  <SelectItem value="priority">优先级</SelectItem>
                  <SelectItem value="createdAt">创建时间</SelectItem>
                  <SelectItem value="title">标题</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* 拖拽提示 */}
        {isDragging && (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="pt-4">
              <div className="flex items-center justify-center text-sm text-blue-700">
                <GripVertical className="w-4 h-4 mr-2" />
                拖拽任务到新位置进行排序
              </div>
            </CardContent>
          </Card>
        )}

        {/* 批量操作栏 */}
        {showBatchActions && (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-700">
                  已选择 {selectedTasks.size} 个任务
                </span>
                <div className="flex items-center space-x-2">
                  <Button size="sm" variant="outline" onClick={() => handleBatchAction('start')}>
                    <Play className="w-4 h-4 mr-1" />
                    开始
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleBatchAction('pause')}>
                    <Pause className="w-4 h-4 mr-1" />
                    暂停
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleBatchAction('complete')}>
                    <CheckCircle2 className="w-4 h-4 mr-1" />
                    完成
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => handleBatchAction('delete')}>
                    <Trash2 className="w-4 h-4 mr-1" />
                    删除
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => {
                    setSelectedTasks(new Set());
                    setShowBatchActions(false);
                  }}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 任务列表 */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center space-x-2">
                <CheckSquare className="w-5 h-5" />
                <span>任务列表 ({filteredAndSortedTasks.length})</span>
              </CardTitle>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={selectedTasks.size === filteredAndSortedTasks.length && filteredAndSortedTasks.length > 0}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm text-gray-600">全选</span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredAndSortedTasks.length === 0 ? (
              <div className="text-center py-12">
                <CheckSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">
                  {searchQuery || filterBy !== 'all' ? '没有找到匹配的任务' : '还没有任务，开始创建您的第一个任务吧！'}
                </p>
              </div>
            ) : (
              <SortableContext 
                items={filteredAndSortedTasks.map(task => task.id)} 
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {filteredAndSortedTasks.map((task) => (
                    <SortableItem
                      key={task.id}
                      task={task}
                      isSelected={selectedTasks.has(task.id)}
                      onSelect={handleTaskSelect}
                      onStatusChange={handleQuickStatusChange}
                      onEdit={onTaskEdit}
                      onDelete={deleteTask}
                      onTaskClick={onTaskSelect}
                    />
                  ))}
                </div>
              </SortableContext>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 拖拽遮罩 */}
      <DragOverlay>
        {activeId ? (
          <div className="opacity-80">
            <TaskItem
              task={filteredAndSortedTasks.find(t => t.id === activeId)!}
              isSelected={false}
              onSelect={() => {}}
              onStatusChange={() => {}}
              onEdit={() => {}}
              onDelete={() => {}}
              onTaskClick={() => {}}
              isDragging={true}
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}