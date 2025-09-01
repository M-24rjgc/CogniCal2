/**
 * 任务图表组件
 * 提供各种数据可视化图表
 */

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Task } from '../../types/Task';

interface TaskChartsProps {
  tasks: Task[];
  className?: string;
}

interface ChartData {
  label: string;
  value: number;
  color: string;
  percentage: number;
}

export function TaskStatusChart({ tasks }: TaskChartsProps) {
  const statusData = useMemo((): ChartData[] => {
    const statusCounts = tasks.reduce((acc: Record<string, number>, task: Task) => {
      acc[task.status] = (acc[task.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const total = tasks.length;
    const statusConfig = {
      'pending': { label: '待处理', color: '#6B7280' },
      'in-progress': { label: '进行中', color: '#3B82F6' },
      'completed': { label: '已完成', color: '#10B981' },
      'cancelled': { label: '已取消', color: '#EF4444' }
    };

    return Object.entries(statusCounts).map(([status, count]) => ({
      label: statusConfig[status as keyof typeof statusConfig]?.label || status,
      value: count,
      color: statusConfig[status as keyof typeof statusConfig]?.color || '#6B7280',
      percentage: total > 0 ? (count / total) * 100 : 0
    }));
  }, [tasks]);

  const maxValue = Math.max(...statusData.map(d => d.value), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>任务状态分布</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {statusData.map((data, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: data.color }}
                  />
                  <span className="text-sm font-medium">{data.label}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">{data.value}</span>
                  <Badge variant="outline">{data.percentage.toFixed(1)}%</Badge>
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(data.value / maxValue) * 100}%`,
                    backgroundColor: data.color
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function TaskPriorityChart({ tasks }: TaskChartsProps) {
  const priorityData = useMemo((): ChartData[] => {
    const priorityCounts = tasks.reduce((acc, task) => {
      const priority = typeof task.priority === 'number' 
        ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low')
        : task.priority;
      acc[priority] = (acc[priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const total = tasks.length;
    const priorityConfig = {
      'high': { label: '高优先级', color: '#EF4444' },
      'medium': { label: '中优先级', color: '#F59E0B' },
      'low': { label: '低优先级', color: '#10B981' }
    };

    return Object.entries(priorityConfig).map(([priority, config]) => ({
      label: config.label,
      value: priorityCounts[priority] || 0,
      color: config.color,
      percentage: total > 0 ? ((priorityCounts[priority] || 0) / total) * 100 : 0
    }));
  }, [tasks]);

  const total = priorityData.reduce((sum, data) => sum + data.value, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>优先级分布</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* 环形图 */}
          <div className="flex items-center justify-center">
            <div className="relative w-40 h-40">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {priorityData.reduce((acc, data, index) => {
                  const percentage = total > 0 ? (data.value / total) * 100 : 0;
                  const strokeDasharray = `${percentage} ${100 - percentage}`;
                  const strokeDashoffset = -acc.offset;
                  
                  acc.elements.push(
                    <circle
                      key={index}
                      cx="50"
                      cy="50"
                      r="15"
                      fill="transparent"
                      stroke={data.color}
                      strokeWidth="8"
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-all duration-300"
                    />
                  );
                  
                  acc.offset += percentage;
                  return acc;
                }, { elements: [] as React.ReactElement[], offset: 0 }).elements}
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-2xl font-bold">{total}</div>
                  <div className="text-xs text-gray-500">总计</div>
                </div>
              </div>
            </div>
          </div>

          {/* 图例 */}
          <div className="space-y-2">
            {priorityData.map((data, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: data.color }}
                  />
                  <span className="text-sm">{data.label}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium">{data.value}</span>
                  <span className="text-xs text-gray-500">({data.percentage.toFixed(1)}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TaskTimelineChart({ tasks }: TaskChartsProps) {
  const timelineData = useMemo(() => {
    // 调试信息：输出任务数据
    console.log('TaskTimelineChart - 接收到的任务数据:', tasks);
    console.log('任务总数:', tasks.length);
    
    // 获取最近30天的数据
    const days = 30;
    const data = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const created = tasks.filter(t => {
        const taskCreatedDate = t.createdAt ? t.createdAt.split('T')[0] : null;
        return taskCreatedDate === dateStr;
      }).length;
      
      const completed = tasks.filter(t => {
        const taskCompletedDate = t.completedAt ? t.completedAt.split('T')[0] : null;
        return t.status === 'completed' && taskCompletedDate === dateStr;
      }).length;
      
      // 调试：输出今天的数据
      if (i === 0) {
        console.log(`今天 (${dateStr}) 的数据:`, { created, completed });
        console.log('今天创建的任务:', tasks.filter(t => {
          const taskCreatedDate = t.createdAt ? t.createdAt.split('T')[0] : null;
          return taskCreatedDate === dateStr;
        }));
        console.log('今天完成的任务:', tasks.filter(t => {
          const taskCompletedDate = t.completedAt ? t.completedAt.split('T')[0] : null;
          return t.status === 'completed' && taskCompletedDate === dateStr;
        }));
      }
      
      data.push({
        date: dateStr,
        created,
        completed,
        display: `${date.getMonth() + 1}/${date.getDate()}`
      });
    }
    
    console.log('生成的时间线数据:', data);
    return data;
  }, [tasks]);

  const maxValue = Math.max(
    ...timelineData.map(d => Math.max(d.created, d.completed)),
    1
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>任务趋势 (最近30天)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* 图表 */}
          <div className="h-48 flex items-end justify-between border-b border-l pb-8 pl-2">
            <div className="flex items-end justify-between w-full">
              {timelineData.map((data, index) => {
                // 更严格的标签显示策略：每6个数据点显示一个标签，及第一个和最后一个
                const shouldShowLabel = index === 0 || index === timelineData.length - 1 || index % 6 === 0;
                
                return (
                  <div key={index} className="flex flex-col items-center space-y-1 flex-1 min-w-0">
                    <div className="flex space-x-0.5 items-end h-32">
                      <div
                        className="bg-blue-500 w-1.5 rounded-t transition-all duration-300 hover:bg-blue-600"
                        style={{ 
                          height: `${(data.created / maxValue) * 100}%`,
                          minHeight: data.created > 0 ? '2px' : '0'
                        }}
                        title={`创建: ${data.created}个`}
                      />
                      <div
                        className="bg-green-500 w-1.5 rounded-t transition-all duration-300 hover:bg-green-600"
                        style={{ 
                          height: `${(data.completed / maxValue) * 100}%`,
                          minHeight: data.completed > 0 ? '2px' : '0'
                        }}
                        title={`完成: ${data.completed}个`}
                      />
                    </div>
                    {shouldShowLabel && (
                      <span className="text-xs text-gray-500 whitespace-nowrap transform rotate-45 origin-bottom-left text-center mt-2">
                        {data.display}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 图例 */}
          <div className="flex items-center justify-center space-x-6 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span>创建任务</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded"></div>
              <span>完成任务</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function TaskCompletionRateChart({ tasks }: TaskChartsProps) {
  const weeklyData = useMemo(() => {
    // 获取最近8周的数据
    const weeks = 8;
    const data = [];
    
    for (let i = weeks - 1; i >= 0; i--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (i * 7));
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      
      const weekTasks = tasks.filter(t => {
        const createdDate = new Date(t.createdAt);
        return createdDate >= weekStart && createdDate <= weekEnd;
      });
      
      const completedTasks = weekTasks.filter(t => t.status === 'completed').length;
      const totalTasks = weekTasks.length;
      const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      
      data.push({
        week: `第${weeks - i}周`,
        completionRate,
        completed: completedTasks,
        total: totalTasks
      });
    }
    
    return data;
  }, [tasks]);

  const maxRate = Math.max(...weeklyData.map(d => d.completionRate), 100);

  return (
    <Card>
      <CardHeader>
        <CardTitle>完成率趋势 (最近8周)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* 图表 */}
          <div className="h-40 flex items-end justify-between border-b border-l pb-2 pl-2">
            {weeklyData.map((data, index) => (
              <div key={index} className="flex flex-col items-center space-y-1 flex-1">
                <div
                  className="bg-gradient-to-t from-blue-500 to-blue-400 w-8 rounded-t transition-all duration-300 hover:from-blue-600 hover:to-blue-500"
                  style={{ 
                    height: `${(data.completionRate / maxRate) * 100}%`,
                    minHeight: '4px'
                  }}
                  title={`完成率: ${data.completionRate.toFixed(1)}% (${data.completed}/${data.total})`}
                />
                <span className="text-xs text-gray-500">{data.week}</span>
              </div>
            ))}
          </div>

          {/* 统计信息 */}
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="text-lg font-bold text-blue-600">
                {weeklyData.length > 0 ? weeklyData[weeklyData.length - 1].completionRate.toFixed(1) : 0}%
              </div>
              <div className="text-xs text-gray-600">本周完成率</div>
            </div>
            <div>
              <div className="text-lg font-bold text-green-600">
                {weeklyData.length > 0 
                  ? (weeklyData.reduce((sum, d) => sum + d.completionRate, 0) / weeklyData.length).toFixed(1)
                  : 0
                }%
              </div>
              <div className="text-xs text-gray-600">平均完成率</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default {
  TaskStatusChart,
  TaskPriorityChart,
  TaskTimelineChart,
  TaskCompletionRateChart
};