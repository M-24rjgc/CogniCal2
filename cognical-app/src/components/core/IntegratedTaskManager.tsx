/**
 * 集成任务管理组件
 * 简化版本，整合任务列表、搜索和标签功能
 */

import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { 
  Search, 
  Filter, 
  Tag, 
  List, 
  X,
  CheckSquare,
  AlertCircle
} from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types/Task';
import TaskList from './TaskList';

interface IntegratedTaskManagerProps {
  onTaskSelect: (taskId: number) => void;
  onTaskEdit: (taskId: number) => void;
}

export default function IntegratedTaskManager({ 
  onTaskSelect, 
  onTaskEdit 
}: IntegratedTaskManagerProps) {
  const [activeView, setActiveView] = useState<'list' | 'search' | 'tags'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(true);

  const { tasks, updateTask, deleteTask } = useTaskStore();

  // 过滤任务
  const filteredTasks = useMemo(() => {
    return tasks.filter((task: Task) => {
      // 搜索过滤
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesSearch = 
          task.title.toLowerCase().includes(query) ||
          task.description?.toLowerCase().includes(query) ||
          task.tags?.some((tag: string) => tag.toLowerCase().includes(query));
        if (!matchesSearch) return false;
      }

      // 状态过滤
      if (selectedStatus !== 'all' && task.status !== selectedStatus) {
        return false;
      }

      // 标签过滤
      if (selectedTags.length > 0) {
        const hasSelectedTag = selectedTags.some(tag => 
          task.tags?.includes(tag)
        );
        if (!hasSelectedTag) return false;
      }

      return true;
    });
  }, [tasks, searchQuery, selectedTags, selectedStatus]);

  // 统计信息
  const stats = useMemo(() => {
    return {
      total: tasks.length,
      completed: tasks.filter((t: Task) => t.status === 'completed').length,
      inProgress: tasks.filter((t: Task) => t.status === 'in-progress').length,
      pending: tasks.filter((t: Task) => t.status === 'pending').length,
    };
  }, [tasks]);

  // 获取所有标签
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    tasks.forEach((task: Task) => {
      if (task.tags) {
        task.tags.forEach((tag: string) => tagSet.add(tag));
      }
    });
    return Array.from(tagSet);
  }, [tasks]);

  const handleTagToggle = useCallback((tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  }, []);

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedTags([]);
    setSelectedStatus('all');
  }, []);

  const statusOptions = [
    { value: 'all', label: '全部状态', count: tasks.length },
    { value: 'pending', label: '待办', count: stats.pending },
    { value: 'in-progress', label: '进行中', count: stats.inProgress },
    { value: 'completed', label: '已完成', count: stats.completed },
  ];

  return (
    <div className="flex h-full bg-gray-50">
      {/* 左侧过滤面板 */}
      <div className={`bg-white border-r transition-all duration-300 ${showFilters ? 'w-80' : 'w-16'}`}>
        <div className="p-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="w-full justify-start mb-4"
          >
            <Filter className="w-4 h-4 mr-2" />
            {showFilters && '筛选器'}
          </Button>

          {showFilters && (
            <div className="space-y-6">
              {/* 快速统计 */}
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">任务概览</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="text-center p-2 bg-blue-50 rounded">
                    <div className="text-lg font-bold text-blue-600">{stats.total}</div>
                    <div className="text-gray-600">总计</div>
                  </div>
                  <div className="text-center p-2 bg-green-50 rounded">
                    <div className="text-lg font-bold text-green-600">{stats.completed}</div>
                    <div className="text-gray-600">完成</div>
                  </div>
                  <div className="text-center p-2 bg-yellow-50 rounded">
                    <div className="text-lg font-bold text-yellow-600">{stats.inProgress}</div>
                    <div className="text-gray-600">进行中</div>
                  </div>
                  <div className="text-center p-2 bg-gray-50 rounded">
                    <div className="text-lg font-bold text-gray-600">{stats.pending}</div>
                    <div className="text-gray-600">待办</div>
                  </div>
                </div>
              </div>

              {/* 状态过滤 */}
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">状态</h3>
                <div className="space-y-1">
                  {statusOptions.map(option => (
                    <button
                      key={option.value}
                      onClick={() => setSelectedStatus(option.value)}
                      className={`w-full text-left px-2 py-1 rounded text-sm ${
                        selectedStatus === option.value 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'hover:bg-gray-100'
                      }`}
                    >
                      <span>{option.label}</span>
                      <span className="float-right text-gray-500">({option.count})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 标签过滤 */}
              {allTags.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-900 mb-3">标签</h3>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {allTags.map(tag => (
                      <button
                        key={tag}
                        onClick={() => handleTagToggle(tag)}
                        className={`w-full text-left px-2 py-1 rounded text-sm ${
                          selectedTags.includes(tag) 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'hover:bg-gray-100'
                        }`}
                      >
                        <Tag className="w-3 h-3 inline mr-1" />
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 清除过滤器 */}
              {(searchQuery || selectedTags.length > 0 || selectedStatus !== 'all') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearAllFilters}
                  className="w-full"
                >
                  <X className="w-4 h-4 mr-2" />
                  清除过滤
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 右侧主内容区 */}
      <div className="flex-1 flex flex-col">
        {/* 顶部工具栏 */}
        <div className="bg-white border-b p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">任务管理</h1>
              <p className="text-gray-600">
                共 {filteredTasks.length} 个任务
                {filteredTasks.length !== tasks.length && ` (从 ${tasks.length} 个中筛选)`}
              </p>
            </div>
          </div>

          {/* 搜索栏 */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="搜索任务标题、描述或标签..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* 当前过滤器显示 */}
          {(selectedTags.length > 0 || selectedStatus !== 'all') && (
            <div className="flex items-center space-x-2 mt-3">
              <span className="text-sm text-gray-600">当前过滤:</span>
              {selectedStatus !== 'all' && (
                <Badge variant="secondary">
                  状态: {statusOptions.find(s => s.value === selectedStatus)?.label}
                </Badge>
              )}
              {selectedTags.map(tag => (
                <Badge key={tag} variant="secondary">
                  <Tag className="w-3 h-3 mr-1" />
                  {tag}
                  <button
                    onClick={() => handleTagToggle(tag)}
                    className="ml-1 hover:text-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* 主要内容区 */}
        <div className="flex-1 overflow-auto">
          {filteredTasks.length > 0 ? (
            <div className="p-4">
              <TaskList 
                onTaskSelect={onTaskSelect}
                onTaskEdit={onTaskEdit}
              />
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center py-12">
                <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">没有找到匹配的任务</h3>
                <p className="text-gray-600">尝试调整搜索条件或清除过滤器</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}