import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Calendar, CheckSquare, BarChart3, Settings, Brain, List, Database, HelpCircle, Menu, X, Search, Tag, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTaskStore } from '@/store/useTaskStore';
import { UserGuide, QuickStartTip } from '@/components/common/UserGuide';
import { ShortcutHelp } from '@/components/common/ShortcutHelp';
import { useKeyboardShortcuts, getDefaultShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useResponsive } from '@/hooks/useResponsive';
import { Button } from '@/components/ui/button';
import ErrorBoundary from '@/components/common/ErrorBoundary';

// 在开发环境中导入调试工具
if (import.meta.env.DEV) {
  import('@/debug/TaskChartDebug');
  import('@/debug/TaskChartTest');
}

// 懒加载组件
const Dashboard = lazy(() => import('@/components/Dashboard'));
const CalendarView = lazy(() => import('@/components/CalendarView'));
const TaskDetail = lazy(() => import('@/components/TaskDetail'));
const IntegratedTaskManager = lazy(() => import('@/components/IntegratedTaskManager.tsx'));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('@/components/Settings'));
const AIAssistant = lazy(() => import('@/components/ai/AIAssistant'));
const DatabaseTest = lazy(() => import('@/components/__tests__/DatabaseTest'));
const TestRunner = lazy(() => import('@/components/__tests__/TestRunner'));

// 加载指示器组件
import LoadingSpinner from '@/components/common/LoadingSpinner';

type Page = 'dashboard' | 'calendar' | 'task-manager' | 'data-analytics' | 'ai-assistant' | 'settings' | 'tasks' | 'db-test' | 'test-runner';

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [showUserGuide, setShowUserGuide] = useState(false);
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { fetchTasks } = useTaskStore();
  const { isMobile, isTablet } = useResponsive();

  // 初始化时获取任务数据
  useEffect(() => {
    console.log('App 组件初始化，开始获取任务数据...');
    
    // 将store暴露到全局对象，方便调试
    (window as any).useTaskStore = useTaskStore;
    
    // 检查store状态
    const state = useTaskStore.getState();
    console.log('Store 状态检查:', {
      isInitialized: state.isInitialized,
      hasPendingOperations: state.pendingOperations instanceof Map,
      hasFilteredCache: state.filteredTasksCache instanceof Map,
      hasSearchCache: state.searchCache instanceof Map,
      tasksCount: state.tasks.length
    });
    
    fetchTasks().catch(error => {
      console.error('初始化获取任务失败:', error);
    });
  }, [fetchTasks]);

  // 移动端自动收起侧边栏
  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    } else {
      setSidebarOpen(true);
    }
  }, [isMobile]);

  // 监听来自AI助手的导航事件
  useEffect(() => {
    const handleNavigateToSettings = () => {
      setCurrentPage('settings');
    };

    window.addEventListener('navigate-to-settings', handleNavigateToSettings);
    
    return () => {
      window.removeEventListener('navigate-to-settings', handleNavigateToSettings);
    };
  }, []);

  // 快捷键配置
  const shortcuts = getDefaultShortcuts({
    goToDashboard: () => setCurrentPage('dashboard'),
    goToCalendar: () => setCurrentPage('calendar'),
    goToTaskList: () => setCurrentPage('task-manager'),
    goToTasks: () => setCurrentPage('task-manager'),
    goToAIAssistant: () => setCurrentPage('ai-assistant'),
    goToAnalytics: () => setCurrentPage('data-analytics'),
    goToSettings: () => setCurrentPage('settings'),
    showHelp: () => setShowShortcutHelp(true),
  });

  // 启用快捷键
  useKeyboardShortcuts(shortcuts);

  const handleGuideComplete = () => {
    localStorage.setItem('cognical-guide-completed', 'true');
  };

  // 环境检测 - 开发工具仅在开发环境显示
  const isDevelopment = import.meta.env.DEV;
  
  const navigation = [
    { id: 'dashboard', name: '仪表板', icon: Brain, guide: 'dashboard' },
    { id: 'calendar', name: '日程视图', icon: Calendar, guide: 'calendar' },
    { id: 'task-manager', name: '任务管理', icon: List, guide: 'task-manager' },
    { id: 'data-analytics', name: '数据分析', icon: TrendingUp, guide: 'data-analytics' },
    { id: 'ai-assistant', name: 'AI助手', icon: Brain, guide: 'ai-assistant' },
    { id: 'settings', name: '设置', icon: Settings, guide: 'settings' },
    // 开发工具 - 仅开发环境显示
    ...(isDevelopment ? [
      { id: 'db-test', name: '数据库测试', icon: Database },
      { id: 'test-runner', name: '测试运行器', icon: CheckSquare },
    ] : []),
  ];

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard 
          onTaskSelect={(taskId) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
          onNavigate={(page) => {
            setCurrentPage(page as Page);
          }}
        />;
      case 'calendar':
        return <CalendarView onTaskSelect={(taskId) => {
          setSelectedTaskId(taskId);
          setCurrentPage('tasks');
        }} />;
      case 'task-manager':
        return <IntegratedTaskManager 
          onTaskSelect={(taskId: number) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
          onTaskEdit={(taskId: number) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
        />;
      case 'tasks':
        return <TaskDetail 
          taskId={selectedTaskId} 
          onBack={() => setCurrentPage('task-manager')}
        />;
      case 'data-analytics':
        return <AnalyticsPage />;
      case 'ai-assistant':
        return <AIAssistant />;
      case 'settings':
        return <SettingsPage />;
      case 'db-test':
        return <DatabaseTest />;
      case 'test-runner':
        return <TestRunner />;
      default:
        return <Dashboard 
          onTaskSelect={(taskId) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
          onNavigate={(page) => {
            setCurrentPage(page as Page);
          }}
        />;
    }
  };

  return (
    <ErrorBoundary>
      <div className="flex h-screen bg-gray-50">
      {/* 移动端遮罩层 */}
      {isMobile && sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* 侧边栏 */}
      <div className={cn(
        "bg-white shadow-lg transition-all duration-300 z-30",
        isMobile ? "fixed inset-y-0 left-0" : "relative",
        isMobile && !sidebarOpen ? "-translate-x-full" : "translate-x-0",
        isMobile ? "w-64" : sidebarOpen ? "w-64" : "w-16"
      )}>
        <div className="p-6">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            {(sidebarOpen || !isMobile) && (
              <div>
                <h1 className="text-xl font-bold text-gray-900">CogniCal</h1>
                <p className="text-sm text-gray-500">智能日程助手</p>
              </div>
            )}
          </div>
        </div>

        <nav className="mt-6">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentPage(item.id as Page);
                  if (isMobile) setSidebarOpen(false);
                }}
                data-guide={item.guide}
                className={cn(
                  'w-full flex items-center px-6 py-3 text-left text-sm font-medium transition-colors',
                  currentPage === item.id
                    ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-600'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                )}
                title={!sidebarOpen && !isMobile ? item.name : undefined}
              >
                <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                {(sidebarOpen || isMobile) && item.name}
              </button>
            );
          })}
        </nav>

        {(sidebarOpen || isMobile) && (
          <div className="absolute bottom-0 left-0 right-0 p-6 border-t">
            <div className="flex items-center justify-between">
              <div className="text-xs text-gray-500">版本 0.1.1</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowShortcutHelp(true)}
                className="h-6 w-6 p-0"
                title="快捷键帮助"
              >
                <HelpCircle className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 主内容区域 */}
      <div className="flex-1 overflow-hidden">
        {/* 顶部工具栏（移动端） */}
        {isMobile && (
          <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="h-8 w-8 p-0"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            <h2 className="font-semibold text-gray-900">
              {navigation.find(nav => nav.id === currentPage)?.name || '仪表板'}
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowShortcutHelp(true)}
              className="h-8 w-8 p-0"
            >
              <HelpCircle className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className={cn(
          "h-full overflow-y-auto",
          isMobile ? "h-[calc(100vh-60px)]" : "h-full"
        )}>
          <Suspense fallback={<LoadingSpinner />}>
            {renderPage()}
          </Suspense>
        </div>
      </div>

      {/* 用户引导和帮助组件 */}
      <UserGuide
        isOpen={showUserGuide}
        onClose={() => setShowUserGuide(false)}
        onComplete={handleGuideComplete}
      />
      
      <ShortcutHelp
        isOpen={showShortcutHelp}
        onClose={() => setShowShortcutHelp(false)}
        shortcuts={shortcuts}
      />

      <QuickStartTip onStartGuide={() => setShowUserGuide(true)} />
      </div>
    </ErrorBoundary>
  );
}

export default App;