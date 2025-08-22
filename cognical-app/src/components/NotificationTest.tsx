import React, { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { tauriNotificationService } from "../lib/notifications/TauriNotificationService";
import { AlertCircle, Info } from "lucide-react";
import { environmentService } from "../lib/environment/EnvironmentService";
import { debugTauriEnvironment } from "../lib/utils/tauri-debug";

// 添加Tauri全局类型声明
declare global {
  interface Window {
    __TAURI__?: {
      core?: any;
      [key: string]: any;
    };
  }
}

export const NotificationTest: React.FC = () => {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<string>("unknown");
  const notificationService = tauriNotificationService; // 使用导出的单例实例

  useEffect(() => {
    // 初始化时检查权限状态
    checkPermissionStatus();
  }, []);

  const addTestResult = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestResults((prev) => [...prev, `[${timestamp}] ${message}`]);
  };

  const checkPermissionStatus = async () => {
    try {
      const granted = await notificationService.checkPermissionStatus();
      setPermissionStatus(granted ? "granted" : "denied");
      addTestResult(`权限状态检查: ${granted ? "granted" : "denied"}`);
    } catch (error) {
      addTestResult(`权限状态检查失败: ${error}`);
    }
  };

  const testBrowserNotification = async () => {
    setIsLoading(true);
    addTestResult("开始测试浏览器通知...");

    try {
      // 先检查浏览器支持
      if (!("Notification" in window)) {
        addTestResult("❌ 浏览器不支持通知API");
        return;
      }

      // 检查当前权限状态
      addTestResult(`当前权限状态: ${Notification.permission}`);

      // 请求权限
      if (Notification.permission === "default") {
        addTestResult("正在请求通知权限...");
        const permission = await Notification.requestPermission();
        addTestResult(`权限请求结果: ${permission}`);
        setPermissionStatus(permission);

        // 更新权限状态
        await checkPermissionStatus();
      }

      // 发送测试通知
      if (Notification.permission === "granted") {
        addTestResult("正在发送浏览器通知...");
        const success = await notificationService.sendImmediateNotification(
          "🎉 CogniCal 测试通知",
          "浏览器通知功能正常工作！",
          "medium"
        );

        if (success) {
          addTestResult("✅ 浏览器通知发送成功");
        } else {
          addTestResult("❌ 浏览器通知发送失败");
        }
      } else {
        addTestResult(`❌ 通知权限被拒绝 (${Notification.permission})`);
      }
    } catch (error) {
      addTestResult(`❌ 浏览器通知测试失败: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  const testTauriNotification = async () => {
    setIsLoading(true);
    addTestResult("开始测试 Tauri 通知...");

    try {
      // 检查是否在 Tauri 环境
      if (!environmentService.isTauriEnvironment()) {
        addTestResult("❌ 当前不在 Tauri 环境中，无法测试 Tauri 通知");
        addTestResult("💡 提示: 请在 Tauri 桌面应用中测试此功能");
        return;
      }

      addTestResult("✅ 确认在 Tauri 环境中");

      // 发送 Tauri 通知
      addTestResult("正在发送 Tauri 通知...");
      const success = await notificationService.sendImmediateNotification(
        "🚀 CogniCal Tauri 通知",
        "Tauri 桌面通知功能正常工作！",
        "medium"
      );

      if (success) {
        addTestResult("✅ Tauri 通知发送成功");
      } else {
        addTestResult("❌ Tauri 通知发送失败");
      }
    } catch (error) {
      addTestResult(`❌ Tauri 通知测试失败: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  const requestPermission = async () => {
    setIsLoading(true);
    addTestResult("正在请求通知权限...");

    try {
      const granted = await notificationService.requestPermission();
      if (granted) {
        addTestResult("✅ 通知权限授予成功");
        setPermissionStatus("granted");
      } else {
        addTestResult("❌ 通知权限被拒绝");
        setPermissionStatus("denied");
      }
    } catch (error) {
      addTestResult(`❌ 权限请求失败: ${error}`);
    } finally {
      setIsLoading(false);
    }
  };

  const clearResults = () => {
    setTestResults([]);
  };

  const getPermissionStatusColor = (status: string) => {
    switch (status) {
      case "granted":
        return "text-green-600";
      case "denied":
        return "text-red-600";
      case "default":
        return "text-yellow-600";
      default:
        return "text-gray-600";
    }
  };

  // 渲染权限被拒绝时的帮助信息
  const renderPermissionHelp = () => {
    if (permissionStatus !== "denied") return null;

    return (
      <div className="mt-4 p-4 border border-red-200 bg-red-50 rounded-lg">
        <div className="flex items-start">
          <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 mr-2" />
          <div>
            <h4 className="font-medium text-red-800">通知权限已被拒绝</h4>
            <p className="text-sm text-red-700 mt-1">
              您的浏览器已拒绝通知权限，需要在浏览器设置中手动启用。
            </p>
            <div className="mt-3">
              <h5 className="text-sm font-medium text-red-800">
                如何启用通知权限:
              </h5>
              <ul className="mt-1 text-xs text-red-700 space-y-1">
                <li>
                  • <strong>Chrome:</strong> 点击地址栏左侧的锁图标 → 网站设置 →
                  通知 → 允许
                </li>
                <li>
                  • <strong>Firefox:</strong> 点击地址栏左侧的锁图标 → 连接安全
                  → 更多信息 → 权限 → 通知 → 允许
                </li>
                <li>
                  • <strong>Edge:</strong> 点击地址栏右侧的锁图标 → 网站权限 →
                  通知 → 允许
                </li>
                <li>
                  • <strong>Safari:</strong> Safari菜单 → 偏好设置 → 网站 → 通知
                  → 找到本网站并允许
                </li>
              </ul>
            </div>
            <p className="text-xs text-red-700 mt-3">
              修改权限后，请刷新页面并重新测试通知功能。
            </p>
          </div>
        </div>
      </div>
    );
  };

  // 环境检测状态
  const [envInfo, setEnvInfo] = React.useState<any>(null);

  // 检测Tauri环境
  React.useEffect(() => {
    const checkEnvironment = async () => {
      // 获取初始环境信息
      let info = environmentService.getEnvironmentInfo();
      
      // 如果初始检测没有发现Tauri环境，尝试异步检测
      if (!info.isTauri) {
        addTestResult(`ℹ️ 初始检测: 浏览器环境`);
        addTestResult(`🔍 尝试异步检测Tauri环境...`);
        
        const isTauriAsync = await environmentService.detectTauriEnvironmentAsync();
        if (isTauriAsync) {
          addTestResult(`✅ 异步检测成功: 确认为Tauri环境`);
          info = environmentService.getEnvironmentInfo(); // 重新获取更新后的信息
        } else {
          addTestResult(`ℹ️ 异步检测结果: 确认为浏览器环境`);
        }
      } else {
        addTestResult(`✅ 初始检测: Tauri环境`);
      }
      
      // 检测通知插件（异步）
      const hasNotif = await environmentService.detectNotificationPluginAsync();
      const refreshed = environmentService.refreshEnvironmentInfo();
      setEnvInfo(refreshed);
      addTestResult(`🔔 通知插件检测: ${hasNotif ? '可用' : '不可用'}`);
    };
    
    checkEnvironment();
  }, []);

  // 渲染浏览器环境提示
  const renderEnvironmentInfo = () => {
    if (!envInfo) {
      return (
        <div className="mt-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-start">
            <Info className="h-4 w-4 text-gray-500 mt-0.5 mr-2" />
            <div>
              <h4 className="text-sm font-medium text-gray-800">
                检测环境中...
              </h4>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <div className="flex items-start">
          <Info className="h-4 w-4 text-blue-500 mt-0.5 mr-2" />
          <div>
            <h4 className="text-sm font-medium text-blue-800">
              当前环境: {envInfo.isTauri ? "Tauri 桌面应用" : "网页浏览器"}
            </h4>
            <p className="text-xs text-blue-700 mt-1">
              {envInfo.isTauri
                ? "您正在使用 Tauri 桌面应用，可以测试所有通知功能。"
                : "您正在使用网页浏览器，只能测试浏览器通知功能。"}
            </p>
            <details className="mt-2">
              <summary className="text-xs cursor-pointer text-blue-600">
                环境详情
              </summary>
              <div className="mt-1 text-xs text-blue-600 font-mono">
                <div>SQLite支持: {envInfo.canUseSQLite ? "Yes" : "No"}</div>
                <div>
                  通知支持: {envInfo.canUseNotifications ? "Yes" : "No"}
                </div>
                <div>开发模式: {envInfo.isDevMode ? "Yes" : "No"}</div>
                <div>
                  Tauri Core: {envInfo.tauriDetails.hasCore ? "Yes" : "No"}
                </div>
                <div>
                  Tauri Invoke: {envInfo.tauriDetails.hasInvoke ? "Yes" : "No"}
                </div>
                <div>
                  SQL Plugin: {envInfo.tauriDetails.hasSQLPlugin ? "Yes" : "No"}
                </div>
                <div>
                  Notification Plugin:{" "}
                  {envInfo.tauriDetails.hasNotificationPlugin ? "Yes" : "No"}
                </div>
              </div>
            </details>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold mb-4">🔔 通知功能测试</h3>

      {/* 环境信息 */}
      {renderEnvironmentInfo()}

      {/* 权限状态显示 */}
      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">当前权限状态:</span>
          <span
            className={`text-sm font-bold ${getPermissionStatusColor(
              permissionStatus
            )}`}
          >
            {permissionStatus.toUpperCase()}
          </span>
        </div>
      </div>

      {/* 权限被拒绝时的帮助信息 */}
      {renderPermissionHelp()}

      {/* 测试按钮 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <Button
          onClick={testBrowserNotification}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? "测试中..." : "🌐 测试浏览器通知"}
        </Button>

        <Button
          onClick={testTauriNotification}
          disabled={isLoading}
          variant="outline"
          className="w-full"
        >
          {isLoading ? "测试中..." : "🚀 测试 Tauri 通知"}
        </Button>

        <Button
          onClick={requestPermission}
          disabled={isLoading}
          variant="secondary"
          className="w-full"
        >
          {isLoading ? "请求中..." : "🔐 请求通知权限"}
        </Button>

        <Button
          onClick={clearResults}
          disabled={isLoading}
          variant="destructive"
          className="w-full"
        >
          🗑️ 清空日志
        </Button>
      </div>

      {/* 调试按钮 */}
      <div className="mt-4">
        <Button
          onClick={async () => {
            addTestResult('🔍 开始详细环境调试...');
            const debugInfo = await debugTauriEnvironment();
            addTestResult(`全局对象存在: ${debugInfo.hasGlobals}`);
            addTestResult(`API调用成功: ${debugInfo.apiWorking}`);
            addTestResult(`用户代理: ${debugInfo.userAgent}`);
            
            // 强制刷新环境信息
            const newInfo = environmentService.refreshEnvironmentInfo();
            setEnvInfo(newInfo);
            addTestResult(`刷新后环境检测: ${newInfo.isTauri ? 'Tauri' : '浏览器'}`);
          }}
          disabled={isLoading}
          variant="secondary"
          className="w-full"
        >
          🔧 调试环境检测
        </Button>
      </div>

      {/* 测试结果显示 */}
      {testResults.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium mb-2">测试日志:</h4>
          <div className="bg-black text-green-400 p-3 rounded-lg text-xs font-mono max-h-48 overflow-y-auto">
            {testResults.map((result, index) => (
              <div key={index} className="mb-1">
                {result}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="mt-4 p-3 bg-gray-100 rounded-lg text-sm text-gray-800">
        <h4 className="font-medium mb-1">💡 使用说明:</h4>
        <ul className="text-xs space-y-1">
          <li>• 浏览器通知: 在网页环境中测试，需要用户授权</li>
          <li>• Tauri 通知: 仅在桌面应用中可用，提供原生体验</li>
          <li>• 首次使用需要点击"请求通知权限"按钮</li>
          <li>• 如果权限被拒绝，请在浏览器设置中手动启用</li>
        </ul>
      </div>
    </Card>
  );
};

export default NotificationTest;
