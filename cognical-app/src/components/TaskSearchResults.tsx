/**
 * 任务搜索结果组件
 * 显示高级搜索和过滤的结果
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { 
  Search, 
  Filter, 
  List,
  Grid,
  SortAsc,
  SortDesc,
  Calendar,
  Clock,
  Flag,
  Tag,
  User,
  MoreHorizontal,
  Eye,
  Edit3,
  Trash2,
  CheckCircle2
} from 'lucide-react';
import { Task } from '../types/Task';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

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

  // 获取优先级颜色
  const getPriorityColor = (priority: string | number) => {
    const priorityStr = typeof priority === 'number' 
      ? (priority === 3 ? 'high' : priority === 2 ? 'medium' : 'low')
      : priority;
    
    switch (priorityStr) {
      case 'high': return 'border-l-red-500 bg-red-50';
      case 'medium': return 'border-l-yellow-500 bg-yellow-50';
      case 'low': return 'border-l-green-500 bg-green-50';
      default: return 'border-l-blue-500 bg-blue-50';
    }
  };

  // 获取状态徽章
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800">已完成</Badge>;
      case 'in-progress':
        return <Badge className="bg-blue-100 text-blue-800">进行中</Badge>;
      case 'pending':
        return <Badge variant="outline">待办</Badge>;
      case 'cancelled':
        return <Badge className="bg-gray-100 text-gray-800">已取消</Badge>;
      default:
        return <Badge variant="outline">未知</Badge>;
    }
  };

  // 获取优先级徽章
  const getPriorityBadge = (priority: string | number) => {
    const priorityStr = typeof priority === 'number' 
      ? (priority === 3 ? 'high' : priority === 2 ? 'medium' : 'low')
      : priority;

    switch (priorityStr) {
      case 'high':
        return <Badge className="bg-red-100 text-red-800"><Flag className="w-3 h-3 mr-1" />高</Badge>;
      case 'medium':
        return <Badge className="bg-yellow-100 text-yellow-800"><Flag className="w-3 h-3 mr-1" />中</Badge>;
      case 'low':
        return <Badge className="bg-green-100 text-green-800"><Flag className="w-3 h-3 mr-1" />低</Badge>;
      default:
        return <Badge variant="outline"><Flag className="w-3 h-3 mr-1" />未知</Badge>;
    }
  };

  // 格式化日期
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return `已逾期 ${Math.abs(diffDays)} 天`;
    } else if (diffDays === 0) {
      return '今天到期';
    } else if (diffDays === 1) {
      return '明天到期';
    } else if (diffDays <= 7) {
      return `${diffDays} 天后到期`;
    } else {
      return date.toLocaleDateString('zh-CN');
    }
  };

  // 高亮搜索关键词
  const highlightText = (text: string, query?: string) => {
    if (!query || !query.trim()) return text;
    
    const regex = new RegExp(`(${query.trim()})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <mark key={index} className="bg-yellow-200 px-1 rounded">
          {part}
        </mark>
      ) : part
    );
  };

  // 切换任务选择
  const toggleTaskSelection = (taskId: number) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
  };

  // 任务摘要信息
  const taskSummary = useMemo(() => {
    const summary = {
      total: totalCount,
      completed: tasks.filter(t => t.status === 'completed').length,
      inProgress: tasks.filter(t => t.status === 'in-progress').length,
      pending: tasks.filter(t => t.status === 'pending').length,
      overdue: tasks.filter(t => {
        if (!t.dueDate || t.status === 'completed') return false;
        return new Date(t.dueDate) < new Date();
      }).length
    };
    return summary;
  }, [tasks, totalCount]);

  // 列表视图渲染
  const renderListView = () => (
    <div className="space-y-3">
      {tasks.map(task => (
        <Card 
          key={task.id} 
          className={`border-l-4 hover:shadow-md transition-shadow cursor-pointer ${getPriorityColor(task.priority)}`}
          onClick={() => onTaskSelect(task.id)}
        >
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-2">
                  <input
                    type="checkbox"
                    checked={selectedTasks.has(task.id)}
                    onChange={(e) => {
                      e.stopPropagation();
                      toggleTaskSelection(task.id);
                    }}
                    className="rounded"
                  />
                  <h3 className="text-lg font-semibold truncate">
                    {highlightText(task.title, searchQuery)}
                  </h3>
                  {getStatusBadge(task.status)}
                  {getPriorityBadge(task.priority)}
                </div>

                {task.description && (
                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                    {highlightText(task.description, searchQuery)}
                  </p>
                )}

                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  {task.dueDate && (
                    <div className="flex items-center space-x-1">
                      <Calendar className="w-4 h-4" />
                      <span className={task.dueDate && new Date(task.dueDate) < new Date() ? 'text-red-600' : ''}>
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  )}

                  {task.estimatedTime && (
                    <div className="flex items-center space-x-1">
                      <Clock className="w-4 h-4" />
                      <span>{task.estimatedTime}小时</span>
                    </div>
                  )}

                  <div className="flex items-center space-x-1">
                    <User className="w-4 h-4" />
                    <span>{new Date(task.createdAt).toLocaleDateString('zh-CN')}</span>
                  </div>
                </div>

                {task.tags && task.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {task.tags.map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        <Tag className="w-3 h-3 mr-1" />
                        {highlightText(tag, searchQuery)}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={(e) => {
                    e.stopPropagation();
                    onTaskSelect(task.id);
                  }}>
                    <Eye className="w-4 h-4 mr-2" />
                    查看详情
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => {
                    e.stopPropagation();
                    onTaskEdit(task.id);
                  }}>
                    <Edit3 className="w-4 h-4 mr-2" />
                    编辑
                  </DropdownMenuItem>
                  {task.status !== 'completed' && (
                    <DropdownMenuItem onClick={(e) => {
                      e.stopPropagation();
                      onTaskComplete(task.id);
                    }}>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      标记完成
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    className="text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTaskDelete(task.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    删除
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  // 网格视图渲染
  const renderGridView = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {tasks.map(task => (
        <Card 
          key={task.id} 
          className={`border-l-4 hover:shadow-md transition-shadow cursor-pointer ${getPriorityColor(task.priority)}`}
          onClick={() => onTaskSelect(task.id)}
        >
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={selectedTasks.has(task.id)}
                    onChange={(e) => {
                      e.stopPropagation();
                      toggleTaskSelection(task.id);
                    }}
                    className="rounded"
                  />
                  {getStatusBadge(task.status)}
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={(e) => {
                      e.stopPropagation();
                      onTaskSelect(task.id);
                    }}>
                      <Eye className="w-4 h-4 mr-2" />
                      查看详情
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={(e) => {
                      e.stopPropagation();
                      onTaskEdit(task.id);
                    }}>
                      <Edit3 className="w-4 h-4 mr-2" />
                      编辑
                    </DropdownMenuItem>
                    {task.status !== 'completed' && (
                      <DropdownMenuItem onClick={(e) => {
                        e.stopPropagation();
                        onTaskComplete(task.id);
                      }}>
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        标记完成
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem 
                      className="text-red-600"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTaskDelete(task.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      删除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <h3 className="font-semibold text-sm line-clamp-2">
                {highlightText(task.title, searchQuery)}
              </h3>

              {task.description && (
                <p className="text-gray-600 text-xs line-clamp-3">
                  {highlightText(task.description, searchQuery)}
                </p>
              )}

              <div className="flex justify-between items-center text-xs text-gray-500">
                {getPriorityBadge(task.priority)}
                {task.dueDate && (
                  <span className={new Date(task.dueDate) < new Date() ? 'text-red-600' : ''}>
                    {formatDate(task.dueDate)}
                  </span>
                )}
              </div>

              {task.tags && task.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {task.tags.slice(0, 3).map(tag => (
                    <Badge key={tag} variant="outline" className="text-xs">
                      {highlightText(tag, searchQuery)}
                    </Badge>
                  ))}
                  {task.tags.length > 3 && (
                    <Badge variant="outline" className="text-xs">
                      +{task.tags.length - 3}
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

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

        {/* 任务摘要 */}
        <div className="flex flex-wrap gap-4 text-sm">
          <span>总计: <strong>{taskSummary.total}</strong></span>
          <span>已完成: <strong className="text-green-600">{taskSummary.completed}</strong></span>
          <span>进行中: <strong className="text-blue-600">{taskSummary.inProgress}</strong></span>
          <span>待办: <strong className="text-gray-600">{taskSummary.pending}</strong></span>
          {taskSummary.overdue > 0 && (
            <span>已逾期: <strong className="text-red-600">{taskSummary.overdue}</strong></span>
          )}
        </div>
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
            {viewMode === 'list' ? renderListView() : renderGridView()}
            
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