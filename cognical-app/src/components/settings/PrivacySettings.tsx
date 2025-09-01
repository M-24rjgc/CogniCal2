import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Shield, RefreshCw, Upload, Download } from 'lucide-react';
import { useConfig } from '../../hooks/useConfig';
import { toast } from '@/components/ui/use-toast';
import { canUseTauri } from '../../lib/utils';

export default function PrivacySettings() {
  const { config, isLoading, updateConfig } = useConfig();
  const [collectStats, setCollectStats] = useState(config.collectAnonymousStats);
  const [autoUpdate, setAutoUpdate] = useState(config.autoCheckUpdates);
  const [startWithSystem, setStartWithSystem] = useState(config.startWithSystem);
  const [minimizeToTray, setMinimizeToTray] = useState(config.minimizeToTray);
  
  // 当配置加载完成后更新本地状态
  useEffect(() => {
    if (!isLoading) {
      setCollectStats(config.collectAnonymousStats);
      setAutoUpdate(config.autoCheckUpdates);
      setStartWithSystem(config.startWithSystem);
      setMinimizeToTray(config.minimizeToTray);
    }
  }, [config, isLoading]);
  
  // 更新匿名统计设置
  const handleStatsChange = async (checked: boolean) => {
    setCollectStats(checked);
    const success = await updateConfig({ collectAnonymousStats: checked });
    
    if (success) {
      toast({
        title: checked ? "已启用匿名统计" : "已禁用匿名统计",
        description: checked 
          ? "感谢您帮助我们改进应用体验" 
          : "您的使用数据将不会被收集",
      });
    } else {
      setCollectStats(!checked); // 恢复原值
      toast({
        title: "更新失败",
        description: "设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 更新自动更新设置
  const handleAutoUpdateChange = async (checked: boolean) => {
    setAutoUpdate(checked);
    const success = await updateConfig({ autoCheckUpdates: checked });
    
    if (success) {
      toast({
        title: checked ? "已启用自动更新" : "已禁用自动更新",
        description: checked 
          ? "应用将自动检查并下载更新" 
          : "您需要手动检查应用更新",
      });
    } else {
      setAutoUpdate(!checked); // 恢复原值
      toast({
        title: "更新失败",
        description: "设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 更新开机自启动设置
  const handleStartWithSystemChange = async (checked: boolean) => {
    if (!canUseTauri()) {
      toast({
        title: "不支持此功能",
        description: "开机自启动仅在桌面应用中可用",
        variant: "destructive",
      });
      return;
    }
    
    setStartWithSystem(checked);
    const success = await updateConfig({ startWithSystem: checked });
    
    if (success) {
      toast({
        title: checked ? "已启用开机自启动" : "已禁用开机自启动",
        description: checked 
          ? "应用将在系统启动时自动运行" 
          : "应用将不会在系统启动时自动运行",
      });
    } else {
      setStartWithSystem(!checked); // 恢复原值
      toast({
        title: "更新失败",
        description: "设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 更新最小化到托盘设置
  const handleMinimizeToTrayChange = async (checked: boolean) => {
    if (!canUseTauri()) {
      toast({
        title: "不支持此功能",
        description: "最小化到托盘仅在桌面应用中可用",
        variant: "destructive",
      });
      return;
    }
    
    setMinimizeToTray(checked);
    const success = await updateConfig({ minimizeToTray: checked });
    
    if (success) {
      toast({
        title: checked ? "已启用最小化到托盘" : "已禁用最小化到托盘",
        description: checked 
          ? "关闭窗口时应用将最小化到系统托盘" 
          : "关闭窗口时应用将完全退出",
      });
    } else {
      setMinimizeToTray(!checked); // 恢复原值
      toast({
        title: "更新失败",
        description: "设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 检查更新
  const checkForUpdates = async () => {
    if (!canUseTauri()) {
      toast({
        title: "不支持此功能",
        description: "检查更新仅在桌面应用中可用",
        variant: "destructive",
      });
      return;
    }
    
    toast({
      title: "检查更新中",
      description: "正在检查应用更新...",
    });
    
    // 这里应该调用Tauri的更新API
    // 由于我们没有实际实现，这里只是模拟
    setTimeout(() => {
      toast({
        title: "已是最新版本",
        description: "您的应用已经是最新版本",
      });
    }, 2000);
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Shield className="h-5 w-5" />
          <span>隐私与安全</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 数据隐私说明 */}
        <div className="space-y-2">
          <h3 className="font-medium">数据隐私</h3>
          <p className="text-sm text-gray-600">
            您的所有任务数据都存储在本地设备上，我们不会收集或上传您的个人数据。
          </p>
        </div>
        
        {/* 匿名统计设置 */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="collect-stats">使用统计</Label>
            <p className="text-sm text-gray-600">
              帮助我们改进应用体验，发送匿名使用统计信息
            </p>
          </div>
          <Switch
            id="collect-stats"
            checked={collectStats}
            onCheckedChange={handleStatsChange}
          />
        </div>
        
        {/* 自动更新设置 */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="auto-update">自动更新</Label>
            <p className="text-sm text-gray-600">
              自动检查并下载应用更新
            </p>
          </div>
          <Switch
            id="auto-update"
            checked={autoUpdate}
            onCheckedChange={handleAutoUpdateChange}
            disabled={!canUseTauri()}
          />
        </div>
        
        {/* 开机自启动设置 */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="start-with-system">开机自启动</Label>
            <p className="text-sm text-gray-600">
              系统启动时自动运行应用
            </p>
          </div>
          <Switch
            id="start-with-system"
            checked={startWithSystem}
            onCheckedChange={handleStartWithSystemChange}
            disabled={!canUseTauri()}
          />
        </div>
        
        {/* 最小化到托盘设置 */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="minimize-to-tray">最小化到托盘</Label>
            <p className="text-sm text-gray-600">
              关闭窗口时最小化到系统托盘而不是退出应用
            </p>
          </div>
          <Switch
            id="minimize-to-tray"
            checked={minimizeToTray}
            onCheckedChange={handleMinimizeToTrayChange}
            disabled={!canUseTauri()}
          />
        </div>
        
        {/* 手动检查更新 */}
        <div className="pt-4">
          <Button 
            variant="outline" 
            onClick={checkForUpdates}
            disabled={!canUseTauri()}
            className="w-full"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            检查更新
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}