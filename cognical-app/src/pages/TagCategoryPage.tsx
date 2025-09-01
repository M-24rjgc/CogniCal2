/**
 * 标签和分类管理页面
 * 整合标签管理和分类管理功能
 */

import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import TagManager, { TagData } from '../components/search/TagManager';
import TaskCategories, { Category } from '../components/search/TaskCategories';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Tag, FolderOpen, BarChart3, Lightbulb } from 'lucide-react';

interface TagCategoryPageProps {
  onTagSelect?: (tag: TagData) => void;
  onCategorySelect?: (category: Category) => void;
  onTasksFilter?: (filterType: 'tag' | 'category', filterId: string) => void;
}

export default function TagCategoryPage({ 
  onTagSelect, 
  onCategorySelect, 
  onTasksFilter 
}: TagCategoryPageProps) {
  const [activeTab, setActiveTab] = useState('tags');
  const [recentTags, setRecentTags] = useState<TagData[]>([]);
  const [recentCategories, setRecentCategories] = useState<Category[]>([]);

  // 处理标签变化
  const handleTagsChange = (tags: TagData[]) => {
    setRecentTags(tags.slice(0, 5)); // 显示最近的5个标签
  };

  // 处理分类选择
  const handleCategorySelect = (category: Category) => {
    onCategorySelect?.(category);
    onTasksFilter?.('category', category.id);
  };

  // 处理标签选择
  const handleTagSelect = (tag: TagData) => {
    onTagSelect?.(tag);
    onTasksFilter?.('tag', tag.id);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">标签与分类管理</h1>
        <p className="text-gray-600">管理您的任务标签和分类，让任务组织更有序</p>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Tag className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">标签总数</p>
                <p className="text-2xl font-bold">{recentTags.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-green-100 rounded-lg">
                <FolderOpen className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">分类总数</p>
                <p className="text-2xl font-bold">{recentCategories.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">使用率</p>
                <p className="text-2xl font-bold">
                  {recentTags.length > 0 ? 
                    Math.round((recentTags.filter(t => t.taskCount > 0).length / recentTags.length) * 100) : 0
                  }%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 使用技巧 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            <span>使用技巧</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <h4 className="font-medium text-blue-600 mb-2">📋 标签使用建议</h4>
              <ul className="space-y-1 text-gray-600">
                <li>• 使用短小精准的标签名称</li>
                <li>• 为标签选择合适的颜色便于识别</li>
                <li>• 定期清理不再使用的标签</li>
                <li>• 建立标签使用规范避免重复</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-green-600 mb-2">📁 分类组织技巧</h4>
              <ul className="space-y-1 text-gray-600">
                <li>• 按照工作生活划分主要分类</li>
                <li>• 使用子分类进行细化管理</li>
                <li>• 为分类设置清晰的描述</li>
                <li>• 合理使用分类层级避免过深</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 主要内容区域 */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="tags" className="flex items-center space-x-2">
            <Tag className="w-4 h-4" />
            <span>标签管理</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="flex items-center space-x-2">
            <FolderOpen className="w-4 h-4" />
            <span>分类管理</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tags" className="mt-6">
          <TagManager 
            onTagsChange={handleTagsChange}
            onTagSelect={handleTagSelect}
          />
        </TabsContent>

        <TabsContent value="categories" className="mt-6">
          <TaskCategories 
            onCategorySelect={handleCategorySelect}
            onTasksFilter={(categoryId) => onTasksFilter?.('category', categoryId)}
          />
        </TabsContent>
      </Tabs>

      {/* 快速访问面板 */}
      {(recentTags.length > 0 || recentCategories.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>快速访问</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentTags.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">常用标签</h4>
                  <div className="flex flex-wrap gap-2">
                    {recentTags.map(tag => (
                      <Badge
                        key={tag.id}
                        className="text-white cursor-pointer hover:opacity-80"
                        style={{ backgroundColor: tag.color }}
                        onClick={() => handleTagSelect(tag)}
                      >
                        <span className="mr-1">{tag.icon}</span>
                        {tag.name}
                        <span className="ml-1 text-xs">({tag.taskCount})</span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {recentCategories.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">常用分类</h4>
                  <div className="flex flex-wrap gap-2">
                    {recentCategories.map(category => (
                      <Badge
                        key={category.id}
                        className="text-white cursor-pointer hover:opacity-80"
                        style={{ backgroundColor: category.color }}
                        onClick={() => handleCategorySelect(category)}
                      >
                        <span className="mr-1">{category.icon}</span>
                        {category.name}
                        <span className="ml-1 text-xs">({category.taskCount})</span>
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}