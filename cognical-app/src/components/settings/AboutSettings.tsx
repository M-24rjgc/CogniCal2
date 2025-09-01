import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Info, 
  ExternalLink, 
  Github, 
  Mail, 
  MessageSquare,
  Brain
} from 'lucide-react';
import { canUseTauri } from '../../lib/utils';
import { toast } from '@/components/ui/use-toast';

export default function AboutSettings() {
  const [version, setVersion] = useState('0.1.0');
  
  // 打开外部链接
  const openExternalLink = (url: string) => {
    if (canUseTauri()) {
      // 在Tauri环境中使用Tauri API打开链接
      if (window.__TAURI__) {
        window.__TAURI__.shell.open(url);
      }
    } else {
      // 在浏览器环境中直接打开链接
      window.open(url, '_blank');
    }
  };
  
  // 复制到剪贴板
  const copyToClipboard = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "复制成功",
        description: message,
      });
    } catch (error) {
      console.error('复制失败:', error);
      toast({
        title: "复制失败",
        description: "无法复制到剪贴板",
        variant: "destructive",
      });
    }
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Info className="h-5 w-5" />
          <span>关于 CogniCal</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 应用信息 */}
        <div className="text-center space-y-2">
          <div className="w-20 h-20 mx-auto bg-blue-100 rounded-full flex items-center justify-center">
            <Brain className="h-10 w-10 text-blue-600" />
          </div>
          <h2 className="text-xl font-bold">CogniCal</h2>
          <p className="text-gray-600">智能日程助手</p>
          <p className="text-sm text-gray-500">版本 {version}</p>
        </div>
        
        {/* 功能特色 */}
        <div className="space-y-2">
          <h3 className="font-medium">功能特色</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• 智能任务解析和调度</li>
            <li>• 桌面通知提醒</li>
            <li>• 多视图日历展示</li>
            <li>• 任务统计分析</li>
            <li>• 本地数据存储</li>
            <li>• 跨平台支持</li>
          </ul>
        </div>
        
        {/* 技术栈 */}
        <div className="space-y-2">
          <h3 className="font-medium">技术栈</h3>
          <p className="text-sm text-gray-600">
            基于 Tauri 2 + React + TypeScript 构建，使用 Tailwind CSS 设计。
          </p>
        </div>
        
        {/* 联系方式 */}
        <div className="space-y-2">
          <h3 className="font-medium">联系我们</h3>
          <div className="flex flex-col space-y-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="justify-start"
              onClick={() => openExternalLink('https://github.com/yourusername/cognical')}
            >
              <Github className="h-4 w-4 mr-2" />
              <span>GitHub 仓库</span>
            </Button>
            
            <Button 
              variant="outline" 
              size="sm" 
              className="justify-start"
              onClick={() => copyToClipboard('support@cognical.example.com', '邮箱地址已复制到剪贴板')}
            >
              <Mail className="h-4 w-4 mr-2" />
              <span>support@cognical.example.com</span>
            </Button>
            
            <Button 
              variant="outline" 
              size="sm" 
              className="justify-start"
              onClick={() => openExternalLink('https://cognical.example.com/docs')}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              <span>用户手册</span>
            </Button>
            
            <Button 
              variant="outline" 
              size="sm" 
              className="justify-start"
              onClick={() => openExternalLink('https://cognical.example.com/feedback')}
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              <span>反馈建议</span>
            </Button>
          </div>
        </div>
        
        {/* 版权信息 */}
        <div className="text-center text-xs text-gray-500 pt-4">
          <p>© 2023-2025 CogniCal Team. 保留所有权利。</p>
        </div>
      </CardContent>
    </Card>
  );
}