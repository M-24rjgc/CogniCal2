import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Brain, TrendingUp, Clock, AlertTriangle, Lightbulb, Target } from 'lucide-react';
import { aiAnalyzer, AIAnalysisResult, TaskOptimizationSuggestion } from '../lib/ai/AIAnalyzer';
import { useTaskStore } from '../store/useTaskStore';
import { Task } from '../types/Task';

const AIAssistant: React.FC = () => {
  const { tasks } = useTaskStore();
  const [analysisResult, setAnalysisResult] = useState<AIAnalysisResult | null>(null);
  const [optimizationSuggestions, setOptimizationSuggestions] = useState<TaskOptimizationSuggestion[]>([]);
  const [dailySummary, setDailySummary] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [inputText, setInputText] = useState('');

  useEffect(() => {
    loadDailySummary();
    loadOptimizationSuggestions();
  }, [tasks]);

  const loadDailySummary = () => {
    const summary = aiAnalyzer.getDailySummary(tasks);
    setDailySummary(summary);
  };

  const loadOptimizationSuggestions = () => {
    const suggestions = aiAnalyzer.analyzeTaskOptimization(tasks);
    setOptimizationSuggestions(suggestions);
  };

  const handleAnalyzeInput = async () => {
    if (!inputText.trim()) return;
    
    setIsAnalyzing(true);
    try {
      const result = await aiAnalyzer.analyzeTaskInput(inputText, tasks);
      setAnalysisResult(result);
    } catch (error) {
      console.error('AI分析失败:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getPriorityColor = (priority: 'low' | 'medium' | 'high') => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getLoadColor = (load: string) => {
    switch (load) {
      case 'overloaded': return 'text-red-600';
      case 'heavy': return 'text-orange-600';
      case 'moderate': return 'text-blue-600';
      case 'light': return 'text-green-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <Brain className="h-6 w-6 text-blue-600" />
        <h2 className="text-2xl font-bold">AI智能助手</h2>
      </div>

      <Tabs defaultValue="analysis" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="analysis">智能分析</TabsTrigger>
          <TabsTrigger value="summary">每日总结</TabsTrigger>
          <TabsTrigger value="optimization">优化建议</TabsTrigger>
          <TabsTrigger value="workload">工作负载</TabsTrigger>
        </TabsList>

        <TabsContent value="analysis" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                智能任务分析
              </CardTitle>
              <CardDescription>
                输入任务描述，AI将为您提供智能分析和建议
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="例如：明天下午开会讨论项目进度"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyPress={(e) => e.key === 'Enter' && handleAnalyzeInput()}
                />
                <Button 
                  onClick={handleAnalyzeInput} 
                  disabled={isAnalyzing || !inputText.trim()}
                >
                  {isAnalyzing ? '分析中...' : '分析'}
                </Button>
              </div>

              {analysisResult && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">解析结果</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div>
                          <span className="font-medium">任务标题：</span>
                          {analysisResult.parsedTask.title}
                        </div>
                        <div>
                          <span className="font-medium">优先级：</span>
                          <Badge className={getPriorityColor(analysisResult.parsedTask.priority as 'low' | 'medium' | 'high')}>
                            {analysisResult.parsedTask.priority}
                          </Badge>
                        </div>
                        <div>
                          <span className="font-medium">预估时间：</span>
                          {analysisResult.parsedTask.estimatedTime}小时
                        </div>
                        <div>
                          <span className="font-medium">置信度：</span>
                          <Progress value={analysisResult.confidenceScore} className="w-full" />
                          <span className="text-sm text-gray-500">{analysisResult.confidenceScore}%</span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">调度建议</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analysisResult.schedulingSuggestion.suggestions?.map((suggestion, index) => (
                            <div key={index} className="text-sm p-2 bg-blue-50 rounded">
                              {suggestion}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">个性化建议</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {analysisResult.personalizedTips.map((tip, index) => (
                          <div key={index} className="flex items-start gap-2">
                            <Lightbulb className="h-4 w-4 text-yellow-500 mt-0.5" />
                            <span className="text-sm">{tip}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary" className="space-y-4">
          {dailySummary && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">今日完成</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">
                      {dailySummary.completedTasks}
                    </div>
                    <div className="text-sm text-gray-500">个任务</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">待处理</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-600">
                      {dailySummary.pendingTasks}
                    </div>
                    <div className="text-sm text-gray-500">个任务</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">生产力</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-600">
                      {Math.round(dailySummary.productivity)}%
                    </div>
                    <Progress value={dailySummary.productivity} className="w-full mt-2" />
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      今日洞察
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {dailySummary.insights.map((insight: string, index: number) => (
                        <div key={index} className="text-sm p-2 bg-gray-50 rounded">
                          {insight}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      明日建议
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {dailySummary.tomorrowSuggestions.slice(0, 5).map((suggestion: string, index: number) => (
                        <div key={index} className="text-sm p-2 bg-blue-50 rounded">
                          {suggestion}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="optimization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                优化建议
              </CardTitle>
              <CardDescription>
                基于您的任务分析，AI为您提供以下优化建议
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {optimizationSuggestions.length > 0 ? (
                  optimizationSuggestions.map((suggestion, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant={suggestion.impact === 'high' ? 'destructive' : 
                                           suggestion.impact === 'medium' ? 'default' : 'secondary'}>
                              {suggestion.impact === 'high' ? '高' : 
                               suggestion.impact === 'medium' ? '中' : '低'}影响
                            </Badge>
                            <Badge variant="outline">
                              {suggestion.type === 'time' ? '时间' :
                               suggestion.type === 'priority' ? '优先级' :
                               suggestion.type === 'breakdown' ? '分解' : '序列'}
                            </Badge>
                          </div>
                          <h4 className="font-medium mb-1">{suggestion.title}</h4>
                          <p className="text-sm text-gray-600">{suggestion.description}</p>
                        </div>
                        {suggestion.actionRequired && (
                          <Button size="sm" variant="outline">
                            处理
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Lightbulb className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>暂无优化建议，您的任务安排很合理！</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="workload" className="space-y-4">
          {dailySummary?.workloadAnalysis && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      当前工作负载
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold ${getLoadColor(dailySummary.workloadAnalysis.currentLoad)}`}>
                      {dailySummary.workloadAnalysis.currentLoad === 'light' ? '轻松' :
                       dailySummary.workloadAnalysis.currentLoad === 'moderate' ? '适中' :
                       dailySummary.workloadAnalysis.currentLoad === 'heavy' ? '繁重' : '超负荷'}
                    </div>
                    <div className="text-sm text-gray-500 mt-2">
                      倦怠风险: {Math.round(dailySummary.workloadAnalysis.burnoutRisk)}%
                    </div>
                    <Progress value={dailySummary.workloadAnalysis.burnoutRisk} className="w-full mt-2" />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">一周趋势</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end gap-1 h-20">
                      {dailySummary.workloadAnalysis.weeklyTrend.map((hours: number, index: number) => (
                        <div
                          key={index}
                          className="bg-blue-500 rounded-t flex-1"
                          style={{ height: `${Math.max(10, (hours / 12) * 100)}%` }}
                          title={`${hours}小时`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-2">
                      <span>7天前</span>
                      <span>今天</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">负载建议</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {dailySummary.workloadAnalysis.recommendations.map((rec: string, index: number) => (
                      <div key={index} className="text-sm p-2 bg-yellow-50 rounded flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
                        {rec}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AIAssistant;
