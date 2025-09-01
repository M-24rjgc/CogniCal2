/**
 * 任务统计组件
 * 展示任务数据的各种图表和统计信息
 */

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { useTaskStats } from '../../hooks/useTaskStats';
import {
  BarChart3,
  PieChart,
  TrendingUp,
  Calendar,
  Target,
  Trophy,
  Clock,
  AlertCircle,
  CheckCircle2,
  PlayCircle,
  Pause,
  XCircle,
  Award,
  Zap,
  Filter,
  Download
} from 'lucide-react';

interface TaskStatisticsProps {
  className?: string;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  achieved: boolean;
  progress: number;
}

export default function TaskStatistics({ className }: TaskStatisticsProps) {
  const stats = useTaskStats();
  const [selectedTimeRange, setSelectedTimeRange] = useState<'week' | 'month' | 'year'>('week');
  const [selectedView, setSelectedView] = useState<'overview' | 'details' | 'achievements'>('overview');

  // 状态图标映射
  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-600" />;
      case 'in-progress':
        return <PlayCircle className="w-4 h-4 text-blue-600" />;
      case 'pending':
        return <Pause className="w-4 h-4 text-yellow-600" />;
      case 'cancelled':
        return <XCircle className="w-4 h-4 text-red-600" />;
      default:
        return <AlertCircle className="w-4 h-4 text-gray-600" />;
    }
  };

  // 简单的饼图组件
  const SimplePieChart = ({ data, size = 200 }: { data: Array<{ name: string; value: number; color: string }>; size?: number }) => {
    const total = data.reduce((sum, item) => sum + item.value, 0);
    let currentAngle = 0;

    return (
      <div className="flex flex-col items-center space-y-4">
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="transform -rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={size / 2 - 10}
              fill="none"
              stroke="#f3f4f6"
              strokeWidth="20"
            />
            {data.map((item, index) => {
              const percentage = (item.value / total) * 100;
              const strokeDasharray = `${percentage * 2.51} 251.2`; // 2π * 40 ≈ 251.2
              const strokeDashoffset = -currentAngle * 2.51;
              currentAngle += percentage;

              return (
                <circle
                  key={index}
                  cx={size / 2}
                  cy={size / 2}
                  r={size / 2 - 10}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="20"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">{total}</div>
              <div className="text-sm text-gray-500">总任务</div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {data.map((item, index) => (
            <div key={index} className="flex items-center space-x-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-sm text-gray-600">
                {item.name} ({item.value})
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // 简单的柱状图组件
  const SimpleBarChart = ({ data }: { data: Array<{ date: string; completed: number; created: number }> }) => {
    const maxValue = Math.max(...data.map(d => Math.max(d.completed, d.created)));
    
    return (
      <div className="space-y-4">
        <div className="flex justify-center space-x-8">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded-full" />
            <span className="text-sm text-gray-600">已完成</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full" />
            <span className="text-sm text-gray-600">新创建</span>
          </div>
        </div>
        <div className="flex items-end justify-between space-x-2 h-40">
          {data.map((item, index) => (
            <div key={index} className="flex-1 flex flex-col items-center space-y-1">
              <div className="flex-1 flex items-end space-x-1">
                <div
                  className="w-4 bg-green-500 rounded-t"
                  style={{ height: `${(item.completed / maxValue) * 100}%` }}
                  title={`已完成: ${item.completed}`}
                />
                <div
                  className="w-4 bg-blue-500 rounded-t"
                  style={{ height: `${(item.created / maxValue) * 100}%` }}
                  title={`新创建: ${item.created}`}
                />
              </div>
              <div className="text-xs text-gray-500 text-center">
                {new Date(item.date).toLocaleDateString('zh-CN', { 
                  month: 'numeric', 
                  day: 'numeric' 
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // 成就进度条
  const AchievementProgress = ({ achievement }: { achievement: Achievement }) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-2xl">{achievement.icon}</span>
          <div>
            <h4 className="font-medium text-gray-900">{achievement.title}</h4>
            <p className="text-sm text-gray-600">{achievement.description}</p>
          </div>
        </div>
        <Badge variant={achievement.achieved ? "default" : "secondary"}>
          {achievement.achieved ? '已获得' : `${Math.round(achievement.progress)}%`}
        </Badge>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${
            achievement.achieved ? 'bg-green-500' : 'bg-blue-500'
          }`}
          style={{ width: `${Math.min(100, achievement.progress)}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 页面标题和操作 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">任务统计</h1>
          <p className="text-gray-600">查看您的任务完成情况和工作效率分析</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" size="sm">
            <Filter className="w-4 h-4 mr-1" />
            筛选
          </Button>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-1" />
            导出
          </Button>
        </div>
      </div>

      {/* 核心指标卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">总任务数</p>
                <p className="text-2xl font-bold">{stats.totalTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">完成率</p>
                <p className="text-2xl font-bold">{Math.round(stats.completionRate)}%</p>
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
                <p className="text-sm text-gray-600">逾期任务</p>
                <p className="text-2xl font-bold text-red-600">{stats.overdueTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Zap className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">生产力得分</p>
                <p className="text-2xl font-bold">{stats.productivityScore}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 主要内容标签页 */}
      <Tabs value={selectedView} onValueChange={(value) => setSelectedView(value as 'overview' | 'details' | 'achievements')}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="details">详细分析</TabsTrigger>
          <TabsTrigger value="achievements">成就</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 任务状态分布 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <PieChart className="w-5 h-5" />
                  <span>任务状态分布</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SimplePieChart data={stats.statusDistribution} />
              </CardContent>
            </Card>

            {/* 优先级分布 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5" />
                  <span>优先级分布</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SimplePieChart data={stats.priorityDistribution} />
              </CardContent>
            </Card>
          </div>

          {/* 完成趋势 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5" />
                <span>最近7天任务趋势</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SimpleBarChart data={stats.weeklyCompletionTrend} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="details" className="space-y-6">
          {/* 详细统计表格 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>任务状态详情</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <StatusIcon status="completed" />
                      <span>已完成任务</span>
                    </div>
                    <span className="font-semibold">{stats.completedTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <StatusIcon status="in-progress" />
                      <span>进行中任务</span>
                    </div>
                    <span className="font-semibold">{stats.inProgressTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <StatusIcon status="pending" />
                      <span>待办任务</span>
                    </div>
                    <span className="font-semibold">{stats.pendingTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <StatusIcon status="cancelled" />
                      <span>已取消任务</span>
                    </div>
                    <span className="font-semibold">{stats.cancelledTasks}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>时间分析</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span>今日任务</span>
                    </div>
                    <span className="font-semibold">{stats.todayTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Calendar className="w-4 h-4 text-green-600" />
                      <span>本周任务</span>
                    </div>
                    <span className="font-semibold">{stats.weekTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Calendar className="w-4 h-4 text-purple-600" />
                      <span>本月任务</span>
                    </div>
                    <span className="font-semibold">{stats.monthTasks}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Clock className="w-4 h-4 text-yellow-600" />
                      <span>平均完成时间</span>
                    </div>
                    <span className="font-semibold">
                      {stats.avgCompletionTime > 0 ? `${Math.round(stats.avgCompletionTime)}天` : '暂无数据'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="achievements" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Trophy className="w-5 h-5" />
                <span>成就系统</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6">
                {stats.achievements.map((achievement) => (
                  <AchievementProgress
                    key={achievement.id}
                    achievement={achievement}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}