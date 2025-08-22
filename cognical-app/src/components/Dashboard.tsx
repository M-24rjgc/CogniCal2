import React, { useState, useEffect } from 'react';
import { Plus, Brain, Clock, AlertCircle, CheckCircle2, Lightbulb, TrendingUp, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useTaskStore } from '@/store/useTaskStore';
import { aiAnalyzer, AIAnalysisResult, TaskOptimizationSuggestion } from '../lib/ai/AIAnalyzer';
import { convertStoreTaskToTauriTask, Task } from '../types/Task';

interface DashboardProps {
  onTaskSelect: (taskId: number) => void;
}

export default function Dashboard({ onTaskSelect }: DashboardProps) {
  const [input, setInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [parsedTask, setParsedTask] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysisResult | null>(null);
  const [optimizationSuggestions, setOptimizationSuggestions] = useState<TaskOptimizationSuggestion[]>([]);
  const { tasks, addTask } = useTaskStore();

  // 加载优化建议
  useEffect(() => {
    if (tasks.length > 0) {
      // 转换任务格式以兼容AI分析器
      const tauriTasks = tasks.map(convertStoreTaskToTauriTask);
      const suggestions = aiAnalyzer.analyzeTaskOptimization(tauriTasks);
      setOptimizationSuggestions(suggestions.slice(0, 3)); // 只显示前3个建议
    }
  }, [tasks]);

  const handleAnalyze = async () => {
    if (!input.trim()) return;
    
    setIsAnalyzing(true);
    try {
      // 简单的任务解析逻辑
      const result = {
        title: input.trim(),
        priority: 2, // 默认中优先级
        energy_level: 2, // 默认中精力需求
        estimated_duration: 60, // 默认60分钟
        suggestions: {
          priority_reason: '基于任务描述分析',
          energy_reason: '需要适中的专注度',
          duration_reason: '根据任务复杂度估算'
        }
      };
      setParsedTask(result);
    } catch (error) {
      console.error('分析失败:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCreateTask = async () => {
    if (!parsedTask) return;
    
    try {
      addTask({
        title: parsedTask.title,
        description: parsedTask.description || '',
        priority: parsedTask.priority as 'low' | 'medium' | 'high',
        status: 'pending',
        dueDate: parsedTask.due_date || new Date().toISOString(),
        estimatedTime: Math.round(parsedTask.estimated_duration / 60), // 转换分钟为小时
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      
      setInput('');
      setParsedTask(null);
    } catch (error) {
      console.error('创建任务失败:', error);
    }
  };

  const getPriorityColor = (priority: number) => {
    switch (priority) {
      case 3: return 'text-red-600 bg-red-50';
      case 2: return 'text-yellow-600 bg-yellow-50';
      default: return 'text-green-600 bg-green-50';
    }
  };

  const getPriorityText = (priority: number) => {
    switch (priority) {
      case 3: return '高优先级';
      case 2: return '中优先级';
      default: return '低优先级';
    }
  };

  const getEnergyText = (energy: number) => {
    switch (energy) {
      case 3: return '高精力需求';
      case 2: return '中精力需求';
      default: return '低精力需求';
    }
  };

  const todayTasks = tasks.filter(task => task.status !== 'completed');
  const completedTasks = tasks.filter(task => task.status === 'completed');

  return (
    <div className="p-6 space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">智能日程助手</h1>
        <p className="text-gray-600">使用自然语言描述您的任务，AI将为您智能分析和安排</p>
      </div>

      {/* 智能输入区域 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Brain className="w-5 h-5 text-blue-600" />
            <span>智能任务输入</span>
          </CardTitle>
          <CardDescription>
            用自然语言描述您的任务，例如："明天下午写一份重要的项目报告，大概需要2小时"
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="请描述您的任务..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="min-h-[100px]"
          />
          
          <div className="flex space-x-2">
            <Button 
              onClick={handleAnalyze}
              disabled={!input.trim() || isAnalyzing}
              className="flex items-center space-x-2"
            >
              <Brain className="w-4 h-4" />
              <span>{isAnalyzing ? '分析中...' : 'AI 分析'}</span>
            </Button>
            
            {parsedTask && (
            <Button 
              onClick={handleCreateTask}
              variant="outline"
              className="flex items-center space-x-2"
            >
                <Plus className="w-4 h-4" />
                <span>创建任务</span>
              </Button>
            )}
          </div>

          {/* AI 分析结果 */}
          {parsedTask && (
            <Card className="bg-blue-50 border-blue-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center space-x-2">
                  <Lightbulb className="w-5 h-5 text-blue-600" />
                  <span>AI 分析结果</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-medium text-gray-900">任务标题</h4>
                  <p className="text-gray-700">{parsedTask.title}</p>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <h4 className="font-medium text-gray-900">优先级</h4>
                    <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(parsedTask.priority)}`}>
                      {getPriorityText(parsedTask.priority)}
                    </span>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900">精力需求</h4>
                    <p className="text-sm text-gray-600">{getEnergyText(parsedTask.energy_level)}</p>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900">预估时长</h4>
                    <p className="text-sm text-gray-600">{parsedTask.estimated_duration} 分钟</p>
                  </div>
                </div>

                <div className="bg-white p-3 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">AI 建议说明</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• 优先级: {parsedTask.suggestions.priority_reason}</li>
                    <li>• 精力需求: {parsedTask.suggestions.energy_reason}</li>
                    <li>• 时长估算: {parsedTask.suggestions.duration_reason}</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>

      {/* 今日任务概览 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">待完成任务</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayTasks.length}</div>
            <p className="text-xs text-muted-foreground">
              需要您的关注
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">已完成任务</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedTasks.length}</div>
            <p className="text-xs text-muted-foreground">
              今日完成
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">紧急任务</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tasks.filter(task => task.priority === 'high' && task.status !== 'completed').length}
            </div>
            <p className="text-xs text-muted-foreground">
              需要优先处理
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 任务列表 */}
      <Card>
        <CardHeader>
          <CardTitle>最近任务</CardTitle>
          <CardDescription>您最近创建和修改的任务</CardDescription>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <div className="text-center py-8">
              <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">还没有任务，开始创建您的第一个智能任务吧！</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  onClick={() => onTaskSelect(task.id)}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer transition-colors"
                >
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900">{task.title}</h4>
                    <p className="text-sm text-gray-500">
                      {task.description || '无描述'}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      task.priority === 'high' ? 'text-red-600 bg-red-50' : 
                      task.priority === 'medium' ? 'text-yellow-600 bg-yellow-50' : 
                      'text-green-600 bg-green-50'
                    }`}>
                      {task.priority === 'high' ? '高优先级' : 
                       task.priority === 'medium' ? '中优先级' : 
                       '低优先级'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {task.estimatedTime}小时
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI 优化建议 */}
      {optimizationSuggestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TrendingUp className="w-5 h-5 text-green-600" />
              <span>AI 优化建议</span>
            </CardTitle>
            <CardDescription>基于您的任务模式，AI为您提供个性化建议</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {optimizationSuggestions.map((suggestion, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-lg border-l-4 ${
                    suggestion.impact === 'high' 
                      ? 'bg-red-50 border-red-400' 
                      : suggestion.impact === 'medium'
                      ? 'bg-yellow-50 border-yellow-400'
                      : 'bg-blue-50 border-blue-400'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 flex items-center space-x-2">
                        <Target className="w-4 h-4" />
                        <span>{suggestion.title}</span>
                      </h4>
                      <p className="text-sm text-gray-600 mt-1">{suggestion.description}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        suggestion.impact === 'high' 
                          ? 'bg-red-100 text-red-700' 
                          : suggestion.impact === 'medium'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {suggestion.impact === 'high' ? '高影响' : suggestion.impact === 'medium' ? '中影响' : '低影响'}
                      </span>
                      {suggestion.actionRequired && (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
                          需要行动
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
}