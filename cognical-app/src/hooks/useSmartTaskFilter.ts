/**
 * 智能任务过滤Hook
 * 利用缓存机制提升大量任务时的过滤性能
 */

import { useMemo, useCallback } from 'react';
import { useTaskStore } from '../store/useTaskStore';
import { Task } from '../types/Task';

export interface TaskFilters {
  searchQuery?: string;
  status?: string;
  priority?: string;
  tags?: string[];
  dueDate?: {
    from?: string;
    to?: string;
  };
  sortBy?: 'dueDate' | 'priority' | 'createdAt' | 'title';
  sortOrder?: 'asc' | 'desc';
}

export interface UseSmartTaskFilterOptions {
  enableCache?: boolean;
  pageSize?: number;
  currentPage?: number;
}

export function useSmartTaskFilter(
  filters: TaskFilters,
  options: UseSmartTaskFilterOptions = {}
) {
  const {
    enableCache = true,
    pageSize = 50,
    currentPage = 1
  } = options;

  const {
    tasks,
    getCachedFilteredTasks,
    setCachedFilteredTasks,
    getCachedSearchResults,
    setCachedSearchResults,
    ensureInitialized
  } = useTaskStore();

  // 生成缓存键
  const generateFilterKey = useCallback((filters: TaskFilters) => {
    const key = JSON.stringify({
      status: filters.status,
      priority: filters.priority,
      tags: filters.tags?.sort(),
      dueDate: filters.dueDate,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder
    });
    return `filter_${btoa(key)}`;
  }, []);

  const generateSearchKey = useCallback((query: string) => {
    return `search_${query.toLowerCase().trim()}`;
  }, []);

  // 执行搜索
  const performSearch = useCallback((tasks: Task[], query: string): Task[] => {
    if (!query.trim()) return tasks;

    const searchTerm = query.toLowerCase();
    return tasks.filter(task => {
      const titleMatch = task.title.toLowerCase().includes(searchTerm);
      const descMatch = task.description?.toLowerCase().includes(searchTerm);
      const tagsMatch = task.tags?.some(tag => 
        tag.toLowerCase().includes(searchTerm)
      );
      return titleMatch || descMatch || tagsMatch;
    });
  }, []);

  // 执行过滤
  const performFilter = useCallback((tasks: Task[], filters: TaskFilters): Task[] => {
    let filtered = [...tasks];

    // 状态过滤
    if (filters.status && filters.status !== 'all') {
      filtered = filtered.filter(task => task.status === filters.status);
    }

    // 优先级过滤
    if (filters.priority && filters.priority !== 'all') {
      filtered = filtered.filter(task => {
        const taskPriority = typeof task.priority === 'number' 
          ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low')
          : task.priority;
        return taskPriority === filters.priority;
      });
    }

    // 标签过滤
    if (filters.tags && filters.tags.length > 0) {
      filtered = filtered.filter(task => 
        task.tags?.some(tag => filters.tags!.includes(tag))
      );
    }

    // 截止日期过滤
    if (filters.dueDate) {
      filtered = filtered.filter(task => {
        if (!task.dueDate) return false;
        const taskDate = new Date(task.dueDate);
        
        if (filters.dueDate!.from) {
          const fromDate = new Date(filters.dueDate!.from);
          if (taskDate < fromDate) return false;
        }
        
        if (filters.dueDate!.to) {
          const toDate = new Date(filters.dueDate!.to);
          if (taskDate > toDate) return false;
        }
        
        return true;
      });
    }

    return filtered;
  }, []);

  // 执行排序
  const performSort = useCallback((tasks: Task[], sortBy?: string, sortOrder: 'asc' | 'desc' = 'asc'): Task[] => {
    if (!sortBy) return tasks;

    const sorted = [...tasks].sort((a, b) => {
      let result = 0;

      switch (sortBy) {
        case 'dueDate':
          if (!a.dueDate && !b.dueDate) result = 0;
          else if (!a.dueDate) result = 1;
          else if (!b.dueDate) result = -1;
          else result = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          break;

        case 'priority':
          const getPriorityValue = (priority: string | number) => {
            if (typeof priority === 'number') return priority;
            return priority === 'high' ? 3 : priority === 'medium' ? 2 : 1;
          };
          result = getPriorityValue(b.priority) - getPriorityValue(a.priority);
          break;

        case 'createdAt':
          result = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          break;

        case 'title':
          result = a.title.localeCompare(b.title);
          break;

        default:
          result = 0;
      }

      return sortOrder === 'desc' ? -result : result;
    });

    return sorted;
  }, []);

  // 主要的过滤逻辑
  const filteredTasks = useMemo(() => {
    const startTime = performance.now();
    
    // 确保数据已初始化
    ensureInitialized();

    let result: Task[] = tasks;

    // 1. 先处理搜索（如果有）
    if (filters.searchQuery?.trim() && enableCache) {
      const searchKey = generateSearchKey(filters.searchQuery);
      const cachedSearch = getCachedSearchResults(searchKey);
      
      if (cachedSearch) {
        result = cachedSearch;
      } else {
        result = performSearch(tasks, filters.searchQuery);
        setCachedSearchResults(searchKey, result);
      }
    } else if (filters.searchQuery?.trim()) {
      result = performSearch(tasks, filters.searchQuery);
    }

    // 2. 再处理其他过滤条件
    const filterKey = generateFilterKey(filters);
    
    if (enableCache && !filters.searchQuery?.trim()) {
      const cachedFiltered = getCachedFilteredTasks(filterKey);
      
      if (cachedFiltered) {
        result = cachedFiltered;
      } else {
        result = performFilter(result, filters);
        result = performSort(result, filters.sortBy, filters.sortOrder);
        setCachedFilteredTasks(filterKey, result);
      }
    } else {
      result = performFilter(result, filters);
      result = performSort(result, filters.sortBy, filters.sortOrder);
    }

    const endTime = performance.now();
    const filterTime = endTime - startTime;
    
    if (filterTime > 10) {
      console.warn(`任务过滤耗时: ${filterTime.toFixed(2)}ms, 结果数量: ${result.length}`);
    }

    return result;
  }, [
    tasks,
    filters,
    enableCache,
    generateFilterKey,
    generateSearchKey,
    getCachedFilteredTasks,
    setCachedFilteredTasks,
    getCachedSearchResults,
    setCachedSearchResults,
    performSearch,
    performFilter,
    performSort,
    ensureInitialized
  ]);

  // 分页处理
  const paginatedTasks = useMemo(() => {
    if (!pageSize || pageSize <= 0) return filteredTasks;
    
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredTasks.slice(startIndex, endIndex);
  }, [filteredTasks, pageSize, currentPage]);

  // 分页信息
  const paginationInfo = useMemo(() => {
    const totalTasks = filteredTasks.length;
    const totalPages = pageSize > 0 ? Math.ceil(totalTasks / pageSize) : 1;
    const startIndex = pageSize > 0 ? (currentPage - 1) * pageSize + 1 : 1;
    const endIndex = pageSize > 0 ? Math.min(currentPage * pageSize, totalTasks) : totalTasks;
    
    return {
      totalTasks,
      totalPages,
      currentPage,
      startIndex,
      endIndex,
      hasNextPage: currentPage < totalPages,
      hasPreviousPage: currentPage > 1
    };
  }, [filteredTasks.length, pageSize, currentPage]);

  return {
    tasks: paginatedTasks,
    allFilteredTasks: filteredTasks,
    paginationInfo,
    isLoading: false, // 由于使用缓存，过滤本身不会产生loading状态
    totalCount: filteredTasks.length
  };
}