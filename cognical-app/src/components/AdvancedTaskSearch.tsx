/**
 * 高级任务搜索和过滤组件
 * 提供丰富的搜索条件和过滤选项
 */

import React, { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { 
  Search, 
  Filter, 
  X, 
  Calendar,
  Clock,
  Tag,
  Settings,
  RefreshCw,
  Save,
  Trash2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useSmartTaskFilter, TaskFilters } from '../hooks/useSmartTaskFilter';
import { Task } from '../types/Task';

interface SavedFilter {
  id: string;
  name: string;
  filters: TaskFilters;
  createdAt: string;
}

interface AdvancedTaskSearchProps {
  onFiltersChange: (filters: TaskFilters) => void;
  onTasksFiltered: (tasks: Task[]) => void;
  className?: string;
}

export default function AdvancedTaskSearch({ 
  onFiltersChange, 
  onTasksFiltered, 
  className = '' 
}: AdvancedTaskSearchProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [filters, setFilters] = useState<TaskFilters>({
    searchQuery: '',
    status: 'all',
    priority: 'all',
    tags: [],
    dueDate: {},
    sortBy: 'dueDate',
    sortOrder: 'asc'
  });

  // 保存的过滤器
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [filterName, setFilterName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  // 标签输入
  const [tagInput, setTagInput] = useState('');
  const [availableTags] = useState([
    '工作', '个人', '学习', '健康', '购物', '娱乐', '重要', '紧急', '项目', '会议'
  ]);

  // 使用智能过滤Hook
  const { 
    tasks: filteredTasks, 
    paginationInfo, 
    totalCount 
  } = useSmartTaskFilter(filters, {
    enableCache: true,
    pageSize: 0 // 不分页，显示所有结果
  });

  // 从localStorage加载保存的过滤器
  useEffect(() => {
    const saved = localStorage.getItem('savedFilters');
    if (saved) {
      try {
        setSavedFilters(JSON.parse(saved));
      } catch (error) {
        console.error('加载保存的过滤器失败:', error);
      }
    }
  }, []);

  // 保存过滤器到localStorage
  const saveSavedFilters = useCallback((filters: SavedFilter[]) => {
    localStorage.setItem('savedFilters', JSON.stringify(filters));
    setSavedFilters(filters);
  }, []);

  // 更新过滤器
  const updateFilters = useCallback((newFilters: Partial<TaskFilters>) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    onFiltersChange(updatedFilters);
  }, [filters, onFiltersChange]);

  // 当过滤结果变化时通知父组件
  useEffect(() => {
    onTasksFiltered(filteredTasks);
  }, [filteredTasks, onTasksFiltered]);

  // 添加标签
  const addTag = useCallback((tag: string) => {
    if (tag.trim() && !filters.tags?.includes(tag.trim())) {
      const newTags = [...(filters.tags || []), tag.trim()];
      updateFilters({ tags: newTags });
      setTagInput('');
    }
  }, [filters.tags, updateFilters]);

  // 移除标签
  const removeTag = useCallback((tag: string) => {
    const newTags = filters.tags?.filter(t => t !== tag) || [];
    updateFilters({ tags: newTags });
  }, [filters.tags, updateFilters]);

  // 重置过滤器
  const resetFilters = useCallback(() => {
    const defaultFilters: TaskFilters = {
      searchQuery: '',
      status: 'all',
      priority: 'all',
      tags: [],
      dueDate: {},
      sortBy: 'dueDate',
      sortOrder: 'asc'
    };
    setFilters(defaultFilters);
    onFiltersChange(defaultFilters);
    setTagInput('');
  }, [onFiltersChange]);

  // 保存当前过滤器
  const saveCurrentFilter = useCallback(() => {
    if (!filterName.trim()) return;

    const newFilter: SavedFilter = {
      id: Date.now().toString(),
      name: filterName.trim(),
      filters: { ...filters },
      createdAt: new Date().toISOString()
    };

    const updatedFilters = [...savedFilters, newFilter];
    saveSavedFilters(updatedFilters);
    setFilterName('');
    setShowSaveDialog(false);
  }, [filterName, filters, savedFilters, saveSavedFilters]);

  // 应用保存的过滤器
  const applySavedFilter = useCallback((savedFilter: SavedFilter) => {
    setFilters(savedFilter.filters);
    onFiltersChange(savedFilter.filters);
  }, [onFiltersChange]);

  // 删除保存的过滤器
  const deleteSavedFilter = useCallback((filterId: string) => {
    const updatedFilters = savedFilters.filter(f => f.id !== filterId);
    saveSavedFilters(updatedFilters);
  }, [savedFilters, saveSavedFilters]);

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Search className="w-5 h-5" />
            <span>高级搜索</span>
            <Badge variant="outline" className="ml-2">
              {totalCount} 个结果
            </Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {/* 基础搜索 */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="search">搜索关键词</Label>
            <div className="relative mt-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                id="search"
                placeholder="搜索任务标题、描述或标签..."
                value={filters.searchQuery || ''}
                onChange={(e) => updateFilters({ searchQuery: e.target.value })}
                className="pl-10"
              />
            </div>
          </div>

          {/* 快速过滤器 */}
          <div className="flex flex-wrap gap-2">
            <Select value={filters.status} onValueChange={(value) => updateFilters({ status: value })}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">所有状态</SelectItem>
                <SelectItem value="pending">待办</SelectItem>
                <SelectItem value="in-progress">进行中</SelectItem>
                <SelectItem value="completed">已完成</SelectItem>
                <SelectItem value="cancelled">已取消</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.priority} onValueChange={(value) => updateFilters({ priority: value })}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">所有优先级</SelectItem>
                <SelectItem value="high">高优先级</SelectItem>
                <SelectItem value="medium">中优先级</SelectItem>
                <SelectItem value="low">低优先级</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.sortBy} onValueChange={(value: any) => updateFilters({ sortBy: value })}>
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

            <Button
              variant="outline"
              size="sm"
              onClick={() => updateFilters({ 
                sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc' 
              })}
            >
              {filters.sortOrder === 'asc' ? '升序' : '降序'}
            </Button>

            <Button variant="outline" size="sm" onClick={resetFilters}>
              <RefreshCw className="w-4 h-4 mr-1" />
              重置
            </Button>
          </div>
        </div>

        {/* 高级过滤选项 */}
        {isExpanded && (
          <div className="mt-6 pt-6 border-t space-y-6">
            {/* 标签过滤 */}
            <div>
              <Label>标签过滤</Label>
              <div className="mt-2 space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="输入标签名称..."
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        addTag(tagInput);
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => addTag(tagInput)}
                    disabled={!tagInput.trim()}
                  >
                    添加
                  </Button>
                </div>

                {/* 常用标签 */}
                <div className="flex flex-wrap gap-2">
                  {availableTags.map(tag => (
                    <Badge
                      key={tag}
                      variant={filters.tags?.includes(tag) ? "default" : "outline"}
                      className="cursor-pointer hover:bg-blue-100"
                      onClick={() => {
                        if (filters.tags?.includes(tag)) {
                          removeTag(tag);
                        } else {
                          addTag(tag);
                        }
                      }}
                    >
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </Badge>
                  ))}
                </div>

                {/* 已选择的标签 */}
                {filters.tags && filters.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="text-sm text-gray-600">已选择:</span>
                    {filters.tags.map(tag => (
                      <Badge key={tag} variant="default" className="flex items-center gap-1">
                        {tag}
                        <X 
                          className="w-3 h-3 cursor-pointer hover:text-red-500" 
                          onClick={() => removeTag(tag)}
                        />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 日期范围过滤 */}
            <div>
              <Label>截止日期范围</Label>
              <div className="mt-2 grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dateFrom" className="text-sm">从</Label>
                  <Input
                    id="dateFrom"
                    type="date"
                    value={filters.dueDate?.from || ''}
                    onChange={(e) => updateFilters({ 
                      dueDate: { ...filters.dueDate, from: e.target.value } 
                    })}
                  />
                </div>
                <div>
                  <Label htmlFor="dateTo" className="text-sm">到</Label>
                  <Input
                    id="dateTo"
                    type="date"
                    value={filters.dueDate?.to || ''}
                    onChange={(e) => updateFilters({ 
                      dueDate: { ...filters.dueDate, to: e.target.value } 
                    })}
                  />
                </div>
              </div>
            </div>

            {/* 保存的过滤器 */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>保存的过滤器</Label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSaveDialog(!showSaveDialog)}
                >
                  <Save className="w-4 h-4 mr-1" />
                  保存当前
                </Button>
              </div>

              {showSaveDialog && (
                <div className="flex gap-2 mb-4 p-3 bg-gray-50 rounded-lg">
                  <Input
                    placeholder="过滤器名称..."
                    value={filterName}
                    onChange={(e) => setFilterName(e.target.value)}
                  />
                  <Button size="sm" onClick={saveCurrentFilter} disabled={!filterName.trim()}>
                    保存
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setShowSaveDialog(false)}>
                    取消
                  </Button>
                </div>
              )}

              {savedFilters.length > 0 && (
                <div className="space-y-2">
                  {savedFilters.map(savedFilter => (
                    <div key={savedFilter.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div>
                        <span className="font-medium">{savedFilter.name}</span>
                        <span className="text-sm text-gray-500 ml-2">
                          {new Date(savedFilter.createdAt).toLocaleDateString('zh-CN')}
                        </span>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => applySavedFilter(savedFilter)}
                        >
                          应用
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteSavedFilter(savedFilter.id)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}