import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Badge } from '../ui/badge';
import { Brain, Settings, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { 
  AISettings as AISettingsType, 
  defaultAISettings, 
  isAIConfigured, 
  testAIConnection,
  saveAISettings,
  loadAISettings
} from '../../lib/ai/AIClient';
import { environmentService } from '../../lib/environment/EnvironmentService';

interface AISettingsProps {
  className?: string;
  onSettingsChange?: (settings: AISettingsType) => void;
}

// AI设置组件 - 按照.kiro规格文档实现强制配置模式
const AISettings: React.FC<AISettingsProps> = ({ onSettingsChange }) => {
  const [settings, setSettings] = useState<AISettingsType>(defaultAISettings);
  const [isValid, setIsValid] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  // 加载保存的设置
  useEffect(() => {
    const savedSettings = loadAISettings();
    setSettings(savedSettings);
    setIsValid(isAIConfigured(savedSettings));
  }, []);

  // 当设置变化时通知父组件
  useEffect(() => {
    if (onSettingsChange) {
      onSettingsChange(settings);
    }
  }, [settings, onSettingsChange]);

  // 处理提供商变更
  const handleProviderChange = (provider: string) => {
    let newSettings: AISettingsType;
    if (provider === 'none') {
      newSettings = { provider: 'none', config: null };
    } else if (provider === 'openai') {
      newSettings = { 
        provider: 'openai', 
        config: { 
          apiUrl: 'https://api.openai.com/v1', 
          apiKey: '', 
          model: 'gpt-4o' 
        } 
      };
    } else if (provider === 'lmstudio') {
      newSettings = { 
        provider: 'lmstudio', 
        config: { 
          apiUrl: 'http://localhost:1234/v1', 
          apiKey: '', 
          model: '' 
        } 
      };
    } else {
      return; // 无效的provider
    }
    
    setSettings(newSettings);
    setConnectionStatus('idle');
    setErrorMessage('');
  };

  // 更新配置字段
  const updateConfig = (field: string, value: string) => {
    if (settings.config) {
      setSettings({
        ...settings,
        config: { ...settings.config, [field]: value }
      });
    }
    setConnectionStatus('idle');
    setErrorMessage('');
  };

  // 验证并保存配置
  const validateAndSave = async () => {
    if (!isAIConfigured(settings)) {
      setErrorMessage('请完整填写AI配置信息');
      return;
    }

    setConnectionStatus('testing');
    setErrorMessage('');

    try {
      // 测试连接
      await testAIConnection(settings);
      
      // 保存配置
      saveAISettings(settings);
      
      setConnectionStatus('success');
      setIsValid(true);
      
      // 3秒后重置状态
      setTimeout(() => {
        setConnectionStatus('idle');
      }, 3000);
    } catch (error: unknown) {
      setConnectionStatus('error');
      const errorMessage = error instanceof Error ? error.message : '配置测试失败';
      setErrorMessage(errorMessage);
    }
  };

  // 获取连接状态显示
  const getConnectionStatusBadge = () => {
    switch (connectionStatus) {
      case 'testing':
        return <Badge variant="secondary">测试中...</Badge>;
      case 'success':
        return <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />连接成功</Badge>;
      case 'error':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />连接失败</Badge>;
      default:
        return isValid ? <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />已配置</Badge> : <Badge variant="secondary">未配置</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            AI服务配置
          </CardTitle>
          <CardDescription>
            选择一个AI服务提供商以启用智能功能。必须完整配置后才能使用AI助手、智能解析等功能。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 连接状态显示 */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">配置状态:</span>
            {getConnectionStatusBadge()}
          </div>

          {/* 提供商选择 */}
          <div className="space-y-2">
            <Label htmlFor="provider">AI服务提供商</Label>
            <Select value={settings.provider} onValueChange={handleProviderChange}>
              <SelectTrigger>
                <SelectValue placeholder="选择AI服务提供商" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">不使用AI功能</SelectItem>
                <SelectItem value="openai">OpenAI (云端服务)</SelectItem>
                <SelectItem value="lmstudio">LM Studio (本地服务)</SelectItem>
              </SelectContent>
            </Select>
          </div>



          {/* 配置表单 */}
          {settings.provider !== 'none' && settings.config && (
            <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
              <div className="space-y-2">
                <Label htmlFor="apiUrl">API地址</Label>
                <Input
                  id="apiUrl"
                  type="text"
                  value={settings.config.apiUrl}
                  onChange={(e) => updateConfig('apiUrl', e.target.value)}
                  placeholder={settings.provider === 'openai' ? 'https://api.openai.com/v1' : 'http://localhost:1234/v1'}
                />
              </div>

              {settings.provider === 'openai' && (
                <div className="space-y-2">
                  <Label htmlFor="apiKey">API密钥 *</Label>
                  <Input
                    id="apiKey"
                    type="password"
                    value={settings.config.apiKey || ''}
                    onChange={(e) => updateConfig('apiKey', e.target.value)}
                    placeholder="sk-..."
                    required
                  />
                  <p className="text-xs text-gray-500">
                    OpenAI API密钥是必需的。您可以在OpenAI控制台获取API密钥。
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="model">模型名称 *</Label>
                <Input
                  id="model"
                  type="text"
                  value={settings.config.model}
                  onChange={(e) => updateConfig('model', e.target.value)}
                  placeholder={settings.provider === 'openai' ? 'gpt-4o' : 'llama-3.2-3b-instruct'}
                  required
                />
                <p className="text-xs text-gray-500">
                  {settings.provider === 'openai' 
                    ? '推荐使用 gpt-4o 或 gpt-3.5-turbo' 
                    : '请输入LM Studio中加载的模型名称'}
                </p>
              </div>

              {/* 错误信息显示 */}
              {errorMessage && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <AlertCircle className="w-4 h-4 text-red-500" />
                  <span className="text-sm text-red-700">{errorMessage}</span>
                </div>
              )}

              {/* 保存按钮 */}
              <Button 
                onClick={validateAndSave}
                disabled={!isAIConfigured(settings) || connectionStatus === 'testing'}
                className="w-full"
              >
                {connectionStatus === 'testing' ? '测试连接中...' : '测试并保存配置'}
              </Button>
            </div>
          )}

          {/* 未配置AI时的说明 */}
          {settings.provider === 'none' && (
            <div className="p-4 border rounded-lg bg-yellow-50 border-yellow-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-yellow-800">AI功能未启用</h4>
                  <p className="text-sm text-yellow-700 mt-1">
                    未启用AI功能时，以下功能将不可用：
                  </p>
                  <ul className="text-sm text-yellow-700 mt-2 ml-4 list-disc">
                    <li>智能助手对话</li>
                    <li>自然语言创建日程</li>
                    <li>智能任务分析和建议</li>
                    <li>AI驱动的生产力分析</li>
                  </ul>
                  <p className="text-sm text-yellow-700 mt-2">
                    应用将作为普通日程管理工具使用。
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 环境特定提示 */}
          {!environmentService.isTauriEnvironment() && (
            <div className="p-4 border rounded-lg bg-green-50 border-green-200">
              <div className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-green-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-green-800">浏览器环境支持</h4>
                  <p className="text-sm text-green-700 mt-1">
                    您当前在浏览器中使用 CogniCal。<strong>现在已支持 LM Studio 在浏览器中使用</strong>！
                  </p>
                  <div className="mt-2 text-sm text-green-700">
                    <p className="font-medium">使用说明：</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      <li><strong>LM Studio</strong> - 通过代理服务器访问，无需额外配置</li>
                      <li><strong>OpenAI API</strong> - 直接支持，提供云端AI服务</li>
                      <li><strong>桌面应用</strong> - 获得最佳性能和完整功能</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 使用说明 */}
          <div className="p-4 border rounded-lg bg-blue-50 border-blue-200">
            <h4 className="font-medium text-blue-800 mb-2">使用说明</h4>
            <div className="text-sm text-blue-700 space-y-1">
              <p><strong>OpenAI:</strong> 需要有效的API密钥，提供最佳的AI体验，但会产生API调用费用。{!environmentService.isTauriEnvironment() && ' 在浏览器中推荐使用。'}</p>
              <p><strong>LM Studio:</strong> 本地AI服务，无需API密钥，数据不会离开您的设备。{!environmentService.isTauriEnvironment() ? ' 需要桌面应用支持。' : ' 需要先安装并运行LM Studio。'}</p>
              <p><strong>隐私:</strong> 使用LM Studio时，所有AI处理都在本地进行，确保数据隐私。</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AISettings;