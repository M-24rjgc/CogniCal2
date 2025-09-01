/**
 * 工作效率分析组件
 * 提供深度的工作效率数据分析和洞察
 */

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Task } from '../../types/Task';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
  Target,
  Zap,
  Calendar,
  BarChart3
} from 'lucide-react';

interface ProductivityAnalysisProps {
  tasks: Task[];
}

interface ProductivityMetrics {
  dailyAverage: number;
  weeklyAverage: number;
  completionVelocity: number;
  taskBurden: number;
  focusScore: number;
  consistencyScore: number;
  efficiencyTrend: 'up' | 'down' | 'stable';
  bestPerformanceDay: string;
  peakHour: number;
  averageTaskDuration: number;
}

interface TimeAnalysis {
  morningTasks: number;
  afternoonTasks: number;
  eveningTasks: number;
  weekdayTasks: number;
  weekendTasks: number;
}

export default function ProductivityAnalysis({ tasks }: ProductivityAnalysisProps) {
  const metrics = useMemo((): ProductivityMetrics => {
    const now = new Date();
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const recentTasks = tasks.filter((t: Task) => new Date(t.createdAt) >= last30Days);
    const recentCompletedTasks = recentTasks.filter((t: Task) => t.status === 'completed');

    // 每日平均完成任务数
    const dailyAverage = recentCompletedTasks.length / 30;

    // 每周平均完成任务数
    const weeklyAverage = recentCompletedTasks.length / 4;

    // 完成速度（任务/天）
    const completionVelocity = recentCompletedTasks.filter((t: Task) => 
      new Date(t.completedAt || t.createdAt) >= last7Days
    ).length / 7;

    // 任务负担（进行中 + 待处理）/总任务
    const activeTasks = tasks.filter((t: Task) => t.status === 'in-progress' || t.status === 'pending').length;
    const taskBurden = tasks.length > 0 ? (activeTasks / tasks.length) * 100 : 0;

    // 专注度得分（基于单日最高完成任务数）
    const dailyCompletions = new Map<string, number>();
    recentCompletedTasks.forEach((task: Task) => {
      const date = task.completedAt?.split('T')[0] || task.createdAt.split('T')[0];
      dailyCompletions.set(date, (dailyCompletions.get(date) || 0) + 1);
    });
    const maxDailyCompletions = Math.max(...Array.from(dailyCompletions.values()), 0);
    const focusScore = Math.min(maxDailyCompletions * 20, 100);

    // 一致性得分（完成任务的天数/总天数）
    const activeDays = dailyCompletions.size;
    const consistencyScore = (activeDays / 30) * 100;

    // 效率趋势
    const firstHalfTasks = recentCompletedTasks.filter(t => {
      const date = new Date(t.completedAt || t.createdAt);
      return date >= last30Days && date < new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
    }).length;
    const secondHalfTasks = recentCompletedTasks.filter(t => {
      const date = new Date(t.completedAt || t.createdAt);
      return date >= new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
    }).length;

    let efficiencyTrend: 'up' | 'down' | 'stable' = 'stable';
    if (secondHalfTasks > firstHalfTasks * 1.1) efficiencyTrend = 'up';
    else if (secondHalfTasks < firstHalfTasks * 0.9) efficiencyTrend = 'down';

    // 最佳表现日
    const bestDay = Array.from(dailyCompletions.entries())
      .sort((a, b) => b[1] - a[1])[0];
    const bestPerformanceDay = bestDay ? new Date(bestDay[0]).toLocaleDateString() : '暂无数据';

    // 高峰时段（模拟数据，实际需要任务创建时间分析）
    const peakHour = 14; // 假设下午2点是高峰

    // 平均任务持续时间
    const completedWithDuration = recentCompletedTasks.filter(t => 
      t.completedAt && t.createdAt
    );
    const averageTaskDuration = completedWithDuration.length > 0
      ? completedWithDuration.reduce((acc, task) => {
          const duration = new Date(task.completedAt!).getTime() - new Date(task.createdAt).getTime();
          return acc + duration;
        }, 0) / completedWithDuration.length / (1000 * 60 * 60 * 24) // 转换为天
      : 0;

    return {
      dailyAverage,
      weeklyAverage,
      completionVelocity,
      taskBurden,
      focusScore,
      consistencyScore,
      efficiencyTrend,
      bestPerformanceDay,
      peakHour,
      averageTaskDuration
    };
  }, [tasks]);

  const timeAnalysis = useMemo((): TimeAnalysis => {
    const completedTasks = tasks.filter(t => t.status === 'completed' && t.completedAt);
    
    let morningTasks = 0, afternoonTasks = 0, eveningTasks = 0;
    let weekdayTasks = 0, weekendTasks = 0;

    completedTasks.forEach(task => {
      const date = new Date(task.completedAt!);
      const hour = date.getHours();
      const dayOfWeek = date.getDay();

      // 时段分析
      if (hour >= 6 && hour < 12) morningTasks++;
      else if (hour >= 12 && hour < 18) afternoonTasks++;
      else eveningTasks++;

      // 工作日vs周末
      if (dayOfWeek >= 1 && dayOfWeek <= 5) weekdayTasks++;
      else weekendTasks++;
    });

    return {
      morningTasks,
      afternoonTasks,
      eveningTasks,
      weekdayTasks,
      weekendTasks
    };
  }, [tasks]);

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'down': return <TrendingDown className="w-4 h-4 text-red-600" />;
      default: return <Minus className="w-4 h-4 text-gray-600" />;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'up': return 'text-green-600';
      case 'down': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBadgeVariant = (score: number) => {
    if (score >= 80) return 'default';
    if (score >= 60) return 'secondary';
    return 'destructive';
  };

  return (
    <div className="space-y-6">
      {/* 核心效率指标 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-blue-100 rounded-lg">
                <BarChart3 className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">日均完成</p>
                <div className="flex items-center space-x-2">
                  <p className="text-2xl font-bold">{metrics.dailyAverage.toFixed(1)}</p>
                  <span className="text-sm text-gray-500">个/天</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-green-100 rounded-lg">
                <Zap className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">完成速度</p>
                <div className="flex items-center space-x-2">
                  <p className="text-2xl font-bold">{metrics.completionVelocity.toFixed(1)}</p>
                  {getTrendIcon(metrics.efficiencyTrend)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Target className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">专注度</p>
                <div className="flex items-center space-x-2">
                  <p className={`text-2xl font-bold ${getScoreColor(metrics.focusScore)}`}>
                    {metrics.focusScore.toFixed(0)}
                  </p>
                  <Badge variant={getScoreBadgeVariant(metrics.focusScore)}>
                    {metrics.focusScore >= 80 ? '优秀' : metrics.focusScore >= 60 ? '良好' : '待提升'}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Clock className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">一致性</p>
                <div className="flex items-center space-x-2">
                  <p className={`text-2xl font-bold ${getScoreColor(metrics.consistencyScore)}`}>
                    {metrics.consistencyScore.toFixed(0)}%
                  </p>
                  <Badge variant={getScoreBadgeVariant(metrics.consistencyScore)}>
                    {metrics.consistencyScore >= 80 ? '稳定' : metrics.consistencyScore >= 60 ? '一般' : '不稳定'}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 详细分析 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 效率分析 */}
        <Card>
          <CardHeader>
            <CardTitle>效率分析</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">任务负担</span>
                <span className="text-sm font-medium">{metrics.taskBurden.toFixed(1)}%</span>
              </div>
              <Progress value={metrics.taskBurden} className="h-2" />
              <p className="text-xs text-gray-600">
                {metrics.taskBurden > 70 ? '任务负担较重，建议适当调整' : 
                 metrics.taskBurden > 40 ? '任务负担适中' : '任务负担较轻'}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm">完成效率</span>
                <div className="flex items-center space-x-1">
                  <span className="text-sm font-medium">{(100 - metrics.taskBurden).toFixed(1)}%</span>
                  {getTrendIcon(metrics.efficiencyTrend)}
                </div>
              </div>
              <Progress value={100 - metrics.taskBurden} className="h-2" />
            </div>

            <div className="pt-4 border-t space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>平均任务周期</span>
                <span className="font-medium">{metrics.averageTaskDuration.toFixed(1)} 天</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>最佳表现日</span>
                <span className="font-medium">{metrics.bestPerformanceDay}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 时间分布分析 */}
        <Card>
          <CardHeader>
            <CardTitle>时间分布分析</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 时段分布 */}
            <div>
              <h4 className="text-sm font-medium mb-3">完成时段分布</h4>
              <div className="space-y-2">
                {[
                  { label: '上午 (6:00-12:00)', value: timeAnalysis.morningTasks, color: 'bg-yellow-500' },
                  { label: '下午 (12:00-18:00)', value: timeAnalysis.afternoonTasks, color: 'bg-blue-500' },
                  { label: '晚上 (18:00-6:00)', value: timeAnalysis.eveningTasks, color: 'bg-purple-500' }
                ].map((period, index) => {
                  const total = timeAnalysis.morningTasks + timeAnalysis.afternoonTasks + timeAnalysis.eveningTasks;
                  const percentage = total > 0 ? (period.value / total) * 100 : 0;
                  
                  return (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 flex-1">
                        <div className={`w-3 h-3 rounded ${period.color}`} />
                        <span className="text-sm">{period.label}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium">{period.value}</span>
                        <span className="text-xs text-gray-500">({percentage.toFixed(1)}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 工作日vs周末 */}
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium mb-3">工作时间分布</h4>
              <div className="space-y-2">
                {[
                  { label: '工作日', value: timeAnalysis.weekdayTasks, color: 'bg-green-500' },
                  { label: '周末', value: timeAnalysis.weekendTasks, color: 'bg-orange-500' }
                ].map((type, index) => {
                  const total = timeAnalysis.weekdayTasks + timeAnalysis.weekendTasks;
                  const percentage = total > 0 ? (type.value / total) * 100 : 0;
                  
                  return (
                    <div key={index} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 flex-1">
                        <div className={`w-3 h-3 rounded ${type.color}`} />
                        <span className="text-sm">{type.label}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium">{type.value}</span>
                        <span className="text-xs text-gray-500">({percentage.toFixed(1)}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 建议 */}
            <div className="pt-4 border-t">
              <h4 className="text-sm font-medium mb-2">效率建议</h4>
              <div className="space-y-1 text-xs text-gray-600">
                {timeAnalysis.afternoonTasks > timeAnalysis.morningTasks && 
                  <p>• 您在下午的效率较高，可以安排重要任务在下午完成</p>
                }
                {timeAnalysis.weekendTasks > timeAnalysis.weekdayTasks * 0.3 && 
                  <p>• 建议在周末适当休息，保持工作生活平衡</p>
                }
                {metrics.consistencyScore < 60 && 
                  <p>• 建议建立每日任务完成的习惯，提高工作一致性</p>
                }
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 趋势总结 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="w-5 h-5" />
            <span>效率趋势总结</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className={`text-2xl font-bold ${getTrendColor(metrics.efficiencyTrend)}`}>
                {metrics.efficiencyTrend === 'up' ? '上升' : 
                 metrics.efficiencyTrend === 'down' ? '下降' : '稳定'}
              </div>
              <p className="text-sm text-gray-600 mt-1">总体趋势</p>
            </div>
            
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {metrics.weeklyAverage.toFixed(1)}
              </div>
              <p className="text-sm text-gray-600 mt-1">周均完成</p>
            </div>
            
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {((metrics.focusScore + metrics.consistencyScore) / 2).toFixed(0)}
              </div>
              <p className="text-sm text-gray-600 mt-1">综合得分</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}