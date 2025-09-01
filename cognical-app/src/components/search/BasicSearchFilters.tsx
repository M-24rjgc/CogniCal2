/**
 * 基础搜索过滤器组件
 * 包含搜索框和快速过滤器（状态、优先级、排序）
 */

import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Search, RefreshCw } from 'lucide-react';
import { TaskFilters } from '../../hooks/useSmartTaskFilter';

interface BasicSearchFiltersProps {
  filters: TaskFilters;
  onFiltersChange: (filters: Partial<TaskFilters>) => void;
  onReset: () => void;
  className?: string;
}

export default function BasicSearchFilters({
  filters,
  onFiltersChange,
  onReset,
  className = ''
}: BasicSearchFiltersProps) {
  return (
    <Card className={`w-full ${className}`}>
      <CardContent className="p-4">
        {/* 搜索框 */}
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="搜索任务标题、描述或标签..."
              value={filters.searchQuery || ''}
              onChange={(e) => onFiltersChange({ searchQuery: e.target.value })}
              className="pl-10"
            />
          </div>
        </div>

        {/* 快速过滤器 */}
        <div className="flex flex-wrap gap-3 items-center">
          {/* 状态过滤 */}
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">状态:</span>
            <Select
              value={filters.status || 'all'}
              onValueChange={(value) => onFiltersChange({ status: value === 'all' ? undefined : value })}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="pending">待办</SelectItem>
                <SelectItem value="in-progress">进行中</SelectItem>
                <SelectItem value="completed">已完成</SelectItem>
                <SelectItem value="cancelled">已取消</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 优先级过滤 */}
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">优先级:</span>
            <Select
              value={filters.priority || 'all'}
              onValueChange={(value) => onFiltersChange({ priority: value === 'all' ? undefined : value })}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="high">高</SelectItem>
                <SelectItem value="medium">中</SelectItem>
                <SelectItem value="low">低</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 排序方式 */}
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700">排序:</span>
            <Select
              value={filters.sortBy || 'createdAt'}
              onValueChange={(value) => onFiltersChange({ sortBy: value as 'dueDate' | 'priority' | 'createdAt' | 'title' })}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="createdAt">创建时间</SelectItem>
                <SelectItem value="dueDate">截止时间</SelectItem>
                <SelectItem value="priority">优先级</SelectItem>
                <SelectItem value="title">标题</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 排序顺序 */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onFiltersChange({ 
              sortOrder: filters.sortOrder === 'asc' ? 'desc' : 'asc' 
            })}
          >
            {filters.sortOrder === 'asc' ? '升序' : '降序'}
          </Button>

          {/* 重置按钮 */}
          <Button variant="outline" size="sm" onClick={onReset}>
            <RefreshCw className="w-4 h-4 mr-1" />
            重置
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}