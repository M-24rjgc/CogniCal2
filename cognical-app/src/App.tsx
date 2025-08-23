import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Calendar, CheckSquare, BarChart3, Settings, Brain, List, Database, HelpCircle, Menu, X, Search, Tag, TrendingUp } from 'lucide-react';
import { cn } from './lib/utils';
import { useTaskStore } from './store/useTaskStore';
import { UserGuide, QuickStartTip } from './components/UserGuide';
import { ShortcutHelp } from './components/ShortcutHelp';
import { useKeyboardShortcuts, getDefaultShortcuts } from './hooks/useKeyboardShortcuts';
import { useResponsive } from './hooks/useResponsive';
import { Button } from './components/ui/button';

// 懒加载组件
const Dashboard = lazy(() => import('./components/Dashboard'));
const CalendarView = lazy(() => import('./components/CalendarView'));
const TaskDetail = lazy(() => import('./components/TaskDetail'));
const TaskList = lazy(() => import('./components/TaskList'));
// const SearchPage = lazy(() => import('./pages/SearchPage'));
// const TagCategoryPage = lazy(() => import('./pages/TagCategoryPage'));
// 临时的简化组件
const SearchPage = ({ onTaskSelect, onTaskEdit }: any) => (
  <div className="p-6">
    <h1 className="text-2xl font-bold text-gray-900">任务搜索</h1>
    <p className="text-gray-600">搜索功能正在开发中...</p>
  </div>
);
const TagCategoryPage = ({ onTagSelect, onCategorySelect, onTasksFilter }: any) => (
  <div className="p-6">
    <h1 className="text-2xl font-bold text-gray-900">标签与分类</h1>
    <p className="text-gray-600">标签管理功能正在开发中...</p>
  </div>
);
const StatisticsPage = lazy(() => import('./pages/StatisticsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./components/Settings'));
const Analytics = lazy(() => import('./components/Analytics'));
const DatabaseTest = lazy(() => import('./components/DatabaseTest'));
const TestRunner = lazy(() => import('./components/TestRunner'));
const AIAssistant = lazy(() => import('./components/AIAssistant'));

// 导入优化的加载组件
import LoadingSpinner from './components/LoadingSpinner';

type Page = 'dashboard' | 'calendar' | 'tasks' | 'task-list' | 'search' | 'tags' | 'statistics' | 'data-analytics' | 'settings' | 'analytics' | 'ai-assistant' | 'db-test' | 'test-runner';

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
    fetchTasks();
  }, [fetchTasks]);

  // 移动端自动收起侧边栏
  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    } else {
      setSidebarOpen(true);
    }
  }, [isMobile]);

  // 快捷键配置
  const shortcuts = getDefaultShortcuts({
    goToDashboard: () => setCurrentPage('dashboard'),
    goToCalendar: () => setCurrentPage('calendar'),
    goToTaskList: () => setCurrentPage('task-list'),
    goToTasks: () => setCurrentPage('tasks'),
    goToAIAssistant: () => setCurrentPage('ai-assistant'),
    goToAnalytics: () => setCurrentPage('analytics'),
    goToSettings: () => setCurrentPage('settings'),
    showHelp: () => setShowShortcutHelp(true),
  });

  // 启用快捷键
  useKeyboardShortcuts(shortcuts);

  const handleGuideComplete = () => {
    localStorage.setItem('cognical-guide-completed', 'true');
  };

  const navigation = [
    { id: 'dashboard', name: '仪表板', icon: Brain, guide: 'dashboard' },
    { id: 'calendar', name: '日程视图', icon: Calendar, guide: 'calendar' },
    { id: 'task-list', name: '任务列表', icon: List },
    { id: 'search', name: '搜索任务', icon: Search, guide: 'search' },
    { id: 'tags', name: '标签分类', icon: Tag, guide: 'tags' },
    { id: 'statistics', name: '数据统计', icon: BarChart3, guide: 'statistics' },
    { id: 'data-analytics', name: '数据分析', icon: TrendingUp, guide: 'data-analytics' },
    { id: 'tasks', name: '任务详情', icon: CheckSquare },
    { id: 'ai-assistant', name: 'AI助手', icon: Brain, guide: 'ai-assistant' },
    { id: 'analytics', name: '统计分析', icon: BarChart3, guide: 'analytics' },
    { id: 'settings', name: '设置', icon: Settings, guide: 'settings' },
    { id: 'db-test', name: '数据库测试', icon: Database },
    { id: 'test-runner', name: '测试运行器', icon: CheckSquare },
  ];

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard onTaskSelect={(taskId) => {
          console.log('Dashboard 任务选择，任务ID:', taskId);
          setSelectedTaskId(taskId);
          setCurrentPage('tasks');
        }} />;
      case 'calendar':
        return <CalendarView onTaskSelect={(taskId) => {
          console.log('CalendarView 任务选择，任务ID:', taskId);
          setSelectedTaskId(taskId);
          setCurrentPage('tasks');
        }} />;
      case 'task-list':
        return <TaskList 
          onTaskSelect={(taskId) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
          onTaskEdit={(taskId: number) => {
            console.log('TaskList onTaskEdit 被调用，任务ID:', taskId);
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
        />;
      case 'search':
        return <SearchPage
          onTaskSelect={(taskId: number) => {
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
          onTaskEdit={(taskId: number) => {
            console.log('SearchPage onTaskEdit 被调用，任务ID:', taskId);
            setSelectedTaskId(taskId);
            setCurrentPage('tasks');
          }}
        />;
      case 'tags':
        return <TagCategoryPage
          onTagSelect={(tag: any) => {
            console.log('标签被选中:', tag.name);
            // 可以在这里处理标签选中后的操作
          }}
          onCategorySelect={(category: any) => {
            console.log('分类被选中:', category.name);
            // 可以在这里处理分类选中后的操作
          }}
          onTasksFilter={(filterType: string, filterId: string) => {
            console.log(`根据${filterType === 'tag' ? '标签' : '分类'}过滤任务:`, filterId);
            // 可以在这里处理过滤操作，跳转到搜索页面并应用过滤条件
            setCurrentPage('search');
          }}
        />;
      case 'tasks':
        return <TaskDetail 
          taskId={selectedTaskId} 
          onBack={() => setCurrentPage('task-list')}
        />;
      case 'statistics':
        return <StatisticsPage />;
      case 'data-analytics':
        return <AnalyticsPage />;
      case 'analytics':
        return <Analytics />;
      case 'ai-assistant':
        return <AIAssistant />;
      case 'settings':
        return <SettingsPage />;
      case 'db-test':
        return <DatabaseTest />;
      case 'test-runner':
        return <TestRunner />;
      default:
        return <Dashboard onTaskSelect={(taskId) => {
          console.log('Dashboard 默认任务选择，任务ID:', taskId);
          setSelectedTaskId(taskId);
          setCurrentPage('tasks');
        }} />;
    }
  };

  return (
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
              <div className="text-xs text-gray-500">版本 0.1.0</div>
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
  );
}

export default App;