import React, { useState, useMemo, useCallback, memo, useEffect, useRef } from 'react';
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
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types/Task';
import TaskItem from './TaskItem';
import { showConfirmDialog } from '../../lib/dialog/ConfirmationDialog';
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
import { SortableItem } from '../ui/sortable-item';

interface TaskListProps {
  onTaskSelect: (taskId: number) => void;
  onTaskEdit: (taskId: number) => void;
}

type SortOption = 'dueDate' | 'priority' | 'createdAt' | 'title';
type FilterOption = 'all' | 'pending' | 'in-progress' | 'completed' | 'high-priority';

// 性能配置
const PERFORMANCE_CONFIG = {
  ITEMS_PER_PAGE: 50, // 每页显示任务数
  DEBOUNCE_DELAY: 300, // 搜索防抖延迟
  VIRTUAL_THRESHOLD: 100, // 开启虚拟化的任务数阈值
};

// 缓存的任务项组件(使用内部的SortableItem)

export default memo(function TaskList({ onTaskSelect, onTaskEdit }: TaskListProps) {
  const { tasks, updateTask, deleteTask, reorderTasks } = useTaskStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('dueDate');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [showBatchActions, setShowBatchActions] = useState(false);
  const [activeId, setActiveId] = useState<string | number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isVirtualized, setIsVirtualized] = useState(false);
  
  // 性能监控
  const renderTimeRef = useRef<number>(0);
  const lastTaskCountRef = useRef<number>(0);

  // 搜索防抖
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setCurrentPage(1); // 搜索时重置到第一页
    }, PERFORMANCE_CONFIG.DEBOUNCE_DELAY);
    
    return () => clearTimeout(timer);
  }, [searchQuery]);
  
  // 动态开启虚拟化
  useEffect(() => {
    const shouldVirtualize = tasks.length > PERFORMANCE_CONFIG.VIRTUAL_THRESHOLD;
    if (shouldVirtualize !== isVirtualized) {
      setIsVirtualized(shouldVirtualize);
      if (shouldVirtualize) {
        console.log(`任务数量超过 ${PERFORMANCE_CONFIG.VIRTUAL_THRESHOLD}，开启虚拟化渲染`);
      }
    }
    lastTaskCountRef.current = tasks.length;
  }, [tasks.length, isVirtualized]);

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

  // 过滤和排序任务(使用防抖搜索)
  const filteredAndSortedTasks = useMemo(() => {
    let filtered = tasks;

    // 搜索过滤(使用防抖的搜索词)
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase();
      filtered = filtered.filter((task: Task) => 
        task.title.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query) ||
        task.tags?.some((tag: string) => tag.toLowerCase().includes(query))
      );
    }

    // 状态过滤
    switch (filterBy) {
      case 'pending':
        filtered = filtered.filter((task: Task) => task.status === 'pending');
        break;
      case 'in-progress':
        filtered = filtered.filter((task: Task) => task.status === 'in-progress');
        break;
      case 'completed':
        filtered = filtered.filter((task: Task) => task.status === 'completed');
        break;
      case 'high-priority':
        filtered = filtered.filter((task: Task) => 
          (typeof task.priority === 'number' ? task.priority === 3 : task.priority === 'high')
        );
        break;
    }

    // 排序
    filtered.sort((a: Task, b: Task) => {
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
  }, [tasks, debouncedSearchQuery, sortBy, filterBy]);

  // 分页显示的任务
  const paginatedTasks = useMemo(() => {
    if (!isVirtualized) {
      return filteredAndSortedTasks;
    }
    
    const startIndex = (currentPage - 1) * PERFORMANCE_CONFIG.ITEMS_PER_PAGE;
    const endIndex = startIndex + PERFORMANCE_CONFIG.ITEMS_PER_PAGE;
    return filteredAndSortedTasks.slice(startIndex, endIndex);
  }, [filteredAndSortedTasks, currentPage, isVirtualized]);
  
  // 分页信息
  const paginationInfo = useMemo(() => {
    const totalTasks = filteredAndSortedTasks.length;
    const totalPages = Math.ceil(totalTasks / PERFORMANCE_CONFIG.ITEMS_PER_PAGE);
    const startIndex = (currentPage - 1) * PERFORMANCE_CONFIG.ITEMS_PER_PAGE + 1;
    const endIndex = Math.min(currentPage * PERFORMANCE_CONFIG.ITEMS_PER_PAGE, totalTasks);
    
    return { totalTasks, totalPages, startIndex, endIndex };
  }, [filteredAndSortedTasks.length, currentPage]);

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

  // 优化的全选/取消全选
  const handleSelectAll = useCallback((checked: boolean) => {
    const tasksToSelect = isVirtualized ? paginatedTasks : filteredAndSortedTasks;
    
    if (checked) {
      const newSelected = new Set(selectedTasks);
      tasksToSelect.forEach((task: Task) => newSelected.add(task.id));
      setSelectedTasks(newSelected);
      setShowBatchActions(true);
    } else {
      const newSelected = new Set(selectedTasks);
      tasksToSelect.forEach((task: Task) => newSelected.delete(task.id));
      setSelectedTasks(newSelected);
      setShowBatchActions(newSelected.size > 0);
    }
  }, [selectedTasks, isVirtualized, paginatedTasks, filteredAndSortedTasks]);

  // 优化的批量操作(异步处理)
  const handleBatchAction = useCallback(async (action: 'complete' | 'delete' | 'start' | 'pause') => {
    console.log('🔄 handleBatchAction 被调用！action:', action);
    console.log('🔄 selectedTasks:', selectedTasks);
    
    const selectedTaskIds = Array.from(selectedTasks);
    console.log('🔄 selectedTaskIds:', selectedTaskIds);
    
    if (selectedTaskIds.length === 0) {
      console.warn('没有选中的任务，无法执行批量操作');
      return;
    }

    console.log(`🔄 开始批量操作: ${action}, 选中任务数: ${selectedTaskIds.length}`, selectedTaskIds);
    
    try {
      let operationSuccessful = false;
      
      switch (action) {
        case 'complete':
          console.log('📝 批量完成任务...');
          await Promise.all(selectedTaskIds.map(id => updateTask(id.toString(), { status: 'completed' })));
          operationSuccessful = true;
          break;
          
        case 'delete':
          console.log('🗑️ 准备批量删除任务...');
          const confirmed = await showConfirmDialog(
            `确定要删除选中的 ${selectedTaskIds.length} 个任务吗？此操作无法撤销。`, 
            '批量删除任务'
          );
          console.log('确认删除结果:', confirmed);
          
          if (confirmed) {
            console.log('✅ 用户确认删除，开始执行批量删除...');
            // 逐个删除任务以便更好地追踪进度
            for (const taskId of selectedTaskIds) {
              console.log(`删除任务 ${taskId}...`);
              await deleteTask(taskId.toString());
              console.log(`任务 ${taskId} 删除成功`);
            }
            console.log('🎉 批量删除完成！');
            operationSuccessful = true;
          } else {
            console.log('❌ 用户取消删除操作');
            return; // 用户取消，直接返回，不清空选中状态
          }
          break;
          
        case 'start':
          console.log('▶️ 批量开始任务...');
          await Promise.all(selectedTaskIds.map(id => updateTask(id.toString(), { status: 'in-progress' })));
          operationSuccessful = true;
          break;
          
        case 'pause':
          console.log('⏸️ 批量暂停任务...');
          await Promise.all(selectedTaskIds.map(id => updateTask(id.toString(), { status: 'pending' })));
          operationSuccessful = true;
          break;
      }
      
      // 只有操作成功才清空选中状态
      if (operationSuccessful) {
        console.log('✅ 批量操作成功，清空选中状态');
        setSelectedTasks(new Set());
        setShowBatchActions(false);
      }
      
    } catch (error) {
      console.error('❌ 批量操作失败:', error);
      // 操作失败时不清空选中状态，让用户可以重试
    }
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
    updateTask(String(taskId), { status: newStatus as any });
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

    const oldIndex = filteredAndSortedTasks.findIndex((task: Task) => task.id === active.id);
    const newIndex = filteredAndSortedTasks.findIndex((task: Task) => task.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const newOrder = arrayMove(filteredAndSortedTasks, oldIndex, newIndex);
      const taskIds = newOrder.map((task: Task) => task.id);
      
      try {
        await reorderTasks(taskIds.map(id => String(id)));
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
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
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
                  <Button size="sm" variant="destructive" onClick={() => {
                    console.log('🗑️ 批量删除按钮被点击，选中任务数:', selectedTasks.size);
                    handleBatchAction('delete');
                  }}>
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
                <span>任务列表 ({paginationInfo.totalTasks})</span>
                {isVirtualized && (
                  <span className="text-sm text-blue-600">
                    ({paginationInfo.startIndex}-{paginationInfo.endIndex})
                  </span>
                )}
              </CardTitle>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={(() => {
                    const currentTasks = isVirtualized ? paginatedTasks : filteredAndSortedTasks;
                    const selectedInCurrent = currentTasks.filter((task: Task) => selectedTasks.has(task.id)).length;
                    return selectedInCurrent === currentTasks.length && currentTasks.length > 0;
                  })()}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleSelectAll(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm text-gray-600">
                  {isVirtualized ? '全选当页' : '全选'}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {paginationInfo.totalTasks === 0 ? (
              <div className="text-center py-12">
                <CheckSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">
                  {debouncedSearchQuery || filterBy !== 'all' ? '没有找到匹配的任务' : '还没有任务，开始创建您的第一个任务吧！'}
                </p>
              </div>
            ) : (
              <>
                <SortableContext 
                  items={paginatedTasks.map((task: Task) => task.id)} 
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-3">
                    {paginatedTasks.map((task: Task) => (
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
                
                {/* 分页控件 */}
                {isVirtualized && paginationInfo.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-6 pt-4 border-t">
                    <div className="text-sm text-gray-600">
                      显示 {paginationInfo.startIndex}-{paginationInfo.endIndex} 条，共 {paginationInfo.totalTasks} 条
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                      >
                        上一页
                      </Button>
                      <span className="text-sm">
                        {currentPage} / {paginationInfo.totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(paginationInfo.totalPages, prev + 1))}
                        disabled={currentPage === paginationInfo.totalPages}
                      >
                        下一页
                      </Button>
                    </div>
                  </div>
                )}
              </>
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
});