import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { initDatabase } from './lib/db/initDatabase'
import { initTaskStore } from './store/useTaskStore'
import { Toaster } from './components/ui/toaster'
import { configService } from './lib/config/ConfigService'
import { serviceLocator } from './lib/services/ServiceLocator'
import { registerAllServices, validateServiceRegistry } from './lib/services/ServiceRegistry'
import { runEnvironmentDetectionTest } from './lib/testing/EnvironmentDetectionTest';
import { runImprovedCoreFunctionalityTests } from './lib/testing/ImprovedCoreFunctionalityTestSuite';
// 导入统一错误处理系统
import { GlobalErrorBoundary } from './lib/error/GlobalErrorBoundary';
import { unifiedErrorHandler } from './lib/error/UnifiedErrorHandler';

// 首先注册所有服务
registerAllServices();

// 验证服务注册
if (!validateServiceRegistry()) {
  console.error('服务注册验证失败，应用可能无法正常工作');
}

// 初始化应用
const logger = serviceLocator.getLogger('App');

async function initApp() {
  try {
    // 初始化统一错误处理系统
    unifiedErrorHandler.updateConfig({
      enableToast: true,
      enableRetry: true,
      reportToServer: false,
      maxErrorHistory: 100,
      enableConsoleLog: true
    });
    
    // 设置全局错误处理器
    window.addEventListener('error', (event) => {
      unifiedErrorHandler.handleError(event.error, {
        component: 'Global',
        action: 'WindowError',
        additionalContext: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        }
      });
    });

    // 设置未捕获的Promise拒绝处理器
    window.addEventListener('unhandledrejection', (event) => {
      unifiedErrorHandler.handleError(event.reason, {
        component: 'Global',
        action: 'UnhandledPromiseRejection'
      });
      // 阻止默认的控制台错误输出（在生产环境中）
      if (process.env.NODE_ENV === 'production') {
        event.preventDefault();
      }
    });
    
    // 输出详细的环境检测信息
    const env = serviceLocator.getEnvironment();
    // 输出详细的环境检测信息
    const envInfo = env.getEnvironmentInfo();
    logger.info('CogniCal 环境检测信息', {
      action: 'initialize',
      metadata: {
        environmentType: env.getEnvironmentDescription(),
        envInfo
      }
    });
    
    // 初始化配置服务
    await configService.init()
    
    // 如果在Tauri环境中，初始化数据库
    if (env.canUseSQLite()) {
      logger.info('检测到Tauri环境，初始化SQLite数据库', { action: 'initialize' });
      await initDatabase()
    } else {
      logger.info('检测到浏览器环境，使用localStorage存储', { action: 'initialize' });
    }

    // 初始化任务存储
    await initTaskStore()

    // 渲染应用
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <GlobalErrorBoundary>
          <App />
          <Toaster />
        </GlobalErrorBoundary>
      </React.StrictMode>,
    )
    
    logger.info('CogniCal 应用初始化完成', { action: 'initialize' });
    
    // 开发模式下的测试函数已加载到全局作用域
    // 可在控制台手动运行：
    // - runEnvironmentDetectionTest() - 运行环境检测测试
    // - runImprovedCoreFunctionalityTests() - 运行改进的核心功能测试
  } catch (error) {
    logger.error('应用初始化失败', error, { action: 'initialize' })
    
    // 显示错误信息
    const rootElement = document.getElementById('root')
    if (rootElement) {
      rootElement.innerHTML = `
        <div style="padding: 20px; color: #721c24; background-color: #f8d7da; border: 1px solid #f5c6cb; border-radius: 4px;">
          <h3>应用初始化失败</h3>
          <p>很抱歉，应用初始化过程中遇到了问题。请尝试刷新页面或重启应用。</p>
          <p>错误详情: ${error instanceof Error ? error.message : String(error)}</p>
          <button onclick="location.reload()" style="padding: 8px 16px; background-color: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer;">
            刷新页面
          </button>
        </div>
      `
    }
  }
}

// 启动应用
initApp()


