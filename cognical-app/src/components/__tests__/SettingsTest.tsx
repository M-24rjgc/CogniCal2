import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { useConfig } from '../../hooks/useConfig';
import { useNotifications } from '../../hooks/useNotifications';
import { toast } from '@/components/ui/use-toast';
import { environmentService } from '../../lib/environment/EnvironmentService';

export default function SettingsTest() {
  const { config: appConfig, updateConfig: updateAppConfig } = useConfig();
  const { config: notificationConfig, updateConfig: updateNotificationConfig } = useNotifications();
  
  const [testResults, setTestResults] = useState<{
    name: string;
    status: 'success' | 'error' | 'pending';
    message: string;
  }[]>([]);
  
  const [isRunning, setIsRunning] = useState(false);
  const [environmentInfo, setEnvironmentInfo] = useState(environmentService.getEnvironmentInfo());
  
  // 添加测试结果
  const addTestResult = (name: string, status: 'success' | 'error' | 'pending', message: string) => {
    setTestResults(prev => [...prev, { name, status, message }]);
  };
  
  // 运行所有测试
  const runAllTests = async () => {
    setIsRunning(true);
    setTestResults([]);
    
    // 测试配置加载
    await testConfigLoading();
    
    // 测试主题切换
    await testThemeToggle();
    
    // 测试通知设置
    await testNotificationSettings();
    
    // 测试Toast组件
    await testToastComponent();
    
    // 测试数据库设置
    await testDatabaseSettings();
    
    // 测试隐私设置
    await testPrivacySettings();
    
    setIsRunning(false);
    
    toast({
      title: "测试完成",
      description: "所有测试已完成，请查看结果",
    });
  };
  
  // 测试配置加载
  const testConfigLoading = async () => {
    addTestResult('配置加载', 'pending', '正在测试配置加载...');
    
    try {
      // 检查配置是否已加载
      if (appConfig && Object.keys(appConfig).length > 0) {
        // 检查所有必要的配置项是否存在
        const requiredKeys = ['theme', 'fontSize', 'language', 'notificationsEnabled', 'collectAnonymousStats'];
        const missingKeys = requiredKeys.filter(key => !(key in appConfig));
        
        if (missingKeys.length === 0) {
          addTestResult('配置加载', 'success', '配置加载成功，所有必要配置项已存在');
        } else {
          addTestResult('配置加载', 'error', `配置加载不完整，缺少以下配置项: ${missingKeys.join(', ')}`);
        }
      } else {
        addTestResult('配置加载', 'error', '配置加载失败');
      }
    } catch (error) {
      addTestResult('配置加载', 'error', `配置加载出错: ${error}`);
    }
  };
  
  // 测试主题切换
  const testThemeToggle = async () => {
    addTestResult('主题切换', 'pending', '正在测试主题切换...');
    
    try {
      // 保存当前主题
      const originalTheme = appConfig.theme;
      
      // 切换到浅色主题
      await updateAppConfig({ theme: 'light' });
      
      // 检查文档根元素是否有正确的类
      const hasLightTheme = !document.documentElement.classList.contains('dark');
      
      // 切换到深色主题
      await updateAppConfig({ theme: 'dark' });
      
      // 检查文档根元素是否有正确的类
      const hasDarkTheme = document.documentElement.classList.contains('dark');
      
      // 恢复原始主题
      await updateAppConfig({ theme: originalTheme });
      
      if (hasLightTheme && hasDarkTheme) {
        addTestResult('主题切换', 'success', '主题切换功能正常');
      } else {
        addTestResult('主题切换', 'error', '主题切换功能异常');
      }
    } catch (error) {
      addTestResult('主题切换', 'error', `主题切换测试出错: ${error}`);
    }
  };
  
  // 测试通知设置
  const testNotificationSettings = async () => {
    addTestResult('通知设置', 'pending', '正在测试通知设置...');
    
    try {
      // 保存当前设置
      const originalEnabled = notificationConfig.enabled;
      
      // 切换通知开关
      await updateNotificationConfig({ enabled: !originalEnabled });
      
      // 检查设置是否已更新
      const updatedConfig = notificationConfig;
      const settingUpdated = updatedConfig.enabled === !originalEnabled;
      
      // 恢复原始设置
      await updateNotificationConfig({ enabled: originalEnabled });
      
      if (settingUpdated) {
        addTestResult('通知设置', 'success', '通知设置功能正常');
      } else {
        addTestResult('通知设置', 'error', '通知设置功能异常');
      }
    } catch (error) {
      addTestResult('通知设置', 'error', `通知设置测试出错: ${error}`);
    }
  };
  
  // 测试Toast组件
  const testToastComponent = async () => {
    addTestResult('Toast组件', 'pending', '正在测试Toast组件...');
    
    try {
      // 显示一个成功Toast
      toast({
        title: "测试成功提示",
        description: "这是一个测试成功提示",
        variant: "default",
      });
      
      // 等待一秒
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // 显示一个错误Toast
      toast({
        title: "测试错误提示",
        description: "这是一个测试错误提示",
        variant: "destructive",
      });
      
      addTestResult('Toast组件', 'success', 'Toast组件功能正常');
    } catch (error) {
      addTestResult('Toast组件', 'error', `Toast组件测试出错: ${error}`);
    }
  };
  
  // 测试数据库设置
  const testDatabaseSettings = async () => {
    addTestResult('数据库设置', 'pending', '正在测试数据库设置...');
    
    try {
      // 检查是否可以使用SQLite
      const canUseSQLiteValue = environmentService.canUseSQLite();
      
      // 记录当前存储类型
      addTestResult(
        '数据库设置', 
        'success', 
        `当前存储类型: ${canUseSQLiteValue ? 'SQLite 数据库' : 'localStorage'}`
      );
    } catch (error) {
      addTestResult('数据库设置', 'error', `数据库设置测试出错: ${error}`);
    }
  };
  
  // 测试隐私设置
  const testPrivacySettings = async () => {
    addTestResult('隐私设置', 'pending', '正在测试隐私设置...');
    
    try {
      // 保存当前设置
      const originalCollectStats = appConfig.collectAnonymousStats;
      
      // 切换匿名统计设置
      await updateAppConfig({ collectAnonymousStats: !originalCollectStats });
      
      // 检查设置是否已更新
      const updatedConfig = appConfig;
      const settingUpdated = updatedConfig.collectAnonymousStats === !originalCollectStats;
      
      // 恢复原始设置
      await updateAppConfig({ collectAnonymousStats: originalCollectStats });
      
      if (settingUpdated) {
        addTestResult('隐私设置', 'success', '隐私设置功能正常');
      } else {
        addTestResult('隐私设置', 'error', '隐私设置功能异常');
      }
    } catch (error) {
      addTestResult('隐私设置', 'error', `隐私设置测试出错: ${error}`);
    }
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <span>设置功能测试</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-medium">运行自动测试</h3>
            <p className="text-sm text-gray-600">
              测试设置页面的各项功能是否正常工作
            </p>
          </div>
          <Button 
            onClick={runAllTests}
            disabled={isRunning}
          >
            {isRunning ? '测试中...' : '开始测试'}
          </Button>
        </div>
        
        {/* 环境信息 */}
        <div className="p-3 bg-blue-50 rounded-lg">
          <h3 className="font-medium text-blue-800">当前环境</h3>
          <p className="text-sm text-blue-700 mt-1">
            {environmentService.getEnvironmentDescription()}
          </p>
          <div className="mt-2 text-xs text-blue-600 space-y-1">
            <div>▼ 环境详情</div>
            <div>SQLite支持: {environmentInfo.canUseSQLite ? 'Yes' : 'No'}</div>
            <div>通知支持: {environmentInfo.canUseNotifications ? 'Yes' : 'No'}</div>
            <div>开发模式: {environmentInfo.isDevMode ? 'Yes' : 'No'}</div>
            <div>Tauri Core: {environmentInfo.tauriDetails.hasCore ? 'Yes' : 'No'}</div>
            <div>Tauri Invoke: {environmentInfo.tauriDetails.hasInvoke ? 'Yes' : 'No'}</div>
            <div>SQL Plugin: {environmentInfo.tauriDetails.hasSQLPlugin ? 'Yes' : 'No'}</div>
            <div>Notification Plugin: {environmentInfo.tauriDetails.hasNotificationPlugin ? 'Yes' : 'No'}</div>
          </div>
        </div>
        
        {/* 测试结果 */}
        {testResults.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-medium">测试结果</h3>
            <div className="space-y-2">
              {testResults.map((result, index) => (
                <div 
                  key={index} 
                  className={`p-3 rounded-lg flex items-start ${
                    result.status === 'success' ? 'bg-green-50' : 
                    result.status === 'error' ? 'bg-red-50' : 
                    'bg-yellow-50'
                  }`}
                >
                  {result.status === 'success' ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5 mr-2" />
                  ) : result.status === 'error' ? (
                    <XCircle className="h-5 w-5 text-red-500 mt-0.5 mr-2" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-yellow-500 mt-0.5 mr-2" />
                  )}
                  <div>
                    <h4 className={`font-medium ${
                      result.status === 'success' ? 'text-green-800' : 
                      result.status === 'error' ? 'text-red-800' : 
                      'text-yellow-800'
                    }`}>
                      {result.name}
                    </h4>
                    <p className={`text-sm ${
                      result.status === 'success' ? 'text-green-700' : 
                      result.status === 'error' ? 'text-red-700' : 
                      'text-yellow-700'
                    }`}>
                      {result.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* 手动测试说明 */}
        <div className="p-3 bg-gray-100 rounded-lg">
          <h3 className="font-medium">手动测试项目</h3>
          <ul className="text-sm text-gray-700 mt-2 space-y-1">
            <li>• 外观设置：切换主题、字体大小和语言</li>
            <li>• 隐私设置：切换匿名统计、自动更新等选项</li>
            <li>• 数据管理：测试数据导出、导入功能</li>
            <li>• 通知测试：测试浏览器和Tauri通知</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}