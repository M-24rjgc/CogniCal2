import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { X, ChevronLeft, ChevronRight, Play, CheckCircle } from 'lucide-react';

interface GuideStep {
  id: string;
  title: string;
  description: string;
  target?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  action?: string;
}

const guideSteps: GuideStep[] = [
  {
    id: 'welcome',
    title: '欢迎使用 CogniCal！',
    description: '这是一款智能日程助手，让我们快速了解主要功能。',
    action: '开始导览'
  },
  {
    id: 'dashboard',
    title: '仪表板',
    description: '这里显示您的任务概览、今日计划和快速统计信息。',
    target: '[data-guide="dashboard"]',
    position: 'right'
  },
  {
    id: 'ai-assistant',
    title: 'AI智能助手',
    description: '使用AI分析任务、获取智能建议和工作负载分析。',
    target: '[data-guide="ai-assistant"]',
    position: 'right'
  },
  {
    id: 'calendar',
    title: '日程视图',
    description: '以日历形式查看和管理您的任务安排。',
    target: '[data-guide="calendar"]',
    position: 'right'
  },
  {
    id: 'analytics',
    title: '统计分析',
    description: '查看详细的数据分析和生产力趋势。',
    target: '[data-guide="analytics"]',
    position: 'right'
  },
  {
    id: 'settings',
    title: '设置',
    description: '个性化配置通知、外观和其他偏好设置。',
    target: '[data-guide="settings"]',
    position: 'right'
  },
  {
    id: 'complete',
    title: '导览完成！',
    description: '您已经了解了所有主要功能。现在可以开始使用 CogniCal 管理您的日程了！',
    action: '开始使用'
  }
];

interface UserGuideProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export const UserGuide: React.FC<UserGuideProps> = ({ isOpen, onClose, onComplete }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      setCurrentStep(0);
    }
  }, [isOpen]);

  const currentGuideStep = guideSteps[currentStep];

  const handleNext = () => {
    if (currentStep < guideSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = () => {
    setIsVisible(false);
    onComplete();
    onClose();
  };

  const handleSkip = () => {
    setIsVisible(false);
    onClose();
  };

  if (!isOpen || !isVisible) return null;

  return (
    <>
      {/* 遮罩层 */}
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40" />
      
      {/* 引导卡片 */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-white shadow-2xl">
          <CardHeader className="relative">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs">
                {currentStep + 1} / {guideSteps.length}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSkip}
                className="h-6 w-6 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardTitle className="text-lg">{currentGuideStep.title}</CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <CardDescription className="text-sm leading-relaxed">
              {currentGuideStep.description}
            </CardDescription>

            {/* 进度条 */}
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentStep + 1) / guideSteps.length) * 100}%` }}
              />
            </div>

            {/* 导航按钮 */}
            <div className="flex justify-between items-center pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevious}
                disabled={currentStep === 0}
                className="flex items-center gap-1"
              >
                <ChevronLeft className="h-4 w-4" />
                上一步
              </Button>

              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSkip}
                >
                  跳过导览
                </Button>
                
                <Button
                  onClick={handleNext}
                  size="sm"
                  className="flex items-center gap-1"
                >
                  {currentStep === guideSteps.length - 1 ? (
                    <>
                      <CheckCircle className="h-4 w-4" />
                      {currentGuideStep.action || '完成'}
                    </>
                  ) : (
                    <>
                      {currentGuideStep.action || '下一步'}
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

// 快速入门提示组件
export const QuickStartTip: React.FC<{ onStartGuide: () => void }> = ({ onStartGuide }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // 检查是否是首次使用
    const hasSeenGuide = localStorage.getItem('cognical-guide-completed');
    if (!hasSeenGuide) {
      setTimeout(() => setIsVisible(true), 1000);
    }
  }, []);

  const handleStartGuide = () => {
    setIsVisible(false);
    onStartGuide();
  };

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem('cognical-guide-completed', 'true');
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-30">
      <Card className="w-80 bg-blue-50 border-blue-200 shadow-lg">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Play className="h-4 w-4 text-blue-600" />
              首次使用？
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <CardDescription className="text-xs">
            让我们快速了解 CogniCal 的主要功能，只需要2分钟！
          </CardDescription>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleStartGuide}
              className="flex-1"
            >
              开始导览
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDismiss}
            >
              稍后
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};