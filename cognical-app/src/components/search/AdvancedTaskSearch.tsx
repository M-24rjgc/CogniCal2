/**
 * 高级任务搜索组件
 * 提供多维度的任务搜索和过滤功能
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { 
  Search,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { useSmartTaskFilter, TaskFilters } from '../../hooks/useSmartTaskFilter';
import { Task } from '../../types/Task';
import BasicSearchFilters from './BasicSearchFilters';
import TagFilter from './TagFilter';
import DateRangeFilter from './DateRangeFilter';
import SavedFiltersManager, { SavedFilter } from './SavedFiltersManager';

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
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [filters, setFilters] = useState<TaskFilters>({
    searchQuery: '',
    status: '',
    priority: '',
    tags: [],
    sortBy: 'createdAt',
    sortOrder: 'desc'
  });
  
  // 使用智能任务过滤器
  const {
    tasks,
    allFilteredTasks,
    paginationInfo,
    isLoading,
    totalCount
  } = useSmartTaskFilter(filters);

  // 从localStorage加载保存的过滤器
  const loadSavedFilters = useCallback(() => {
    try {
      const saved = localStorage.getItem('savedTaskFilters');
      if (saved) {
        setSavedFilters(JSON.parse(saved));
      }
    } catch (error) {
      console.error('加载保存的过滤器失败:', error);
    }
  }, []);

  // 保存过滤器到localStorage
  const saveSavedFilters = useCallback((filters: SavedFilter[]) => {
    try {
      localStorage.setItem('savedTaskFilters', JSON.stringify(filters));
      setSavedFilters(filters);
    } catch (error) {
      console.error('保存过滤器失败:', error);
    }
  }, []);

  useEffect(() => {
    loadSavedFilters();
  }, [loadSavedFilters]);

  // 当过滤结果变化时，通知父组件
  useEffect(() => {
    onFiltersChange(filters);
    onTasksFiltered(allFilteredTasks);
  }, [filters, allFilteredTasks, onFiltersChange, onTasksFiltered]);

  // 更新过滤器
  const updateFilters = useCallback((newFilters: Partial<TaskFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  }, []);

  // 重置过滤器
  const resetFilters = useCallback(() => {
    setFilters({
      searchQuery: '',
      status: '',
      priority: '',
      tags: [],
      sortBy: 'createdAt',
      sortOrder: 'desc'
    });
  }, []);

  // 获取可用标签
  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    allFilteredTasks.forEach(task => {
      task.tags?.forEach(tag => tagSet.add(tag));
    });
    return Array.from(tagSet);
  }, [allFilteredTasks]);

  // 添加标签
  const addTag = useCallback((tag: string) => {
    if (tag && !filters.tags?.includes(tag)) {
      const newTags = [...(filters.tags || []), tag.trim()];
      updateFilters({ tags: newTags });
    }
  }, [filters.tags, updateFilters]);

  // 移除标签
  const removeTag = useCallback((tag: string) => {
    const newTags = filters.tags?.filter((t: string) => t !== tag) || [];
    updateFilters({ tags: newTags });
  }, [filters.tags, updateFilters]);

  // 保存当前过滤器
  const saveCurrentFilter = useCallback((name: string) => {
    if (!name.trim()) return;

    const newFilter: SavedFilter = {
      id: Date.now().toString(),
      name: name.trim(),
      filters: { ...filters },
      createdAt: new Date().toISOString()
    };

    const updatedFilters = [...savedFilters, newFilter];
    saveSavedFilters(updatedFilters);
  }, [filters, savedFilters, saveSavedFilters]);

  // 应用保存的过滤器
  const applySavedFilter = useCallback((savedFilter: SavedFilter) => {
    setFilters(savedFilter.filters);
  }, []);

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
        {/* 基础搜索过滤器 */}
        <BasicSearchFilters 
          filters={filters}
          onFiltersChange={updateFilters}
          onReset={resetFilters}
        />

        {/* 高级过滤选项 */}
        {isExpanded && (
          <div className="mt-6 pt-6 border-t space-y-6">
            {/* 标签过滤 */}
            <TagFilter 
              filters={filters}
              availableTags={availableTags}
              onFiltersChange={updateFilters}
            />

            {/* 日期范围过滤 */}
            <DateRangeFilter 
              filters={filters}
              onFiltersChange={updateFilters}
            />

            {/* 保存的过滤器 */}
            <SavedFiltersManager 
              filters={filters}
              savedFilters={savedFilters}
              onSaveFilter={saveCurrentFilter}
              onApplyFilter={applySavedFilter}
              onDeleteFilter={deleteSavedFilter}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}