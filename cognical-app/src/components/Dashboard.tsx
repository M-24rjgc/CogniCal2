import React, { useState, useEffect } from 'react';
import { Plus, Brain, Clock, AlertCircle, CheckCircle2, Lightbulb, TrendingUp, Target, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useTaskStore } from '@/store/useTaskStore';
import { 
  AISettings as AISettingsType, 
  isAIConfigured, 
  loadAISettings,
  getGlobalAIClient 
} from '../lib/ai/AIClient';

interface DashboardProps {
  onTaskSelect: (taskId: number) => void;
}

export default function Dashboard({ onTaskSelect }: DashboardProps) {
  const [input, setInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [aiSettings, setAiSettings] = useState<AISettingsType | null>(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  
  const { tasks, addTask } = useTaskStore();

  // 检查AI配置状态
  useEffect(() => {
    const settings = loadAISettings();
    setAiSettings(settings);
    setAiConfigured(isAIConfigured(settings));
  }, []);

  // 真正的AI分析功能
  const handleAnalyze = async () => {
    if (!aiConfigured || !input.trim()) {
      return;
    }

    setIsAnalyzing(true);
    setAiAnalysis(null);

    try {
      const aiClient = getGlobalAIClient();
      if (!aiClient) {
        throw new Error('AI客户端未配置');
      }

      // 使用真正的AI解析自然语言输入
      const parsedData = await aiClient.parseNaturalLanguage(input);
      
      // 生成AI分析结果
      const analysisPrompt = `分析任务："${input}"，提供以下信息：
      1. 任务标题
      2. 优先级（高/中/低）
      3. 精力需求（高/中/低）
      4. 预估时长（分钟）
      5. 建议说明
      
      请以JSON格式返回：
      {
        "title": "任务标题",
        "priority": "中",
        "energy": "中",
        "duration": 60,
        "suggestions": ["建议1", "建议2", "建议3"]
      }`;

      const analysisResult = await aiClient.generateResponse(analysisPrompt);
      
      // 验证响应是否为有效的JSON
      if (!analysisResult || analysisResult.trim() === '' || analysisResult.trim().toLowerCase() === 'none' || analysisResult.trim().toLowerCase() === 'null') {
        throw new Error('AI返回了无效响应');
      }
      
      // 处理可能的markdown格式响应
      let cleanResponse = analysisResult.trim();
      if (cleanResponse.startsWith('```json')) {
        cleanResponse = cleanResponse.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanResponse.startsWith('```')) {
        cleanResponse = cleanResponse.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      let analysis;
      try {
        analysis = JSON.parse(cleanResponse);
      } catch (parseError) {
        console.error('AI响应JSON解析失败:', parseError, '原始响应:', analysisResult);
        throw new Error(`JSON解析失败: ${(parseError as Error).message || String(parseError)}`);
      }
      
      // 验证analysis结构
      if (!analysis || typeof analysis !== 'object') {
        throw new Error('AI返回的结果格式不正确');
      }
      
      setAiAnalysis(analysis);
    } catch (error: any) {
      console.error('AI分析失败:', error);
      setAiAnalysis({
        error: true,
        message: error.message || 'AI分析失败，请检查配置'
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 创建任务
  const handleCreateTask = () => {
    if (!input.trim()) return;

    const newTask = {
      title: aiAnalysis?.title || input,
      description: input,
      priority: (aiAnalysis?.priority === '高' ? 'high' : aiAnalysis?.priority === '低' ? 'low' : 'medium') as 'low' | 'medium' | 'high',
      status: 'pending' as const,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      estimatedTime: aiAnalysis?.duration || 60,
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    addTask(newTask);
    setInput('');
    setAiAnalysis(null);
  };

  // 获取任务统计
  const pendingTasks = tasks.filter(task => task.status === 'pending').length;
  const completedTasks = tasks.filter(task => task.status === 'completed').length;
  const urgentTasks = tasks.filter(task => task.priority === 'high' && task.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* 标题 */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">智能日程助手</h1>
        <p className="text-gray-600">使用自然语言描述您的任务，AI将为您智能分析和安排</p>
      </div>

      {/* 智能任务输入 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            智能任务输入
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
          
          <div className="flex gap-2">
            <Button 
              onClick={handleAnalyze}
              disabled={!input.trim() || isAnalyzing || !aiConfigured}
              className="flex items-center gap-2"
            >
              <Brain className="w-4 h-4" />
              {isAnalyzing ? 'AI 分析中...' : 'AI 分析'}
            </Button>
            
            <Button 
              variant="outline"
              onClick={handleCreateTask}
              disabled={!input.trim()}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              创建任务
            </Button>
          </div>

          {/* AI未配置提示 */}
          {!aiConfigured && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-yellow-800">AI功能未配置</h4>
                  <p className="text-sm text-yellow-700 mt-1">
                    请在设置中配置AI服务以使用智能分析功能。
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-2"
                    onClick={() => {
                      // 这里应该导航到设置页面
                      const settingsButton = document.querySelector('[data-page="settings"]') as HTMLElement;
                      settingsButton?.click();
                    }}
                  >
                    <Settings className="w-4 h-4 mr-1" />
                    前往设置
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* AI分析结果 */}
          {aiAnalysis && !aiAnalysis.error && (
            <Card className="bg-blue-50 border-blue-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-800">
                  <Brain className="w-5 h-5" />
                  AI 分析结果
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold">任务标题</h4>
                  <p>{aiAnalysis.title}</p>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <h4 className="font-semibold">优先级</h4>
                    <span className={`inline-block px-2 py-1 rounded text-sm ${
                      aiAnalysis.priority === '高' ? 'bg-red-100 text-red-800' :
                      aiAnalysis.priority === '中' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {aiAnalysis.priority}优先级
                    </span>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold">精力需求</h4>
                    <p>{aiAnalysis.energy}精力需求</p>
                  </div>
                  
                  <div>
                    <h4 className="font-semibold">预估时长</h4>
                    <p>{aiAnalysis.duration} 分钟</p>
                  </div>
                </div>
                
                {aiAnalysis.suggestions && aiAnalysis.suggestions.length > 0 && (
                  <div>
                    <h4 className="font-semibold">AI 建议说明</h4>
                    <ul className="list-disc list-inside space-y-1">
                      {aiAnalysis.suggestions.map((suggestion: string, index: number) => (
                        <li key={index} className="text-sm">• {suggestion}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* AI分析错误 */}
          {aiAnalysis?.error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-red-800">AI分析失败</h4>
                  <p className="text-sm text-red-700 mt-1">{aiAnalysis.message}</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 任务统计 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">待完成任务</p>
                <p className="text-2xl font-bold">{pendingTasks}</p>
                <p className="text-xs text-gray-500">需要您的关注</p>
              </div>
              <Clock className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">已完成任务</p>
                <p className="text-2xl font-bold">{completedTasks}</p>
                <p className="text-xs text-gray-500">今日完成</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">紧急任务</p>
                <p className="text-2xl font-bold">{urgentTasks}</p>
                <p className="text-xs text-gray-500">需要优先处理</p>
              </div>
              <AlertCircle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 最近任务 */}
      <Card>
        <CardHeader>
          <CardTitle>最近任务</CardTitle>
          <CardDescription>您最近创建和修改的任务</CardDescription>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <div className="text-center py-8">
              <Target className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">还没有任务，开始创建您的第一个智能任务吧！</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.slice(0, 5).map((task) => (
                <div 
                  key={task.id} 
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
                  onClick={() => onTaskSelect(task.id!)}
                >
                  <div>
                    <h4 className="font-medium">{task.title}</h4>
                    <p className="text-sm text-gray-500">{task.description}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs ${
                    task.status === 'completed' ? 'bg-green-100 text-green-800' :
                    task.status === 'in-progress' ? 'bg-blue-100 text-blue-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {task.status === 'completed' ? '已完成' :
                     task.status === 'in-progress' ? '进行中' : '待处理'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI优化建议 */}
      {aiConfigured && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5" />
              AI 优化建议
            </CardTitle>
            <CardDescription>基于您的任务模式，AI为您提供个性化建议</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="p-4 border rounded-lg">
                <h4 className="font-medium flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  建议分解长任务
                </h4>
                <p className="text-sm text-gray-600 mt-1">
                  有 {tasks.filter(t => t.estimatedTime && t.estimatedTime > 240).length} 个任务预计超过4小时，建议分解为小任务
                </p>
                <span className="text-xs text-orange-600 bg-orange-100 px-2 py-1 rounded mt-2 inline-block">
                  中影响
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}