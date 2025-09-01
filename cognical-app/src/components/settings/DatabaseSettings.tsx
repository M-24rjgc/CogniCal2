import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Database, Save, Trash2, RefreshCw, Download, Upload, AlertCircle } from 'lucide-react';
import { databaseService } from '../../lib/db/DatabaseService';
import { canUseSQLite } from '../../lib/db/initDatabase';
import { useTaskStore } from '../../store/useTaskStore';
import { toast } from '@/components/ui/use-toast';
import { useConfig } from '../../hooks/useConfig';
import { showConfirmDialog } from '../../lib/dialog/ConfirmationDialog';

export const DatabaseSettings: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { fetchTasks } = useTaskStore();
  const { config, updateConfig } = useConfig();
  const useSQLite = canUseSQLite();

  // 导出数据
  const handleExportData = async () => {
    setIsLoading(true);
    
    try {
      if (useSQLite) {
        // 从SQLite导出数据
        const tasks = await databaseService.getAllTasks();
        const dataBlob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        // 创建下载链接
        const a = document.createElement('a');
        a.href = url;
        a.download = `cognical-tasks-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast({
          title: "数据导出成功",
          description: `已将${tasks.length}个任务导出到JSON文件`,
          variant: "default",
        });
      } else {
        // 从localStorage导出数据
        const tasksJson = localStorage.getItem('tasks');
        const tasks = tasksJson ? JSON.parse(tasksJson) : [];
        
        const dataBlob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        // 创建下载链接
        const a = document.createElement('a');
        a.href = url;
        a.download = `cognical-tasks-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast({
          title: "数据导出成功",
          description: `已将${tasks.length}个任务导出到JSON文件`,
          variant: "default",
        });
      }
      
      // 更新配置中的最后备份时间
      await updateConfig({
        ...config,
        lastBackupDate: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('导出数据失败:', error);
      toast({
        title: "导出数据失败",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 导入数据
  const handleImportData = async () => {
    // 创建文件输入元素
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json';
    
    fileInput.onchange = async (e) => {
      setIsLoading(true);
      
      try {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) {
          toast({
            title: "导入失败",
            description: "未选择文件",
            variant: "destructive",
          });
          return;
        }
        
        const fileContent = await file.text();
        const tasks = JSON.parse(fileContent);
        
        if (!Array.isArray(tasks)) {
          toast({
            title: "导入失败",
            description: "无效的数据格式，请确保导入的是有效的任务数据",
            variant: "destructive",
          });
          return;
        }
        
        if (useSQLite) {
          // 清空现有任务
          const existingTasks = await databaseService.getAllTasks();
          for (const task of existingTasks) {
            await databaseService.deleteTask(task.id);
          }
          
          // 导入新任务
          for (const task of tasks) {
            await databaseService.saveTask(task);
          }
        } else {
          // 保存到localStorage
          localStorage.setItem('tasks', JSON.stringify(tasks));
        }
        
        // 重新加载任务
        await fetchTasks();
        
        toast({
          title: "数据导入成功",
          description: `成功导入 ${tasks.length} 个任务`,
          variant: "default",
        });
        
        // 更新配置中的最后导入时间
        await updateConfig({
          ...config,
          lastImportDate: new Date().toISOString()
        });
        
      } catch (error) {
        console.error('导入数据失败:', error);
        toast({
          title: "导入数据失败",
          description: error instanceof Error ? error.message : String(error),
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };
    
    fileInput.click();
  };

  // 清除所有数据
  const handleClearData = async () => {
    const confirmed = await showConfirmDialog(
      '确定要清除所有数据吗？此操作不可恢复！建议在清除前先导出备份。',
      '清除所有数据'
    );
    
    if (!confirmed) {
      return;
    }
    
    setIsLoading(true);
    
    try {
      if (useSQLite) {
        // 清空SQLite数据库中的任务
        const tasks = await databaseService.getAllTasks();
        for (const task of tasks) {
          await databaseService.deleteTask(task.id);
        }
      } else {
        // 清空localStorage
        localStorage.removeItem('tasks');
      }
      
      // 重新加载任务
      await fetchTasks();
      
      toast({
        title: "数据已清除",
        description: "所有任务数据已被删除",
        variant: "default",
      });
      
      // 更新配置中的数据清除时间
      await updateConfig({
        ...config,
        lastDataClearDate: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('清除数据失败:', error);
      toast({
        title: "清除数据失败",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 刷新数据
  const handleRefreshData = async () => {
    setIsLoading(true);
    
    try {
      await fetchTasks();
      
      toast({
        title: "数据已刷新",
        description: "已从存储中重新加载最新数据",
        variant: "default",
      });
    } catch (error) {
      console.error('刷新数据失败:', error);
      toast({
        title: "刷新数据失败",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 获取上次备份时间的格式化字符串
  const getLastBackupTimeString = () => {
    if (!config.lastBackupDate) return '从未备份';
    
    try {
      const date = new Date(config.lastBackupDate);
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '未知';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Database className="h-5 w-5" />
          <span>数据管理</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 存储类型信息 */}
        <div className="p-3 bg-blue-50 rounded-lg">
          <h3 className="font-medium text-blue-800">当前存储类型</h3>
          <p className="text-sm text-blue-700 mt-1">
            {useSQLite 
              ? '使用 SQLite 数据库存储 (Tauri 桌面应用)' 
              : '使用 localStorage 存储 (浏览器环境)'}
          </p>
          {config.lastBackupDate && (
            <p className="text-xs text-blue-600 mt-2">
              上次备份时间: {getLastBackupTimeString()}
            </p>
          )}
        </div>
        
        {/* 操作按钮 */}
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-medium">数据导出</h3>
            <p className="text-sm text-gray-600">
              导出您的任务数据为JSON格式文件。
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleExportData}
              disabled={isLoading}
              className="flex items-center space-x-1"
            >
              {isLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{isLoading ? '导出中...' : '导出数据'}</span>
            </Button>
          </div>
          
          <div className="space-y-2">
            <h3 className="font-medium">数据导入</h3>
            <p className="text-sm text-gray-600">
              从JSON文件导入任务数据。
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleImportData}
              disabled={isLoading}
              className="flex items-center space-x-1"
            >
              {isLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>{isLoading ? '导入中...' : '导入数据'}</span>
            </Button>
          </div>
          
          <div className="space-y-2">
            <h3 className="font-medium">刷新数据</h3>
            <p className="text-sm text-gray-600">
              重新从存储中加载数据。
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleRefreshData}
              disabled={isLoading}
              className="flex items-center space-x-1"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? '刷新中...' : '刷新数据'}</span>
            </Button>
          </div>
          
          <div className="space-y-2 pt-4 border-t">
            <h3 className="font-medium text-red-600">危险操作</h3>
            <p className="text-sm text-gray-600">
              清除所有本地数据，此操作不可恢复。
            </p>
            <div className="flex items-center space-x-2 p-2 bg-red-50 rounded-md">
              <AlertCircle className="h-4 w-4 text-red-500" />
              <span className="text-xs text-red-600">建议在清除前先导出备份</span>
            </div>
            <Button 
              variant="destructive" 
              size="sm"
              onClick={handleClearData}
              disabled={isLoading}
              className="flex items-center space-x-1"
            >
              {isLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              <span>{isLoading ? '清除中...' : '清除所有数据'}</span>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default DatabaseSettings;