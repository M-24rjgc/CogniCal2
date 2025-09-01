import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Palette, Moon, Sun, Monitor, Type } from 'lucide-react';
import { useConfig } from '../../hooks/useConfig';
import { toast } from '@/components/ui/use-toast';

export default function AppearanceSettings() {
  const { config, isLoading, updateConfig } = useConfig();
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(config.theme);
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>(config.fontSize);
  const [language, setLanguage] = useState<'zh-CN' | 'en-US'>(config.language);
  
  // 当配置加载完成后更新本地状态
  useEffect(() => {
    if (!isLoading) {
      setTheme(config.theme);
      setFontSize(config.fontSize);
      setLanguage(config.language);
    }
  }, [config, isLoading]);
  
  // 更新主题
  const handleThemeChange = async (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    const success = await updateConfig({ theme: newTheme });
    
    if (success) {
      toast({
        title: "主题已更新",
        description: `已切换到${newTheme === 'light' ? '浅色' : newTheme === 'dark' ? '深色' : '系统'}主题`,
      });
    } else {
      toast({
        title: "更新失败",
        description: "主题设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 更新字体大小
  const handleFontSizeChange = async (newSize: 'small' | 'medium' | 'large') => {
    setFontSize(newSize);
    const success = await updateConfig({ fontSize: newSize });
    
    if (success) {
      toast({
        title: "字体大小已更新",
        description: `已切换到${newSize === 'small' ? '小' : newSize === 'medium' ? '中' : '大'}号字体`,
      });
    } else {
      toast({
        title: "更新失败",
        description: "字体大小设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  // 更新语言
  const handleLanguageChange = async (newLanguage: 'zh-CN' | 'en-US') => {
    setLanguage(newLanguage);
    const success = await updateConfig({ language: newLanguage });
    
    if (success) {
      toast({
        title: "语言已更新",
        description: `已切换到${newLanguage === 'zh-CN' ? '简体中文' : '英文'}`,
      });
      
      // 提示需要重启应用以完全应用语言更改
      if (newLanguage !== config.language) {
        toast({
          title: "需要重启应用",
          description: "请重启应用以完全应用语言更改",
          variant: "default",
        });
      }
    } else {
      toast({
        title: "更新失败",
        description: "语言设置更新失败，请重试",
        variant: "destructive",
      });
    }
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Palette className="h-5 w-5" />
          <span>外观设置</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* 主题设置 */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">主题</h3>
              <p className="text-sm text-gray-600">
                选择应用的外观主题
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4">
            <Button 
              variant={theme === 'light' ? "default" : "outline"} 
              className="flex flex-col items-center justify-center h-24 w-full"
              onClick={() => handleThemeChange('light')}
            >
              <Sun className="h-8 w-8 mb-2" />
              <span>浅色主题</span>
            </Button>
            
            <Button 
              variant={theme === 'dark' ? "default" : "outline"} 
              className="flex flex-col items-center justify-center h-24 w-full"
              onClick={() => handleThemeChange('dark')}
            >
              <Moon className="h-8 w-8 mb-2" />
              <span>深色主题</span>
            </Button>
            
            <Button 
              variant={theme === 'system' ? "default" : "outline"} 
              className="flex flex-col items-center justify-center h-24 w-full"
              onClick={() => handleThemeChange('system')}
            >
              <Monitor className="h-8 w-8 mb-2" />
              <span>跟随系统</span>
            </Button>
          </div>
        </div>
        
        {/* 字体大小设置 */}
        <div className="space-y-4">
          <div>
            <h3 className="font-medium">字体大小</h3>
            <p className="text-sm text-gray-600">
              调整应用中文字的大小
            </p>
          </div>
          
          <div className="flex space-x-4">
            <Button 
              variant={fontSize === 'small' ? "default" : "outline"} 
              size="sm"
              onClick={() => handleFontSizeChange('small')}
            >
              <Type className="h-4 w-4 mr-2" />
              小
            </Button>
            
            <Button 
              variant={fontSize === 'medium' ? "default" : "outline"} 
              size="sm"
              onClick={() => handleFontSizeChange('medium')}
            >
              <Type className="h-5 w-5 mr-2" />
              中
            </Button>
            
            <Button 
              variant={fontSize === 'large' ? "default" : "outline"} 
              size="sm"
              onClick={() => handleFontSizeChange('large')}
            >
              <Type className="h-6 w-6 mr-2" />
              大
            </Button>
          </div>
        </div>
        
        {/* 语言设置 */}
        <div className="space-y-4">
          <div>
            <h3 className="font-medium">语言</h3>
            <p className="text-sm text-gray-600">
              选择应用界面语言
            </p>
          </div>
          
          <div className="flex space-x-4">
            <Button 
              variant={language === 'zh-CN' ? "default" : "outline"} 
              size="sm"
              onClick={() => handleLanguageChange('zh-CN')}
            >
              简体中文
            </Button>
            
            <Button 
              variant={language === 'en-US' ? "default" : "outline"} 
              size="sm"
              onClick={() => handleLanguageChange('en-US')}
            >
              English
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}