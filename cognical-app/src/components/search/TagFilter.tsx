/**
 * 标签过滤器组件
 * 提供标签添加、移除和过滤功能
 */

import React, { useState } from 'react';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Tag, X } from 'lucide-react';
import { TaskFilters } from '../../hooks/useSmartTaskFilter';

interface TagFilterProps {
  filters: TaskFilters;
  availableTags: string[];
  onFiltersChange: (filters: Partial<TaskFilters>) => void;
  className?: string;
}

export default function TagFilter({
  filters,
  availableTags,
  onFiltersChange,
  className = ''
}: TagFilterProps) {
  const [tagInput, setTagInput] = useState('');

  // 添加标签
  const addTag = (tag: string) => {
    if (!tag.trim()) return;
    
    const currentTags = filters.tags || [];
    if (!currentTags.includes(tag.trim())) {
      onFiltersChange({ 
        tags: [...currentTags, tag.trim()] 
      });
    }
    setTagInput('');
  };

  // 移除标签
  const removeTag = (tagToRemove: string) => {
    const currentTags = filters.tags || [];
    onFiltersChange({ 
      tags: currentTags.filter(tag => tag !== tagToRemove) 
    });
  };

  // 切换标签选择
  const toggleTag = (tag: string) => {
    const currentTags = filters.tags || [];
    if (currentTags.includes(tag)) {
      removeTag(tag);
    } else {
      addTag(tag);
    }
  };

  return (
    <Card className={`w-full ${className}`}>
      <CardContent className="p-4">
        <Label className="text-base font-medium">标签过滤</Label>
        
        <div className="mt-3 space-y-3">
          {/* 标签输入 */}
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
          {availableTags.length > 0 && (
            <div>
              <Label className="text-sm text-gray-600 mb-2 block">常用标签:</Label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map(tag => (
                  <Badge
                    key={tag}
                    variant={filters.tags?.includes(tag) ? "default" : "outline"}
                    className="cursor-pointer hover:bg-blue-100 transition-colors"
                    onClick={() => toggleTag(tag)}
                  >
                    <Tag className="w-3 h-3 mr-1" />
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* 已选择的标签 */}
          {filters.tags && filters.tags.length > 0 && (
            <div>
              <Label className="text-sm text-gray-600 mb-2 block">已选择:</Label>
              <div className="flex flex-wrap gap-2">
                {filters.tags.map(tag => (
                  <Badge key={tag} variant="default" className="flex items-center gap-1">
                    {tag}
                    <X 
                      className="w-3 h-3 cursor-pointer hover:text-red-500 transition-colors" 
                      onClick={() => removeTag(tag)}
                    />
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}