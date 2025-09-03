/**
 * 任务搜索页面
 * 整合高级搜索功能和搜索结果展示
 */

import React, { useState, useCallback } from 'react';
import AdvancedTaskSearch from '../components/search/AdvancedTaskSearch';
import TaskSearchResults from '../components/search/TaskSearchResults';
import { TaskFilters } from '../hooks/useSmartTaskFilter';
import { Task } from '../types/Task';
import { useTaskStore } from '../store/useTaskStore';

interface SearchPageProps {
  onTaskSelect: (taskId: number) => void;
  onTaskEdit: (taskId: number) => void;
}

export default function SearchPage({ onTaskSelect, onTaskEdit }: SearchPageProps) {
  const [currentFilters, setCurrentFilters] = useState<TaskFilters>({});
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const { updateTask, deleteTask } = useTaskStore();

  // 处理过滤器变化
  const handleFiltersChange = useCallback((filters: TaskFilters) => {
    setCurrentFilters(filters);
  }, []);

  // 处理搜索结果变化
  const handleTasksFiltered = useCallback((tasks: Task[]) => {
    setFilteredTasks(tasks);
  }, []);

  // 完成任务
  const handleTaskComplete = useCallback(async (taskId: number) => {
    try {
      await updateTask(taskId.toString(), { 
        status: 'completed',
        completedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error('完成任务失败:', error);
    }
  }, [updateTask]);

  // 删除任务
  const handleTaskDelete = useCallback(async (taskId: number) => {
    try {
      await deleteTask(taskId.toString());
    } catch (error) {
      console.error('删除任务失败:', error);
    }
  }, [deleteTask]);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">任务搜索</h1>
        <p className="text-gray-600">使用高级搜索功能快速找到您需要的任务</p>
      </div>

      {/* 高级搜索组件 */}
      <AdvancedTaskSearch
        onFiltersChange={handleFiltersChange}
        onTasksFiltered={handleTasksFiltered}
      />

      {/* 搜索结果 */}
      <TaskSearchResults
        tasks={filteredTasks}
        totalCount={filteredTasks.length}
        searchQuery={currentFilters.searchQuery}
        onTaskSelect={onTaskSelect}
        onTaskEdit={onTaskEdit}
        onTaskDelete={handleTaskDelete}
        onTaskComplete={handleTaskComplete}
      />
    </div>
  );
}