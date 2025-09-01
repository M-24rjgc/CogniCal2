/**
 * 任务分类组件
 * 提供任务分类的创建、管理和应用功能
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  FolderOpen, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  X, 
  Search,
  Move,
  Filter,
  Folder,
  Archive,
  Star,
  Settings,
  ChevronRight,
  ChevronDown
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Task } from '../../types/Task';
import { useTaskStore } from '../../store/useTaskStore';

export interface Category {
  id: string;
  name: string;
  description?: string;
  color: string;
  icon: string;
  parentId?: string;
  taskCount: number;
  isExpanded?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface TaskCategoriesProps {
  onCategorySelect?: (category: Category) => void;
  onTasksFilter?: (categoryId: string) => void;
  className?: string;
}

// 预设颜色
const CATEGORY_COLORS = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
  '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16',
  '#F97316', '#6366F1', '#14B8A6', '#F43F5E'
];

// 预设图标
const CATEGORY_ICONS = [
  '📁', '💼', '🏠', '📚', '💡', '🎯', 
  '⚙️', '🎨', '🏃', '🍎', '🚗', '✈️'
];

export default function TaskCategories({ 
  onCategorySelect, 
  onTasksFilter, 
  className = '' 
}: TaskCategoriesProps) {
  const { tasks } = useTaskStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [selectedParent, setSelectedParent] = useState<string>('');

  // 新分类表单
  const [newCategory, setNewCategory] = useState({
    name: '',
    description: '',
    color: CATEGORY_COLORS[0],
    icon: CATEGORY_ICONS[0],
    parentId: ''
  });

  // 编辑分类表单
  const [editCategory, setEditCategory] = useState({
    name: '',
    description: '',
    color: '',
    icon: '',
    parentId: ''
  });

  // 从localStorage加载分类
  useEffect(() => {
    const savedCategories = localStorage.getItem('cognical-categories');
    if (savedCategories) {
      try {
        const parsedCategories = JSON.parse(savedCategories);
        setCategories(parsedCategories);
      } catch (error) {
        console.error('加载分类失败:', error);
      }
    } else {
      // 创建默认分类
      const defaultCategories: Category[] = [
        {
          id: 'work',
          name: '工作',
          description: '工作相关的任务',
          color: '#3B82F6',
          icon: '💼',
          taskCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'personal',
          name: '个人',
          description: '个人生活相关的任务',
          color: '#10B981',
          icon: '🏠',
          taskCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'learning',
          name: '学习',
          description: '学习和技能提升',
          color: '#F59E0B',
          icon: '📚',
          taskCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];
      setCategories(defaultCategories);
      localStorage.setItem('cognical-categories', JSON.stringify(defaultCategories));
    }
  }, []);

  // 更新分类中的任务数量
  useEffect(() => {
    const updatedCategories = categories.map(category => ({
      ...category,
      taskCount: tasks.filter(task => task.category === category.id).length
    }));

    if (JSON.stringify(updatedCategories) !== JSON.stringify(categories)) {
      setCategories(updatedCategories);
      localStorage.setItem('cognical-categories', JSON.stringify(updatedCategories));
    }
  }, [tasks, categories]);

  // 保存分类到localStorage
  const saveCategories = useCallback((updatedCategories: Category[]) => {
    setCategories(updatedCategories);
    localStorage.setItem('cognical-categories', JSON.stringify(updatedCategories));
  }, []);

  // 创建新分类
  const createCategory = useCallback(() => {
    if (!newCategory.name.trim()) return;

    const category: Category = {
      id: Date.now().toString(),
      name: newCategory.name.trim(),
      description: newCategory.description.trim(),
      color: newCategory.color,
      icon: newCategory.icon,
      parentId: newCategory.parentId || undefined,
      taskCount: 0,
      isExpanded: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const updatedCategories = [...categories, category];
    saveCategories(updatedCategories);

    // 重置表单
    setNewCategory({
      name: '',
      description: '',
      color: CATEGORY_COLORS[0],
      icon: CATEGORY_ICONS[0],
      parentId: ''
    });
    setIsCreating(false);
  }, [newCategory, categories, saveCategories]);

  // 开始编辑分类
  const startEditCategory = useCallback((category: Category) => {
    setEditingCategory(category.id);
    setEditCategory({
      name: category.name,
      description: category.description || '',
      color: category.color,
      icon: category.icon,
      parentId: category.parentId || ''
    });
  }, []);

  // 保存编辑的分类
  const saveEditCategory = useCallback(() => {
    if (!editCategory.name.trim() || !editingCategory) return;

    const updatedCategories = categories.map(category => 
      category.id === editingCategory 
        ? {
            ...category,
            name: editCategory.name.trim(),
            description: editCategory.description.trim(),
            color: editCategory.color,
            icon: editCategory.icon,
            parentId: editCategory.parentId || undefined,
            updatedAt: new Date().toISOString()
          }
        : category
    );

    saveCategories(updatedCategories);
    setEditingCategory(null);
  }, [editCategory, editingCategory, categories, saveCategories]);

  // 删除分类
  const deleteCategory = useCallback((categoryId: string) => {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return;

    const hasSubCategories = categories.some(c => c.parentId === categoryId);
    const confirmMessage = hasSubCategories 
      ? '确定要删除这个分类吗？它的子分类也会被删除，关联的任务将失去分类。'
      : `确定要删除分类"${category.name}"吗？关联的任务将失去分类。`;

    if (confirm(confirmMessage)) {
      // 删除分类及其子分类
      const categoriesToDelete = getAllSubCategories(categoryId);
      const updatedCategories = categories.filter(c => 
        !categoriesToDelete.includes(c.id) && c.id !== categoryId
      );
      saveCategories(updatedCategories);
    }
  }, [categories, saveCategories]);

  // 获取所有子分类ID
  const getAllSubCategories = useCallback((parentId: string): string[] => {
    const subCategories: string[] = [];
    const directChildren = categories.filter(c => c.parentId === parentId);
    
    directChildren.forEach(child => {
      subCategories.push(child.id);
      subCategories.push(...getAllSubCategories(child.id));
    });
    
    return subCategories;
  }, [categories]);

  // 切换分类展开状态
  const toggleCategoryExpansion = useCallback((categoryId: string) => {
    const updatedCategories = categories.map(category =>
      category.id === categoryId
        ? { ...category, isExpanded: !category.isExpanded }
        : category
    );
    saveCategories(updatedCategories);
  }, [categories, saveCategories]);

  // 取消编辑
  const cancelEdit = useCallback(() => {
    setEditingCategory(null);
    setIsCreating(false);
  }, []);

  // 构建分类树结构
  const buildCategoryTree = useCallback((parentId?: string): Category[] => {
    return categories
      .filter(category => category.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [categories]);

  // 过滤分类
  const filteredCategories = React.useMemo(() => {
    if (!searchQuery.trim()) {
      return buildCategoryTree();
    }

    const query = searchQuery.toLowerCase();
    return categories.filter(category => 
      category.name.toLowerCase().includes(query) ||
      category.description?.toLowerCase().includes(query)
    );
  }, [categories, searchQuery, buildCategoryTree]);

  // 获取可选的父分类
  const getParentCategoryOptions = useCallback((excludeId?: string) => {
    return categories.filter(category => 
      category.id !== excludeId && 
      !category.parentId // 只显示顶级分类作为父分类选项
    );
  }, [categories]);

  // 渲染分类项
  const renderCategoryItem = useCallback((category: Category, level: number = 0) => {
    const isEditing = editingCategory === category.id;
    const hasChildren = categories.some(c => c.parentId === category.id);
    const children = buildCategoryTree(category.id);

    return (
      <div key={category.id}>
        <Card className={`border hover:shadow-md transition-shadow ${level > 0 ? 'ml-6 border-l-4' : ''}`}>
          <CardContent className="p-4">
            {isEditing ? (
              <div className="space-y-3">
                <div>
                  <Label>分类名称</Label>
                  <Input
                    value={editCategory.name}
                    onChange={(e) => setEditCategory({...editCategory, name: e.target.value})}
                    placeholder="输入分类名称"
                  />
                </div>

                <div>
                  <Label>描述</Label>
                  <Input
                    value={editCategory.description}
                    onChange={(e) => setEditCategory({...editCategory, description: e.target.value})}
                    placeholder="输入分类描述（可选）"
                  />
                </div>

                <div>
                  <Label>父分类</Label>
                  <Select 
                    value={editCategory.parentId} 
                    onValueChange={(value) => setEditCategory({...editCategory, parentId: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="选择父分类（可选）" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">无父分类</SelectItem>
                      {getParentCategoryOptions(category.id).map(parent => (
                        <SelectItem key={parent.id} value={parent.id}>
                          {parent.icon} {parent.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>颜色</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {CATEGORY_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => setEditCategory({...editCategory, color})}
                        className={`w-6 h-6 rounded-full border-2 ${
                          editCategory.color === color ? 'border-gray-600' : 'border-gray-300'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <Label>图标</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {CATEGORY_ICONS.map(icon => (
                      <button
                        key={icon}
                        onClick={() => setEditCategory({...editCategory, icon})}
                        className={`w-8 h-8 border rounded ${
                          editCategory.icon === icon ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEditCategory}>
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
                  <div className="flex items-center space-x-2 flex-1">
                    {hasChildren && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleCategoryExpansion(category.id)}
                        className="h-6 w-6 p-0"
                      >
                        {category.isExpanded ? 
                          <ChevronDown className="w-4 h-4" /> : 
                          <ChevronRight className="w-4 h-4" />
                        }
                      </Button>
                    )}
                    
                    <span className="text-lg">{category.icon}</span>
                    <Badge 
                      className="text-white cursor-pointer"
                      style={{ backgroundColor: category.color }}
                      onClick={() => {
                        onCategorySelect?.(category);
                        onTasksFilter?.(category.id);
                      }}
                    >
                      <Folder className="w-3 h-3 mr-1" />
                      {category.name}
                    </Badge>
                    
                    <Badge variant="outline" className="text-xs">
                      {category.taskCount} 个任务
                    </Badge>
                  </div>
                  
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => startEditCategory(category)}
                    >
                      <Edit3 className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteCategory(category.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {category.description && (
                  <p className="text-sm text-gray-600 ml-8">{category.description}</p>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500 ml-8">
                  <span>创建于 {new Date(category.createdAt).toLocaleDateString('zh-CN')}</span>
                  {category.parentId && (
                    <span>子分类</span>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 子分类 */}
        {hasChildren && category.isExpanded && (
          <div className="mt-2">
            {children.map(child => renderCategoryItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  }, [
    editingCategory, 
    editCategory, 
    categories, 
    buildCategoryTree,
    toggleCategoryExpansion,
    onCategorySelect, 
    onTasksFilter,
    startEditCategory, 
    saveEditCategory, 
    deleteCategory, 
    cancelEdit,
    getParentCategoryOptions
  ]);

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <FolderOpen className="w-5 h-5" />
            <span>任务分类</span>
            <Badge variant="outline">{categories.length} 个分类</Badge>
          </CardTitle>

          <Button onClick={() => setIsCreating(true)} disabled={isCreating}>
            <Plus className="w-4 h-4 mr-1" />
            新建分类
          </Button>
        </div>

        {/* 搜索 */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="搜索分类..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </CardHeader>

      <CardContent>
        {/* 新建分类表单 */}
        {isCreating && (
          <Card className="mb-6 border-blue-200 bg-blue-50">
            <CardContent className="p-4">
              <h3 className="font-medium mb-3">创建新分类</h3>
              <div className="space-y-3">
                <div>
                  <Label>分类名称</Label>
                  <Input
                    value={newCategory.name}
                    onChange={(e) => setNewCategory({...newCategory, name: e.target.value})}
                    placeholder="输入分类名称"
                  />
                </div>

                <div>
                  <Label>描述</Label>
                  <Input
                    value={newCategory.description}
                    onChange={(e) => setNewCategory({...newCategory, description: e.target.value})}
                    placeholder="输入分类描述（可选）"
                  />
                </div>

                <div>
                  <Label>父分类</Label>
                  <Select 
                    value={newCategory.parentId} 
                    onValueChange={(value) => setNewCategory({...newCategory, parentId: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="选择父分类（可选）" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">无父分类</SelectItem>
                      {getParentCategoryOptions().map(parent => (
                        <SelectItem key={parent.id} value={parent.id}>
                          {parent.icon} {parent.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>颜色</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {CATEGORY_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => setNewCategory({...newCategory, color})}
                        className={`w-6 h-6 rounded-full border-2 ${
                          newCategory.color === color ? 'border-gray-600' : 'border-gray-300'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <Label>图标</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {CATEGORY_ICONS.map(icon => (
                      <button
                        key={icon}
                        onClick={() => setNewCategory({...newCategory, icon})}
                        className={`w-8 h-8 border rounded ${
                          newCategory.icon === icon ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                        }`}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button onClick={createCategory} disabled={!newCategory.name.trim()}>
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

        {/* 分类列表 */}
        {filteredCategories.length === 0 ? (
          <div className="text-center py-12">
            <FolderOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">
              {searchQuery ? '没有找到匹配的分类' : '暂无分类'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCategories.map(category => renderCategoryItem(category))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}