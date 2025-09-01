/**
 * 日期范围过滤器组件
 * 提供截止日期范围过滤功能
 */

import React from 'react';
import { Card, CardContent } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { TaskFilters } from '../../hooks/useSmartTaskFilter';

interface DateRangeFilterProps {
  filters: TaskFilters;
  onFiltersChange: (filters: Partial<TaskFilters>) => void;
  className?: string;
}

export default function DateRangeFilter({
  filters,
  onFiltersChange,
  className = ''
}: DateRangeFilterProps) {
  // 更新日期范围
  const updateDateRange = (field: 'from' | 'to', value: string) => {
    const currentDueDate = filters.dueDate || {};
    onFiltersChange({
      dueDate: {
        ...currentDueDate,
        [field]: value
      }
    });
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardContent className="p-4">
        <Label className="text-base font-medium mb-3 block">截止日期范围</Label>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 开始日期 */}
          <div className="space-y-2">
            <Label htmlFor="dateFrom" className="text-sm text-gray-600">
              从
            </Label>
            <Input
              id="dateFrom"
              type="date"
              value={filters.dueDate?.from || ''}
              onChange={(e) => updateDateRange('from', e.target.value)}
              className="w-full"
            />
          </div>

          {/* 结束日期 */}
          <div className="space-y-2">
            <Label htmlFor="dateTo" className="text-sm text-gray-600">
              到
            </Label>
            <Input
              id="dateTo"
              type="date"
              value={filters.dueDate?.to || ''}
              onChange={(e) => updateDateRange('to', e.target.value)}
              className="w-full"
            />
          </div>
        </div>

        {/* 日期范围提示 */}
        {(filters.dueDate?.from || filters.dueDate?.to) && (
          <div className="mt-3 p-2 bg-blue-50 rounded-md">
            <p className="text-sm text-blue-700">
              {filters.dueDate?.from && filters.dueDate?.to ? (
                `显示 ${filters.dueDate.from} 到 ${filters.dueDate.to} 之间的任务`
              ) : filters.dueDate?.from ? (
                `显示 ${filters.dueDate.from} 之后的任务`
              ) : (
                `显示 ${filters.dueDate?.to} 之前的任务`
              )}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}