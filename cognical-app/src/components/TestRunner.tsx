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
  RefreshCw
} from 'lucide-react';
import { TestSuiteResult } from '../lib/testing/TestSuite';
import { runCoreFunctionalityTests } from '../lib/testing/CoreFunctionalityTestSuite';
import { testCoreFunctionality } from '../lib/testing/DirectTest';

interface TestRunnerState {
  isRunning: boolean;
  results: TestSuiteResult[];
  currentSuite: string | null;
  progress: number;
  startTime: number | null;
  endTime: number | null;
}

const TestRunner: React.FC = () => {
  const [state, setState] = useState<TestRunnerState>({
    isRunning: false,
    results: [],
    currentSuite: null,
    progress: 0,
    startTime: null,
    endTime: null
  });

  const runDirectTest = async () => {
    // 防止重复执行
    if (state.isRunning) {
      console.warn('⚠️ 测试正在运行中，请等待当前测试完成');
      return;
    }

    console.log('🚀 启动直接测试...');
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentSuite: '直接测试',
      startTime: Date.now(),
      progress: 0
    }));

    try {
      const result = await testCoreFunctionality();
      
      // 转换为 TestSuiteResult 格式
      const testSuiteResult: TestSuiteResult = {
        suiteName: '核心功能直接测试',
        totalTests: result.total,
        passedTests: result.passed,
        failedTests: result.failed,
        duration: 0,
        results: result.failures.map((failure, index) => ({
          name: `测试 ${index + 1}`,
          passed: false,
          duration: 0,
          error: failure
        }))
      };
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        results: [testSuiteResult],
        currentSuite: null,
        endTime: Date.now(),
        progress: 100
      }));
      
      console.log('✅ 直接测试完成');
    } catch (error) {
      console.error('❌ 直接测试运行失败:', error);
      setState(prev => ({
        ...prev,
        isRunning: false,
        currentSuite: null,
        endTime: Date.now()
      }));
    }
  };

  const runCoreFunctionalityTest = async () => {
    // 防止重复执行
    if (state.isRunning) {
      console.warn('⚠️ 测试正在运行中，请等待当前测试完成');
      return;
    }

    console.log('🚀 启动核心功能测试...');
    setState(prev => ({
      ...prev,
      isRunning: true,
      currentSuite: '核心功能测试',
      startTime: Date.now(),
      progress: 0
    }));

    try {
      const result = await runCoreFunctionalityTests();
      
      setState(prev => ({
        ...prev,
        isRunning: false,
        results: [result],
        currentSuite: null,
        endTime: Date.now(),
        progress: 100
      }));
      
      console.log('✅ 核心功能测试完成');
    } catch (error) {
      console.error('❌ 核心功能测试运行失败:', error);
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

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const stats = getTotalStats();

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-blue-600" />
            测试运行器
          </CardTitle>
          <CardDescription>
            运行自动化测试以验证应用功能
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* 控制按钮 */}
            <div className="flex gap-3 flex-wrap">
              <Button
                onClick={runDirectTest}
                disabled={state.isRunning}
                className="flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                运行直接测试
              </Button>
              
              <Button
                onClick={runCoreFunctionalityTest}
                disabled={state.isRunning}
                className="flex items-center gap-2"
              >
                <Play className="w-4 h-4" />
                运行核心功能测试
              </Button>

              <Button
                onClick={clearResults}
                variant="outline"
                disabled={state.isRunning}
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                清除结果
              </Button>
            </div>

            {/* 进度显示 */}
            {state.isRunning && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="text-sm text-gray-600">
                    正在运行: {state.currentSuite || '测试中...'}
                  </span>
                </div>
                <Progress value={state.progress} className="w-full" />
              </div>
            )}

            {/* 统计信息 */}
            {stats.total > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
                  <div className="text-sm text-gray-600">总测试数</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{stats.passed}</div>
                  <div className="text-sm text-gray-600">通过</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
                  <div className="text-sm text-gray-600">失败</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-600">
                    {formatDuration(stats.duration)}
                  </div>
                  <div className="text-sm text-gray-600">耗时</div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 测试结果 */}
      {state.results.length > 0 && (
        <div className="space-y-4">
          {state.results.map((suiteResult, index) => (
            <Card key={index}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    {getStatusIcon(suiteResult.failedTests === 0)}
                    {suiteResult.suiteName}
                  </span>
                  {getStatusBadge(suiteResult.passedTests, suiteResult.totalTests)}
                </CardTitle>
                <CardDescription>
                  耗时: {formatDuration(suiteResult.duration)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* 测试结果列表 */}
                <div className="space-y-3">
                  {suiteResult.results.map((testResult, testIndex) => (
                    <div
                      key={testIndex}
                      className={`p-3 rounded-lg border ${
                        testResult.passed
                          ? 'bg-green-50 border-green-200'
                          : 'bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(testResult.passed)}
                          <span className="font-medium">{testResult.name}</span>
                        </div>
                        <span className="text-sm text-gray-500">
                          {formatDuration(testResult.duration)}
                        </span>
                      </div>
                      {testResult.error && (
                        <div className="mt-2 text-sm text-red-600 bg-red-100 p-2 rounded">
                          {testResult.error}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* 失败详情 */}
                {suiteResult.results.some(r => !r.passed) && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <h4 className="font-medium text-red-800 mb-2">失败详情:</h4>
                    <div className="space-y-1">
                      {suiteResult.results
                        .filter(r => !r.passed)
                        .map((testResult, errorIndex) => (
                          <div key={errorIndex} className="text-sm text-red-700">
                            • {testResult.name}: {testResult.error}
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default TestRunner;