import React, { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { 
  BarChart3, 
  PieChart, 
  TrendingUp, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  Calendar,
  Target,
  Activity,
  RefreshCw
} from 'lucide-react';
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types/Task';

export default function Analytics() {
  const { tasks, fetchTasks } = useTaskStore();
  const [timeRange, setTimeRange] = useState('week');
  const [chartType, setChartType] = useState('bar');
  const [isLoading, setIsLoading] = useState(false);

  // 初始加载数据
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        await fetchTasks();
      } catch (error) {
        console.error('加载任务数据失败:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadData();
  }, [fetchTasks]);

  // 刷新数据
  const refreshData = async () => {
    setIsLoading(true);
    try {
      await fetchTasks();
    } catch (error) {
      console.error('刷新数据失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // 计算统计数据
  const stats = useMemo(() => {
    const now = new Date();
    const startDate = new Date();
    
    switch (timeRange) {
      case 'week':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
    }

    const filteredTasks = tasks.filter(task => 
      new Date(task.createdAt) >= startDate
    );

    // 基础统计
    const totalTasks = filteredTasks.length;
    const completedTasks = filteredTasks.filter(t => t.status === 'completed').length;
    const pendingTasks = filteredTasks.filter(t => t.status === 'pending').length;
    const inProgressTasks = filteredTasks.filter(t => t.status === 'in-progress').length;
    const overdueTasks = filteredTasks.filter(t => {
      if (!t.dueDate) return false;
      return new Date(t.dueDate) < now && t.status !== 'completed';
    }).length;

    // 优先级分布
    const highPriority = filteredTasks.filter((t: Task) => t.priority === 'high').length;
    const mediumPriority = filteredTasks.filter((t: Task) => t.priority === 'medium').length;
    const lowPriority = filteredTasks.filter((t: Task) => t.priority === 'low').length;

    // 时间统计
    const totalEstimatedTime = filteredTasks.reduce((sum: number, task: Task) => sum + (task.estimatedTime || 0), 0);
    const completedTime = filteredTasks
      .filter((t: Task) => t.status === 'completed')
      .reduce((sum: number, task: Task) => sum + (task.actualTime || task.estimatedTime || 0), 0);

    // 完成率
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks * 100) : 0;

    // 每日任务创建趋势
    const dailyStats: { [key: string]: { created: number, completed: number } } = {};
    
    // 初始化最近7天的数据
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      dailyStats[dateStr] = { created: 0, completed: 0 };
    }
    
    // 填充创建数据
    filteredTasks.forEach((task: Task) => {
      const dateStr = task.createdAt.split('T')[0];
      if (dailyStats[dateStr]) {
        dailyStats[dateStr].created += 1;
      }
    });
    
    // 填充完成数据
    filteredTasks
      .filter((task: Task) => task.status === 'completed' && task.completedAt)
      .forEach((task: Task) => {
        const dateStr = task.completedAt!.split('T')[0];
        if (dailyStats[dateStr]) {
          dailyStats[dateStr].completed += 1;
        }
      });

    // 标签统计
    const tagStats: { [key: string]: number } = {};
    filteredTasks.forEach(task => {
      if (task.tags && task.tags.length > 0) {
        task.tags.forEach(tag => {
          tagStats[tag] = (tagStats[tag] || 0) + 1;
        });
      }
    });
    
    // 获取前5个最常用的标签
    const topTags = Object.entries(tagStats)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag, count]) => ({ tag, count }));

    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks,
      highPriority,
      mediumPriority,
      lowPriority,
      totalEstimatedTime,
      completedTime,
      completionRate,
      dailyStats,
      topTags
    };
  }, [tasks, timeRange]);

  // 生成图表数据
  const chartData = useMemo(() => {
    return Object.entries(stats.dailyStats).map(([date, data]) => ({
      date: new Date(date).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
      created: data.created,
      completed: data.completed
    }));
  }, [stats.dailyStats]);

  const priorityData = [
    { name: '高优先级', value: stats.highPriority, color: '#ef4444' },
    { name: '中优先级', value: stats.mediumPriority, color: '#f59e0b' },
    { name: '低优先级', value: stats.lowPriority, color: '#10b981' }
  ];

  const statusData = [
    { name: '已完成', value: stats.completedTasks, color: '#10b981' },
    { name: '进行中', value: stats.inProgressTasks, color: '#3b82f6' },
    { name: '待办', value: stats.pendingTasks, color: '#6b7280' },
    { name: '逾期', value: stats.overdueTasks, color: '#ef4444' }
  ];

  return (
    <div className="p-6 space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">统计分析</h1>
          <p className="text-gray-600">查看您的时间使用情况和效率分析</p>
        </div>
        
        <div className="flex items-center space-x-4">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">最近一周</SelectItem>
              <SelectItem value="month">最近一月</SelectItem>
              <SelectItem value="quarter">最近三月</SelectItem>
              <SelectItem value="year">最近一年</SelectItem>
            </SelectContent>
          </Select>
          
          <Button 
            variant="outline" 
            size="icon" 
            onClick={refreshData}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">总任务数</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalTasks}</p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <CheckCircle className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">完成率</p>
                <p className="text-2xl font-bold text-green-600">{stats.completionRate.toFixed(1)}%</p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <Target className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">总工时</p>
                <p className="text-2xl font-bold text-purple-600">{stats.totalEstimatedTime}h</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-full">
                <Clock className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">逾期任务</p>
                <p className="text-2xl font-bold text-red-600">{stats.overdueTasks}</p>
              </div>
              <div className="p-3 bg-red-100 rounded-full">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 任务创建趋势 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="w-5 h-5" />
              <span>任务创建与完成趋势</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {chartData.map((item, index) => (
                <div key={index} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{item.date}</span>
                    <span className="text-xs text-gray-500">创建: {item.created} | 完成: {item.completed}</span>
                  </div>
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(item.created * 10, 5)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-green-500"></div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-green-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(item.completed * 10, 5)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex justify-center space-x-6 pt-2">
                <div className="flex items-center space-x-1">
                  <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                  <span className="text-xs text-gray-600">创建任务</span>
                </div>
                <div className="flex items-center space-x-1">
                  <div className="w-3 h-3 rounded-full bg-green-500"></div>
                  <span className="text-xs text-gray-600">完成任务</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 任务状态分布 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <PieChart className="w-5 h-5" />
              <span>任务状态分布</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {statusData.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-gray-600">{item.name}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div 
                        className="h-2 rounded-full transition-all duration-300"
                        style={{ 
                          backgroundColor: item.color,
                          width: `${stats.totalTasks > 0 ? (item.value / stats.totalTasks * 100) : 0}%`
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8">{item.value}</span>
                  </div>
                </div>
              ))}
            </div>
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
            <div className="space-y-4">
              {priorityData.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm text-gray-600">{item.name}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div 
                        className="h-2 rounded-full transition-all duration-300"
                        style={{ 
                          backgroundColor: item.color,
                          width: `${stats.totalTasks > 0 ? (item.value / stats.totalTasks * 100) : 0}%`
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8">{item.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 效率分析 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Activity className="w-5 h-5" />
              <span>效率分析</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">平均完成时间</span>
                <span className="text-sm font-medium">
                  {stats.completedTasks > 0 ? (stats.completedTime / stats.completedTasks).toFixed(1) : 0}h
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">已完成工时</span>
                <span className="text-sm font-medium">{stats.completedTime}h</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">剩余工时</span>
                <span className="text-sm font-medium">
                  {(stats.totalEstimatedTime - stats.completedTime).toFixed(1)}h
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">工时完成率</span>
                <span className="text-sm font-medium">
                  {stats.totalEstimatedTime > 0 ? 
                    (stats.completedTime / stats.totalEstimatedTime * 100).toFixed(1) : 0}%
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 标签统计 */}
      {stats.topTags.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>热门标签</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {stats.topTags.map((tagData, index) => (
                <div 
                  key={index} 
                  className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center"
                >
                  <span>{tagData.tag}</span>
                  <span className="ml-2 bg-blue-200 text-blue-800 rounded-full px-2 text-xs">
                    {tagData.count}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 建议和洞察 */}
      <Card>
        <CardHeader>
          <CardTitle>智能洞察</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {stats.overdueTasks > 0 && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  <span className="font-medium text-red-800">注意逾期任务</span>
                </div>
                <p className="text-sm text-red-700">
                  您有 {stats.overdueTasks} 个任务已逾期，建议优先处理这些任务。
                </p>
              </div>
            )}
            
            {stats.completionRate > 80 && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-green-800">效率很高</span>
                </div>
                <p className="text-sm text-green-700">
                  您的任务完成率达到 {stats.completionRate.toFixed(1)}%，保持这个节奏！
                </p>
              </div>
            )}
            
            {stats.highPriority > stats.totalTasks * 0.5 && stats.totalTasks > 0 && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  <span className="font-medium text-yellow-800">高优先级任务较多</span>
                </div>
                <p className="text-sm text-yellow-700">
                  超过一半的任务都是高优先级，建议合理分配任务优先级。
                </p>
              </div>
            )}
            
            {stats.totalTasks === 0 && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <Calendar className="h-5 w-5 text-blue-600" />
                  <span className="font-medium text-blue-800">开始添加任务</span>
                </div>
                <p className="text-sm text-blue-700">
                  还没有任务数据，开始添加一些任务来查看统计分析吧！
                </p>
              </div>
            )}
            
            {stats.completionRate < 30 && stats.totalTasks > 5 && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                  <span className="font-medium text-orange-800">完成率较低</span>
                </div>
                <p className="text-sm text-orange-700">
                  您的任务完成率仅为 {stats.completionRate.toFixed(1)}%，建议将任务拆分为更小的步骤，提高完成率。
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}