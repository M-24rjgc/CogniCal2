/**
 * 保存的过滤器管理组件
 * 提供过滤器保存、应用和删除功能
 */

import React, { useState } from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Save, Trash2 } from 'lucide-react';
import { TaskFilters } from '../../hooks/useSmartTaskFilter';

export interface SavedFilter {
  id: string;
  name: string;
  filters: TaskFilters;
  createdAt: string;
}

interface SavedFiltersManagerProps {
  filters: TaskFilters;
  savedFilters: SavedFilter[];
  onSaveFilter: (name: string, filters: TaskFilters) => void;
  onApplyFilter: (savedFilter: SavedFilter) => void;
  onDeleteFilter: (filterId: string) => void;
  className?: string;
}

export default function SavedFiltersManager({
  filters,
  savedFilters,
  onSaveFilter,
  onApplyFilter,
  onDeleteFilter,
  className = ''
}: SavedFiltersManagerProps) {
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [filterName, setFilterName] = useState('');

  // 保存当前过滤器
  const handleSaveFilter = () => {
    if (!filterName.trim()) return;
    
    onSaveFilter(filterName.trim(), filters);
    setFilterName('');
    setShowSaveDialog(false);
  };

  // 取消保存
  const handleCancelSave = () => {
    setFilterName('');
    setShowSaveDialog(false);
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <Label className="text-base font-medium">保存的过滤器</Label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSaveDialog(!showSaveDialog)}
          >
            <Save className="w-4 h-4 mr-1" />
            保存当前
          </Button>
        </div>

        {/* 保存对话框 */}
        {showSaveDialog && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg border">
            <div className="space-y-3">
              <div>
                <Label htmlFor="filterName" className="text-sm text-gray-600">
                  过滤器名称
                </Label>
                <Input
                  id="filterName"
                  placeholder="输入过滤器名称..."
                  value={filterName}
                  onChange={(e) => setFilterName(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleSaveFilter();
                    }
                  }}
                  className="mt-1"
                />
              </div>
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  onClick={handleSaveFilter} 
                  disabled={!filterName.trim()}
                >
                  保存
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={handleCancelSave}
                >
                  取消
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 已保存的过滤器列表 */}
        {savedFilters.length > 0 ? (
          <div className="space-y-2">
            {savedFilters.map(savedFilter => (
              <div 
                key={savedFilter.id} 
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border hover:bg-gray-100 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-gray-900 truncate">
                      {savedFilter.name}
                    </span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {new Date(savedFilter.createdAt).toLocaleDateString('zh-CN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                
                <div className="flex items-center gap-1 ml-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onApplyFilter(savedFilter)}
                    className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                  >
                    应用
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteFilter(savedFilter.id)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-gray-500 text-sm">
              暂无保存的过滤器
            </p>
            <p className="text-gray-400 text-xs mt-1">
              点击"保存当前"按钮保存当前的过滤条件
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}