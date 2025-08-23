/**
 * 任务统计和数据可视化页面
 * 提供全面的任务数据分析和可视化展示
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { useTaskStore } from '../store/useTaskStore';
import ProductivityAnalysis from '../components/ProductivityAnalysis';
import {
  TaskStatusChart,
  TaskPriorityChart,
  TaskTimelineChart,
  TaskCompletionRateChart
} from '../components/TaskCharts';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  Calendar,
  Trophy,
  Target,
  Clock,
  CheckCircle,
  AlertCircle,
  Zap,
  Download,
  RefreshCw
} from 'lucide-react';

interface TaskAnalytics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number;
  avgCompletionTime: number;
  todayCompleted: number;
  weekCompleted: number;
  monthCompleted: number;
}

interface PriorityStats {
  high: number;
  medium: number;
  low: number;
}

interface TimelineData {
  date: string;
  completed: number;
  created: number;
}

export default function AnalyticsPage() {
  const { tasks } = useTaskStore();
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'quarter'>('month');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // 计算任务分析数据
  const analytics = useMemo((): TaskAnalytics => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in-progress').length;
    
    const overdueTasks = tasks.filter(t => {
      if (!t.dueDate || t.status === 'completed') return false;
      return new Date(t.dueDate) < now;
    }).length;

    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    // 计算平均完成时间
    const completedWithTime = tasks.filter(t => 
      t.status === 'completed' && t.completedAt && t.createdAt
    );
    const avgCompletionTime = completedWithTime.length > 0 
      ? completedWithTime.reduce((acc, task) => {
          const created = new Date(task.createdAt).getTime();
          const completed = new Date(task.completedAt!).getTime();
          return acc + (completed - created);
        }, 0) / completedWithTime.length / (1000 * 60 * 60 * 24) // 转换为天
      : 0;

    const todayCompleted = tasks.filter(t => 
      t.status === 'completed' && t.completedAt &&
      new Date(t.completedAt) >= today
    ).length;

    const weekCompleted = tasks.filter(t => 
      t.status === 'completed' && t.completedAt &&
      new Date(t.completedAt) >= weekAgo
    ).length;

    const monthCompleted = tasks.filter(t => 
      t.status === 'completed' && t.completedAt &&
      new Date(t.completedAt) >= monthAgo
    ).length;

    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks,
      completionRate,
      avgCompletionTime,
      todayCompleted,
      weekCompleted,
      monthCompleted
    };
  }, [tasks]);

  // 优先级统计
  const priorityStats = useMemo((): PriorityStats => {
    return tasks.reduce((acc, task) => {
      const priority = typeof task.priority === 'number' 
        ? (task.priority === 3 ? 'high' : task.priority === 2 ? 'medium' : 'low')
        : task.priority;
      
      acc[priority as keyof PriorityStats] = (acc[priority as keyof PriorityStats] || 0) + 1;
      return acc;
    }, { high: 0, medium: 0, low: 0 });
  }, [tasks]);

  // 时间线数据
  const timelineData = useMemo((): TimelineData[] => {
    const days = selectedPeriod === 'week' ? 7 : selectedPeriod === 'month' ? 30 : 90;
    const data: TimelineData[] = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const completed = tasks.filter(t => 
        t.status === 'completed' && t.completedAt &&
        t.completedAt.startsWith(dateStr)
      ).length;
      
      const created = tasks.filter(t => 
        t.createdAt.startsWith(dateStr)
      ).length;
      
      data.push({
        date: dateStr,
        completed,
        created
      });
    }
    
    return data;
  }, [tasks, selectedPeriod]);

  // 刷新数据
  const handleRefresh = async () => {
    setIsRefreshing(true);
    // 模拟刷新延迟
    await new Promise(resolve => setTimeout(resolve, 1000));
    setIsRefreshing(false);
  };

  // 导出数据
  const handleExportData = () => {
    const data = {
      analytics,
      priorityStats,
      timelineData,
      exportTime: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `task-analytics-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">数据分析中心</h1>
          <p className="text-gray-600">深入了解您的任务完成情况和工作效率</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-4 h-4 mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
            刷新数据
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportData}>
            <Download className="w-4 h-4 mr-1" />
            导出数据
          </Button>
        </div>
      </div>

      {/* 关键指标卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">总任务数</p>
                <p className="text-2xl font-bold">{analytics.totalTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">完成率</p>
                <p className="text-2xl font-bold">{analytics.completionRate.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">平均完成时间</p>
                <p className="text-2xl font-bold">{analytics.avgCompletionTime.toFixed(1)}天</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-red-100 rounded-lg">
                <AlertCircle className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">逾期任务</p>
                <p className="text-2xl font-bold">{analytics.overdueTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 主要分析内容 */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview" className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4" />
            <span>概览</span>
          </TabsTrigger>
          <TabsTrigger value="trends" className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4" />
            <span>趋势</span>
          </TabsTrigger>
          <TabsTrigger value="productivity" className="flex items-center space-x-2">
            <Zap className="w-4 h-4" />
            <span>效率</span>
          </TabsTrigger>
          <TabsTrigger value="achievements" className="flex items-center space-x-2">
            <Trophy className="w-4 h-4" />
            <span>成就</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TaskStatusChart tasks={tasks} />
            <TaskPriorityChart tasks={tasks} />
          </div>
          <div className="grid grid-cols-1 gap-6">
            <TaskCompletionRateChart tasks={tasks} />
          </div>
        </TabsContent>

        <TabsContent value="trends" className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6">
            <TaskTimelineChart tasks={tasks} />
          </div>
        </TabsContent>

        <TabsContent value="productivity" className="mt-6">
          <ProductivityAnalysis tasks={tasks} />
        </TabsContent>

        <TabsContent value="achievements" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 成就徽章 */}
            {[
              {
                icon: Trophy,
                title: '完成者',
                description: `完成了 ${analytics.completedTasks} 个任务`,
                unlocked: analytics.completedTasks >= 10,
                color: 'text-yellow-600'
              },
              {
                icon: Target,
                title: '高效达人',
                description: `完成率达到 ${analytics.completionRate.toFixed(1)}%`,
                unlocked: analytics.completionRate >= 80,
                color: 'text-blue-600'
              },
              {
                icon: Zap,
                title: '速度之王',
                description: `平均 ${analytics.avgCompletionTime.toFixed(1)} 天完成任务`,
                unlocked: analytics.avgCompletionTime <= 3,
                color: 'text-green-600'
              },
              {
                icon: Calendar,
                title: '守时标兵',
                description: `逾期任务仅 ${analytics.overdueTasks} 个`,
                unlocked: analytics.overdueTasks <= 2,
                color: 'text-purple-600'
              },
              {
                icon: CheckCircle,
                title: '今日英雄',
                description: `今天完成了 ${analytics.todayCompleted} 个任务`,
                unlocked: analytics.todayCompleted >= 3,
                color: 'text-red-600'
              },
              {
                icon: TrendingUp,
                title: '进步之星',
                description: `本周完成 ${analytics.weekCompleted} 个任务`,
                unlocked: analytics.weekCompleted >= 7,
                color: 'text-indigo-600'
              }
            ].map((achievement, index) => (
              <Card key={index} className={achievement.unlocked ? 'ring-2 ring-yellow-400' : 'opacity-60'}>
                <CardContent className="p-6 text-center">
                  <div className={`inline-flex p-3 rounded-full mb-3 ${
                    achievement.unlocked ? 'bg-yellow-100' : 'bg-gray-100'
                  }`}>
                    <achievement.icon className={`w-6 h-6 ${
                      achievement.unlocked ? achievement.color : 'text-gray-400'
                    }`} />
                  </div>
                  <h3 className="font-semibold mb-2">{achievement.title}</h3>
                  <p className="text-sm text-gray-600">{achievement.description}</p>
                  {achievement.unlocked && (
                    <Badge className="mt-2 bg-yellow-500">已解锁</Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}