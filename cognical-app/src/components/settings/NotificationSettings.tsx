import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { 
  Bell, 
  BellOff, 
  Volume2, 
  VolumeX, 
  Clock, 
  Moon, 
  Sun,
  AlertTriangle,
  Info,
  CheckCircle2,
  Settings as SettingsIcon,
  RefreshCw
} from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { NotificationConfig } from '../../lib/notifications/TauriNotificationService';
import { toast } from '@/components/ui/use-toast';
import { useConfig } from '../../hooks/useConfig';

export default function NotificationSettings() {
  const { 
    config: notificationConfig, 
    permissionGranted, 
    updateConfig: updateNotificationConfig,
    checkPermission,
    stats,
    upcomingNotifications 
  } = useNotifications();
  
  const { config: appConfig, updateConfig: updateAppConfig } = useConfig();
  
  const [localConfig, setLocalConfig] = useState<NotificationConfig>(notificationConfig);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // 当通知配置变化时更新本地状态
  useEffect(() => {
    setLocalConfig(notificationConfig);
  }, [notificationConfig]);

  // 处理配置更改
  const handleConfigChange = (key: keyof NotificationConfig, value: boolean | number[] | { start: string; end: string } | { high: boolean; medium: boolean; low: boolean }) => {
    const newConfig = { ...localConfig, [key]: value };
    setLocalConfig(newConfig);
    setHasChanges(true);
  };

  // 处理嵌套配置更改
  const handleNestedConfigChange = (
    parentKey: keyof NotificationConfig, 
    childKey: string, 
    value: boolean | number[] | string
  ) => {
    const newConfig = {
      ...localConfig,
      [parentKey]: {
        ...((localConfig as any)[parentKey] || {}),
        [childKey]: value
      }
    };
    setLocalConfig(newConfig);
    setHasChanges(true);
  };

  // 保存配置
  const handleSaveConfig = async () => {
    try {
      setIsSaving(true);
      
      // 更新通知配置
      await updateNotificationConfig(localConfig);
      
      // 同时更新应用配置中的通知相关设置
      await updateAppConfig({
        notificationsEnabled: localConfig.enabled,
        soundEnabled: localConfig.soundEnabled,
        reminderTime: localConfig.reminderMinutes[0] || 15
      }, true);
      
      setHasChanges(false);
      
      toast({
        title: "通知设置已更新",
        description: "您的通知偏好设置已成功保存",
        variant: "default",
      });
    } catch (error) {
      console.error('保存通知设置失败:', error);
      toast({
        title: "保存失败",
        description: error instanceof Error ? error.message : "保存通知设置时发生错误",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // 重置配置
  const handleResetConfig = () => {
    setLocalConfig(notificationConfig);
    setHasChanges(false);
    
    toast({
      title: "设置已重置",
      description: "通知设置已恢复为上次保存的状态",
    });
  };

  // 请求通知权限
  const handleRequestPermission = async () => {
    try {
      const granted = await checkPermission();
      
      if (granted) {
        toast({
          title: "通知权限已授权",
          description: "您现在可以接收任务提醒和其他通知",
          variant: "default",
        });
      } else {
        toast({
          title: "通知权限被拒绝",
          description: "您需要在系统设置中手动启用通知权限",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('请求通知权限失败:', error);
      toast({
        title: "请求权限失败",
        description: error instanceof Error ? error.message : "请求通知权限时发生错误",
        variant: "destructive",
      });
    }
  };

  // 添加提醒时间
  const addReminderTime = () => {
    const newMinutes = [...localConfig.reminderMinutes, 30];
    handleConfigChange('reminderMinutes', newMinutes);
  };

  // 删除提醒时间
  const removeReminderTime = (index: number) => {
    const newMinutes = localConfig.reminderMinutes.filter((_, i) => i !== index);
    handleConfigChange('reminderMinutes', newMinutes);
  };

  // 更新提醒时间
  const updateReminderTime = (index: number, minutes: number) => {
    const newMinutes = [...localConfig.reminderMinutes];
    newMinutes[index] = minutes;
    handleConfigChange('reminderMinutes', newMinutes);
  };

  return (
    <div className="space-y-6">
      {/* 权限状态 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            {permissionGranted ? (
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
            )}
            <span>通知权限</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {permissionGranted ? (
            <div className="flex items-center space-x-2 text-green-600">
              <CheckCircle2 className="h-4 w-4" />
              <span>通知权限已授权</span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-yellow-600">
                <AlertTriangle className="h-4 w-4" />
                <span>需要授权通知权限才能接收桌面提醒</span>
              </div>
              <Button onClick={handleRequestPermission} size="sm">
                <Bell className="h-4 w-4 mr-1" />
                请求通知权限
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 通知统计 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Info className="h-5 w-5 text-blue-500" />
            <span>通知统计</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
              <div className="text-sm text-gray-600">今日任务</div>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
              <div className="text-sm text-gray-600">已完成</div>
            </div>
            <div className="text-center p-3 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">{stats.upcoming}</div>
              <div className="text-sm text-gray-600">即将到来</div>
            </div>
            <div className="text-center p-3 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">{stats.overdue}</div>
              <div className="text-sm text-gray-600">已逾期</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 基本设置 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <SettingsIcon className="h-5 w-5" />
            <span>基本设置</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 启用通知 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {localConfig.enabled ? (
                <Bell className="h-4 w-4 text-blue-500" />
              ) : (
                <BellOff className="h-4 w-4 text-gray-400" />
              )}
              <span className="font-medium">启用通知</span>
            </div>
            <Switch
              checked={localConfig.enabled}
              onCheckedChange={(checked) => handleConfigChange('enabled', checked)}
            />
          </div>

          {/* 声音提醒 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              {localConfig.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-blue-500" />
              ) : (
                <VolumeX className="h-4 w-4 text-gray-400" />
              )}
              <span className="font-medium">声音提醒</span>
            </div>
            <Switch
              checked={localConfig.soundEnabled}
              onCheckedChange={(checked) => handleConfigChange('soundEnabled', checked)}
              disabled={!localConfig.enabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* 优先级设置 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5" />
            <span>优先级通知</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span className="font-medium">高优先级</span>
            </div>
            <Switch
              checked={localConfig.priority.high}
              onCheckedChange={(checked) => 
                handleNestedConfigChange('priority', 'high', checked)
              }
              disabled={!localConfig.enabled}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <span className="font-medium">中优先级</span>
            </div>
            <Switch
              checked={localConfig.priority.medium}
              onCheckedChange={(checked) => 
                handleNestedConfigChange('priority', 'medium', checked)
              }
              disabled={!localConfig.enabled}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="font-medium">低优先级</span>
            </div>
            <Switch
              checked={localConfig.priority.low}
              onCheckedChange={(checked) => 
                handleNestedConfigChange('priority', 'low', checked)
              }
              disabled={!localConfig.enabled}
            />
          </div>
        </CardContent>
      </Card>

      {/* 提醒时间设置 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="h-5 w-5" />
            <span>提醒时间</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            设置在任务到期前多长时间发送提醒通知
          </p>
          
          <div className="space-y-3">
            {localConfig.reminderMinutes.map((minutes, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Input
                  type="number"
                  value={minutes}
                  onChange={(e) => updateReminderTime(index, parseInt(e.target.value) || 0)}
                  className="w-20"
                  min="1"
                  disabled={!localConfig.enabled}
                />
                <span className="text-sm text-gray-600">分钟前</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeReminderTime(index)}
                  disabled={localConfig.reminderMinutes.length <= 1 || !localConfig.enabled}
                >
                  删除
                </Button>
              </div>
            ))}
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={addReminderTime}
            disabled={localConfig.reminderMinutes.length >= 5 || !localConfig.enabled}
          >
            <Clock className="h-4 w-4 mr-1" />
            添加提醒时间
          </Button>
        </CardContent>
      </Card>

      {/* 免打扰时间 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Moon className="h-5 w-5" />
            <span>免打扰时间</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            在指定时间段内不会发送通知
          </p>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">开始时间</label>
              <Input
                type="time"
                value={localConfig.quietHours.start}
                onChange={(e) => 
                  handleNestedConfigChange('quietHours', 'start', e.target.value)
                }
                disabled={!localConfig.enabled}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">结束时间</label>
              <Input
                type="time"
                value={localConfig.quietHours.end}
                onChange={(e) => 
                  handleNestedConfigChange('quietHours', 'end', e.target.value)
                }
                disabled={!localConfig.enabled}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 即将到来的通知 */}
      {upcomingNotifications.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Bell className="h-5 w-5" />
              <span>即将到来的通知</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingNotifications.slice(0, 5).map((notification, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <h4 className="font-medium">{notification.title}</h4>
                    <p className="text-sm text-gray-600">{notification.body}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">
                      {notification.scheduledTime.toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    <div className={`text-xs px-2 py-1 rounded-full ${
                      notification.priority === 'high' ? 'bg-red-100 text-red-800' :
                      notification.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {notification.priority === 'high' ? '高' : 
                       notification.priority === 'medium' ? '中' : '低'}
                    </div>
                  </div>
                </div>
              ))}
              {upcomingNotifications.length > 5 && (
                <p className="text-sm text-gray-500 text-center">
                  还有 {upcomingNotifications.length - 5} 个通知...
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 保存按钮 */}
      {hasChanges && (
        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleResetConfig} disabled={isSaving}>
            重置
          </Button>
          <Button onClick={handleSaveConfig} disabled={isSaving}>
            {isSaving ? (
              <>
                <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                保存中...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-1" />
                保存设置
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}