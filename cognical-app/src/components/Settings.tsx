import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Settings as SettingsIcon, 
  Bell, 
  Database, 
  Palette, 
  Shield,
  Info,
  TestTube,
  Brain
} from 'lucide-react';
import NotificationSettings from './NotificationSettings';
import NotificationTest from './NotificationTest';
import DatabaseSettings from './DatabaseSettings';
import AppearanceSettings from './AppearanceSettings';
import PrivacySettings from './PrivacySettings';
import AboutSettings from './AboutSettings';
import SettingsTest from './__tests__/SettingsTest';
import AISettings from './settings/AISettings';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('ai');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <SettingsIcon className="h-5 w-5" />
            <span>应用设置</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid w-full grid-cols-7">
              <TabsTrigger value="ai" className="flex items-center space-x-1">
                <Brain className="h-4 w-4" />
                <span className="hidden sm:inline">AI</span>
              </TabsTrigger>
              <TabsTrigger value="notifications" className="flex items-center space-x-1">
                <Bell className="h-4 w-4" />
                <span className="hidden sm:inline">通知</span>
              </TabsTrigger>
              <TabsTrigger value="data" className="flex items-center space-x-1">
                <Database className="h-4 w-4" />
                <span className="hidden sm:inline">数据</span>
              </TabsTrigger>
              <TabsTrigger value="appearance" className="flex items-center space-x-1">
                <Palette className="h-4 w-4" />
                <span className="hidden sm:inline">外观</span>
              </TabsTrigger>
              <TabsTrigger value="privacy" className="flex items-center space-x-1">
                <Shield className="h-4 w-4" />
                <span className="hidden sm:inline">隐私</span>
              </TabsTrigger>
              <TabsTrigger value="about" className="flex items-center space-x-1">
                <Info className="h-4 w-4" />
                <span className="hidden sm:inline">关于</span>
              </TabsTrigger>
              <TabsTrigger value="test" className="flex items-center space-x-1">
                <TestTube className="h-4 w-4" />
                <span className="hidden sm:inline">测试</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ai" className="mt-6">
              <AISettings />
            </TabsContent>

            <TabsContent value="notifications" className="mt-6">
              <div className="space-y-6">
                <NotificationTest />
                <NotificationSettings />
              </div>
            </TabsContent>

            <TabsContent value="data" className="mt-6">
              <DatabaseSettings />
            </TabsContent>

            <TabsContent value="appearance" className="mt-6">
              <AppearanceSettings />
            </TabsContent>

            <TabsContent value="privacy" className="mt-6">
              <PrivacySettings />
            </TabsContent>

            <TabsContent value="about" className="mt-6">
              <AboutSettings />
            </TabsContent>

            <TabsContent value="test" className="mt-6">
              <SettingsTest />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}