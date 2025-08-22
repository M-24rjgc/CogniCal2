/**
 * 测试运行器组件
 * 提供可视化的测试运行界面
 */

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Progress } from './ui/progress';
import { 
  Play, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle,
  RefreshCw,
  FileText
} from 'lucide-react';
import { 
  runAllTests, 
  TestSuiteResult, 
  TestResult,
  TaskManagementTestSuite,
  CacheTestSuite,
  ErrorHandlingTestSuite,
  PerformanceTestSuite,
  IntegrationTestSuite
} from '../lib/testing/TestSuite';

interface TestRunnerState {
  isRunning: boolean;
  results: TestSuiteResult[];
  currentSuite: string | null;
  progress: number;
  startTime: number | null;
  endTime: number | null;
}

export default function TestRunner() {
  const [state, setState] = useState<TestRunnerState>({
    isRunning: false,
    results: [],
    currentSuite: null,
    progress: 0,
    startTime: null,
    endTime: null
  });

  const runTests = async () => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      results: [],
      progress: 0,
      startTime: Date.now(),
      endTime: null
    }));

    try {
      const results = await runAllTests();
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        results,
        progress: 100,
        endTime: Date.now()
      }));
    } catch (error) {
      console.error('测试运行失败:', error);
      setState(prev => ({
        ...prev,
        isRunning: false,
        endTime: Date.now()
      }));
    }
  };

  const runSingleSuite = async (SuiteClass: any, suiteName: string) => {
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentSuite: suiteName,
      startTime: Date.now()
    }));

    try {
      const suite = new SuiteClass();
      const result = await suite.runAllTests();
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        results: [result],
        currentSuite: null,
        endTime: Date.now()
      }));
    } catch (error) {
      console.error(`${suiteName}运行失败:`, error);
      setState(prev => ({
        ...prev,
        isRunning: false,
        currentSuite: null,
        endTime: Date.now()
      }));
    }
  };

  const clearResults = () => {
    setState({
      isRunning: false,
      results: [],
      currentSuite: null,
      progress: 0,
      startTime: null,
      endTime: null
    });
  };

  const getTotalStats = () => {
    if (state.results.length === 0) {
      return { total: 0, passed: 0, failed: 0, duration: 0 };
    }

    return state.results.reduce(
      (acc, result) => ({
        total: acc.total + result.totalTests,
        passed: acc.passed + result.passedTests,
        failed: acc.failed + result.failedTests,
        duration: acc.duration + result.duration
      }),
      { total: 0, passed: 0, failed: 0, duration: 0 }
    );
  };

  const getStatusIcon = (passed: boolean) => {
    return passed ? (
      <CheckCircle className="w-4 h-4 text-green-600" />
    ) : (
      <XCircle className="w-4 h-4 text-red-600" />
    );
  };

  const getStatusBadge = (passed: number, total: number) => {
    const isAllPassed = passed === total;
    return (
      <Badge variant={isAllPassed ? "default" : "destructive"}>
        {passed}/{total}
      </Badge>
    );
  };

  const totalStats = getTotalStats();
  const executionTime = state.startTime && state.endTime 
    ? state.endTime - state.startTime 
    : 0;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">测试运行器</h1>
          <p className="text-gray-600">运行应用测试套件，验证功能正确性</p>
        </div>
        
        <div className="flex space-x-2">
          <Button
            onClick={runTests}
            disabled={state.isRunning}
            className="flex items-center space-x-2"
          >
            {state.isRunning ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>{state.isRunning ? '运行中...' : '运行所有测试'}</span>
          </Button>
          
          <Button
            variant="outline"
            onClick={clearResults}
            disabled={state.isRunning}
          >
            清除结果
          </Button>
        </div>
      </div>

      {/* 进度条 */}
      {state.isRunning && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>测试进度</span>
                <span>{state.currentSuite || '准备中...'}</span>
              </div>
              <Progress value={state.progress} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* 总体统计 */}
      {state.results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <FileText className="w-5 h-5" />
              <span>测试总结</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {totalStats.total}
                </div>
                <div className="text-sm text-gray-600">总测试数</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {totalStats.passed}
                </div>
                <div className="text-sm text-gray-600">通过</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {totalStats.failed}
                </div>
                <div className="text-sm text-gray-600">失败</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {executionTime}ms
                </div>
                <div className="text-sm text-gray-600">执行时间</div>
              </div>
            </div>
            
            {totalStats.total > 0 && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span>成功率</span>
                  <span>{((totalStats.passed / totalStats.total) * 100).toFixed(1)}%</span>
                </div>
                <Progress 
                  value={(totalStats.passed / totalStats.total) * 100} 
                  className="w-full"
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 单独测试套件按钮 */}
      <Card>
        <CardHeader>
          <CardTitle>测试套件</CardTitle>
          <CardDescription>
            运行单独的测试套件
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <Button
              variant="outline"
              onClick={() => runSingleSuite(TaskManagementTestSuite, '任务管理测试')}
              disabled={state.isRunning}
              className="justify-start"
            >
              任务管理测试
            </Button>
            <Button
              variant="outline"
              onClick={() => runSingleSuite(CacheTestSuite, '缓存系统测试')}
              disabled={state.isRunning}
              className="justify-start"
            >
              缓存系统测试
            </Button>
            <Button
              variant="outline"
              onClick={() => runSingleSuite(ErrorHandlingTestSuite, '错误处理测试')}
              disabled={state.isRunning}
              className="justify-start"
            >
              错误处理测试
            </Button>
            <Button
              variant="outline"
              onClick={() => runSingleSuite(PerformanceTestSuite, '性能测试')}
              disabled={state.isRunning}
              className="justify-start"
            >
              性能测试
            </Button>
            <Button
              variant="outline"
              onClick={() => runSingleSuite(IntegrationTestSuite, '集成测试')}
              disabled={state.isRunning}
              className="justify-start"
            >
              集成测试
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 测试结果 */}
      {state.results.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">测试结果</h2>
          
          {state.results.map((suiteResult, index) => (
            <Card key={index}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    {getStatusIcon(suiteResult.failedTests === 0)}
                    <span>{suiteResult.suiteName}</span>
                  </CardTitle>
                  <div className="flex items-center space-x-2">
                    {getStatusBadge(suiteResult.passedTests, suiteResult.totalTests)}
                    <Badge variant="outline">
                      <Clock className="w-3 h-3 mr-1" />
                      {suiteResult.duration.toFixed(2)}ms
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="space-y-2">
                  {suiteResult.results.map((testResult, testIndex) => (
                    <div
                      key={testIndex}
                      className={`flex items-center justify-between p-2 rounded ${
                        testResult.passed 
                          ? 'bg-green-50 border border-green-200' 
                          : 'bg-red-50 border border-red-200'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(testResult.passed)}
                        <span className="font-medium">{testResult.name}</span>
                      </div>
                      
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <span>{testResult.duration.toFixed(2)}ms</span>
                        {testResult.error && (
                          <AlertTriangle className="w-4 h-4 text-red-500" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                
                {/* 显示失败的测试错误信息 */}
                {suiteResult.results.some(r => !r.passed) && (
                  <div className="mt-4 space-y-2">
                    <h4 className="font-medium text-red-600">错误详情:</h4>
                    {suiteResult.results
                      .filter(r => !r.passed)
                      .map((testResult, errorIndex) => (
                        <div
                          key={errorIndex}
                          className="p-2 bg-red-50 border border-red-200 rounded text-sm"
                        >
                          <div className="font-medium">{testResult.name}</div>
                          <div className="text-red-600 mt-1">{testResult.error}</div>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
