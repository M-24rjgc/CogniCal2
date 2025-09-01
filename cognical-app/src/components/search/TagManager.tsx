/**
 * 标签管理组件
 * 提供标签的创建、编辑、删除和管理功能
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { 
  Tag, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  X, 
  Search,
  Palette,
  Hash,
  BarChart3,
  Settings,
  Filter
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

export interface TagData {
  id: string;
  name: string;
  color: string;
  icon?: string;
  description?: string;
  taskCount: number;
  createdAt: string;
  updatedAt: string;
}

interface TagManagerProps {
  onTagsChange?: (tags: TagData[]) => void;
  onTagSelect?: (tag: TagData) => void;
  className?: string;
}

// 预设颜色
const PRESET_COLORS = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
  '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16',
  '#F97316', '#6366F1', '#14B8A6', '#F43F5E'
];

// 预设图标（这里只是示例，实际应用中可以使用图标库）
const PRESET_ICONS = [
  '🏷️', '⭐', '🔥', '⚡', '🎯', '📌', 
  '💼', '🏠', '📚', '💡', '🎨', '⚙️'
];

export default function TagManager({ 
  onTagsChange, 
  onTagSelect, 
  className = '' 
}: TagManagerProps) {
  const [tags, setTags] = useState<TagData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'name' | 'count' | 'date'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // 新标签表单
  const [newTag, setNewTag] = useState({
    name: '',
    color: PRESET_COLORS[0],
    icon: PRESET_ICONS[0],
    description: ''
  });

  // 编辑标签表单
  const [editTag, setEditTag] = useState({
    name: '',
    color: '',
    icon: '',
    description: ''
  });

  // 从localStorage加载标签
  useEffect(() => {
    const savedTags = localStorage.getItem('cognical-tags');
    if (savedTags) {
      try {
        const parsedTags = JSON.parse(savedTags);
        setTags(parsedTags);
        onTagsChange?.(parsedTags);
      } catch (error) {
        console.error('加载标签失败:', error);
      }
    }
  }, [onTagsChange]);

  // 保存标签到localStorage
  const saveTags = useCallback((updatedTags: TagData[]) => {
    setTags(updatedTags);
    localStorage.setItem('cognical-tags', JSON.stringify(updatedTags));
    onTagsChange?.(updatedTags);
  }, [onTagsChange]);

  // 创建新标签
  const createTag = useCallback(() => {
    if (!newTag.name.trim()) return;

    const tag: TagData = {
      id: Date.now().toString(),
      name: newTag.name.trim(),
      color: newTag.color,
      icon: newTag.icon,
      description: newTag.description.trim(),
      taskCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedTags = [...tags, tag];
    saveTags(updatedTags);

    // 重置表单
    setNewTag({
      name: '',
      color: PRESET_COLORS[0],
      icon: PRESET_ICONS[0],
      description: ''
    });
    setIsCreating(false);
  }, [newTag, tags, saveTags]);

  // 开始编辑标签
  const startEditTag = useCallback((tag: TagData) => {
    setEditingTag(tag.id);
    setEditTag({
      name: tag.name,
      color: tag.color,
      icon: tag.icon || PRESET_ICONS[0],
      description: tag.description || ''
    });
  }, []);

  // 保存编辑的标签
  const saveEditTag = useCallback(() => {
    if (!editTag.name.trim() || !editingTag) return;

    const updatedTags = tags.map(tag => 
      tag.id === editingTag 
        ? {
            ...tag,
            name: editTag.name.trim(),
            color: editTag.color,
            icon: editTag.icon,
            description: editTag.description.trim(),
            updatedAt: new Date().toISOString()
          }
        : tag
    );

    saveTags(updatedTags);
    setEditingTag(null);
  }, [editTag, editingTag, tags, saveTags]);

  // 删除标签
  const deleteTag = useCallback((tagId: string) => {
    if (confirm('确定要删除这个标签吗？这会从所有使用此标签的任务中移除。')) {
      const updatedTags = tags.filter(tag => tag.id !== tagId);
      saveTags(updatedTags);
    }
  }, [tags, saveTags]);

  // 取消编辑
  const cancelEdit = useCallback(() => {
    setEditingTag(null);
    setIsCreating(false);
  }, []);

  // 过滤和排序标签
  const filteredAndSortedTags = React.useMemo(() => {
    let filtered = tags;

    // 搜索过滤
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(tag => 
        tag.name.toLowerCase().includes(query) ||
        tag.description?.toLowerCase().includes(query)
      );
    }

    // 排序
    filtered.sort((a, b) => {
      let result = 0;
      
      switch (sortBy) {
        case 'name':
          result = a.name.localeCompare(b.name);
          break;
        case 'count':
          result = a.taskCount - b.taskCount;
          break;
        case 'date':
          result = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }

      return sortOrder === 'desc' ? -result : result;
    });

    return filtered;
  }, [tags, searchQuery, sortBy, sortOrder]);

  // 渲染标签项
  const renderTagItem = useCallback((tag: TagData) => {
    const isEditing = editingTag === tag.id;

    return (
      <Card key={tag.id} className="border hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          {isEditing ? (
            <div className="space-y-3">
              <div>
                <Label htmlFor={`edit-name-${tag.id}`}>标签名称</Label>
                <Input
                  id={`edit-name-${tag.id}`}
                  value={editTag.name}
                  onChange={(e) => setEditTag({...editTag, name: e.target.value})}
                  placeholder="输入标签名称"
                />
              </div>

              <div>
                <Label>颜色</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {PRESET_COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => setEditTag({...editTag, color})}
                      className={`w-6 h-6 rounded-full border-2 ${
                        editTag.color === color ? 'border-gray-600' : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <Label>图标</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {PRESET_ICONS.map(icon => (
                    <button
                      key={icon}
                      onClick={() => setEditTag({...editTag, icon})}
                      className={`w-8 h-8 border rounded ${
                        editTag.icon === icon ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor={`edit-desc-${tag.id}`}>描述</Label>
                <Input
                  id={`edit-desc-${tag.id}`}
                  value={editTag.description}
                  onChange={(e) => setEditTag({...editTag, description: e.target.value})}
                  placeholder="输入标签描述（可选）"
                />
              </div>

              <div className="flex gap-2">
                <Button size="sm" onClick={saveEditTag}>
                  <Save className="w-4 h-4 mr-1" />
                  保存
                </Button>
                <Button size="sm" variant="outline" onClick={cancelEdit}>
                  <X className="w-4 h-4 mr-1" />
                  取消
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-lg">{tag.icon}</span>
                  <Badge 
                    className="text-white cursor-pointer"
                    style={{ backgroundColor: tag.color }}
                    onClick={() => onTagSelect?.(tag)}
                  >
                    <Tag className="w-3 h-3 mr-1" />
                    {tag.name}
                  </Badge>
                </div>
                
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => startEditTag(tag)}
                  >
                    <Edit3 className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteTag(tag.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {tag.description && (
                <p className="text-sm text-gray-600">{tag.description}</p>
              )}

              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="flex items-center">
                  <Hash className="w-3 h-3 mr-1" />
                  {tag.taskCount} 个任务
                </span>
                <span>{new Date(tag.createdAt).toLocaleDateString('zh-CN')}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }, [editingTag, editTag, onTagSelect, startEditTag, saveEditTag, deleteTag, cancelEdit]);

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <Tag className="w-5 h-5" />
            <span>标签管理</span>
            <Badge variant="outline">{tags.length} 个标签</Badge>
          </CardTitle>

          <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
            <Plus className="w-4 h-4 mr-1" />
            新建标签
          </Button>
        </div>

        {/* 搜索和排序 */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="搜索标签..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex gap-2">
            <Select value={sortBy} onValueChange={(value: 'name' | 'count' | 'date') => setSortBy(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">按名称</SelectItem>
                <SelectItem value="count">按使用量</SelectItem>
                <SelectItem value="date">按创建时间</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              <BarChart3 className={`w-4 h-4 ${sortOrder === 'desc' ? 'rotate-180' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* 新建标签表单 */}
        {isCreating && (
          <Card className="mb-6 border-blue-200 bg-blue-50">
            <CardContent className="p-4">
              <h3 className="font-medium mb-3">创建新标签</h3>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="new-tag-name">标签名称</Label>
                  <Input
                    id="new-tag-name"
                    value={newTag.name}
                    onChange={(e) => setNewTag({...newTag, name: e.target.value})}
                    placeholder="输入标签名称"
                  />
                </div>

                <div>
                  <Label>颜色</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {PRESET_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => setNewTag({...newTag, color})}
                        className={`w-6 h-6 rounded-full border-2 ${
                          newTag.color === color ? 'border-gray-600' : 'border-gray-300'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <Label>图标</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {PRESET_ICONS.map(icon => (
                      <button
                        key={icon}
                        onClick={() => setNewTag({...newTag, icon})}
                        className={`w-8 h-8 border rounded ${
                          newTag.icon === icon ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="new-tag-desc">描述</Label>
                  <Input
                    id="new-tag-desc"
                    value={newTag.description}
                    onChange={(e) => setNewTag({...newTag, description: e.target.value})}
                    placeholder="输入标签描述（可选）"
                  />
                </div>

                <div className="flex gap-2">
                  <Button onClick={createTag} disabled={!newTag.name.trim()}>
                    <Save className="w-4 h-4 mr-1" />
                    创建
                  </Button>
                  <Button variant="outline" onClick={cancelEdit}>
                    <X className="w-4 h-4 mr-1" />
                    取消
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 标签列表 */}
        {filteredAndSortedTags.length === 0 ? (
          <div className="text-center py-12">
            <Tag className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">
              {searchQuery ? '没有找到匹配的标签' : '还没有标签，点击上方按钮创建您的第一个标签'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAndSortedTags.map(renderTagItem)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}