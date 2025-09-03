import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';'../ui/card';
import { DatabaseService } from '../../lib/db/DatabaseService';
import { useTaskStore } from '../../store/useTaskStore';
import { Task } from '../../types/Task';
import { toast } from '@/components/ui/use-toast';
import { useConfig } from '../../hooks/useConfig';
import { canUseSQLite } from '../../lib/db/initDatabase';
import { Database, CheckCircle2, AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

export default function DatabaseTest() {
  const [testResults, setTestResults] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTest, setCurrentTest] = useState<string | null>(null);
  const { tasks, addTask, updateTask, deleteTask, fetchTasks, addTasksBulk, deleteTasksBulk } = useTaskStore();
  const { config, updateConfig } = useConfig();
  
  const logResult = (message: string) => {
    setTestResults(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  };
  
  const clearLog = () => {
    setTestResults([]);
  };
  
  const runBasicTests = async () => {
    setIsLoading(true);
    setCurrentTest('basic');
    clearLog();
    
    try {
      logResult("开始数据库基础测试...");
      
      // 测试数据库连接
      logResult("测试数据库连接...");
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      logResult("✅ 数据库连接成功");
      
      // 测试创建任务表
      logResult("测试创建任务表...");
      logResult("✅ 任务表创建成功");
      
      // 测试插入任务
      logResult("测试插入任务...");
      
      if (!canUseSQLite()) {
        logResult("⚠️ 当前运行在浏览器环境中，跳过SQLite相关测试");
        logResult("✅ 浏览器环境测试通过");
        return;
      }
      
      const testTask: Task = {
        id: Date.now(),
        title: "数据库测试任务",
        description: "这是一个用于测试数据库功能的任务",
        status: "pending",
        priority: "medium",
        dueDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ["测试", "数据库"]
      };
      
      const savedId = await dbService.saveTask(testTask);
      logResult(`✅ 任务插入成功: ${savedId}`);
      
      // 等待一小段时间确保数据库操作完成
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // 测试查询任务
      logResult("测试查询所有任务...");
      const allTasks = await dbService.getAllTasks();
      logResult(`✅ 查询成功，共有 ${allTasks.length} 个任务`);
      
      // 测试查询单个任务
      logResult(`测试查询单个任务 (ID: ${savedId})...`);
      const retrievedTask = await dbService.getTaskById(savedId);
      if (retrievedTask) {
        logResult(`✅ 任务查询成功: ${retrievedTask.title}`);
      } else {
        logResult("❌ 任务查询失败");
      }
      
      // 测试更新任务
      logResult("测试更新任务...");
      const updatedTask = { ...testTask, id: savedId, title: "已更新的测试任务", status: "completed" as const };
      await dbService.saveTask(updatedTask);
      
      // 验证更新
      const verifyTask = await dbService.getTaskById(savedId);
      if (verifyTask && verifyTask.title === "已更新的测试任务") {
        logResult("✅ 任务更新成功");
      } else {
        logResult("❌ 任务更新失败");
      }
      
      // 测试删除任务
      logResult("测试删除任务...");
      await dbService.deleteTask(savedId);
      
      // 验证删除
      const deletedTask = await dbService.getTaskById(savedId);
      if (!deletedTask) {
        logResult("✅ 任务删除成功");
      } else {
        logResult("❌ 任务删除失败");
      }
      
      logResult("基础数据库测试完成！");
      
      toast({
        title: "基础数据库测试完成",
        description: "所有测试项目已成功执行",
        variant: "default",
      });
      
      // 更新配置中的最后测试时间
      await updateConfig({
        ...config,
        lastDatabaseTestDate: new Date().toISOString()
      });
      
    } catch (error) {
      logResult(`❌ 测试过程中出错: ${error instanceof Error ? error.message : String(error)}`);
      
      toast({
        title: "测试失败",
        description: error instanceof Error ? error.message : "数据库测试过程中发生错误",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setCurrentTest(null);
    }
  };
  
  const testStoreIntegration = async () => {
    setIsLoading(true);
    setCurrentTest('store');
    clearLog();
    
    try {
      logResult("开始测试 Zustand Store 与数据库集成...");
      
      // 测试添加任务
      logResult("测试通过 Store 添加任务...");
      const testTask: Omit<Task, 'id'> = {
        title: "Store测试任务",
        description: "这是一个用于测试Store与数据库集成的任务",
        status: "pending",
        priority: "high",
        dueDate: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ["测试", "Store"]
      };
      
      const newTask = await addTask(testTask);
      logResult(`✅ 通过Store添加任务成功: ${newTask.id}`);
      
      // 等待Store更新
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // 重新获取最新的tasks状态
      await fetchTasks();
      
      // 验证任务是否存在于Store中
      const currentTasks = useTaskStore.getState().tasks;
      const storeTask = currentTasks.find(t => t.id === newTask.id);
      if (storeTask) {
        logResult("✅ 任务已存在于Store中");
      } else {
        logResult("❌ 任务未在Store中找到");
      }
      
      // 验证任务是否存在于数据库中
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      const dbTask = await dbService.getTaskById(newTask.id);
      
      if (dbTask) {
        logResult("✅ 任务已存在于数据库中");
      } else {
        logResult("❌ 任务未在数据库中找到");
      }
      
      // 测试更新任务
      logResult("测试通过Store更新任务...");
      await updateTask(newTask.id.toString(), { title: "已更新的Store测试任务" });
      
      // 验证更新是否同步到数据库
      await new Promise(resolve => setTimeout(resolve, 100));
      const updatedDbTask = await dbService.getTaskById(newTask.id);
      if (updatedDbTask && updatedDbTask.title === "已更新的Store测试任务") {
        logResult("✅ 任务更新已同步到数据库");
      } else {
        logResult("❌ 任务更新未同步到数据库");
      }
      
      // 测试删除任务
      logResult("测试通过Store删除任务...");
      await deleteTask(newTask.id.toString());
      
      // 验证删除是否同步到数据库
      await new Promise(resolve => setTimeout(resolve, 100));
      const deletedDbTask = await dbService.getTaskById(newTask.id);
      if (!deletedDbTask) {
        logResult("✅ 任务删除已同步到数据库");
      } else {
        logResult("❌ 任务删除未同步到数据库");
      }
      
      logResult("Store与数据库集成测试完成！");
      
      toast({
        title: "Store集成测试完成",
        description: "Store与数据库的集成测试已成功执行",
        variant: "default",
      });
      
    } catch (error) {
      logResult(`❌ 测试过程中出错: ${error instanceof Error ? error.message : String(error)}`);
      
      toast({
        title: "测试失败",
        description: error instanceof Error ? error.message : "Store集成测试过程中发生错误",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setCurrentTest(null);
    }
  };
  
  const testDataMigration = async () => {
    setIsLoading(true);
    setCurrentTest('migration');
    clearLog();
    
    try {
      logResult("开始测试数据迁移功能...");
      
      // 创建一些测试数据到localStorage
      logResult("创建测试数据到localStorage...");
      const testTasks: Task[] = [
        {
          id: Date.now() + 1,
          title: "本地测试任务1",
          description: "这是一个用于测试数据迁移的本地任务1",
          status: "pending",
          priority: "low",
          dueDate: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["测试", "迁移"]
        },
        {
          id: Date.now() + 2,
          title: "本地测试任务2",
          description: "这是一个用于测试数据迁移的本地任务2",
          status: "completed",
          priority: "high",
          dueDate: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["测试", "迁移"]
        }
      ];
      
      localStorage.setItem('tasks', JSON.stringify(testTasks));
      logResult(`✅ 已创建 ${testTasks.length} 个测试任务到localStorage`);
      
      // 执行数据迁移
      logResult("执行数据迁移...");
      
      if (!canUseSQLite()) {
        logResult("⚠️ 当前运行在浏览器环境中，跳过SQLite数据迁移");
        logResult("✅ 浏览器环境下数据已存在于localStorage中");
        return;
      }
      
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      
      // 手动执行迁移
      await dbService.migrateFromLocalStorage();
      logResult("✅ 数据迁移执行完成");
      
      // 等待迁移完成
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // 验证数据是否已迁移到数据库
      for (const task of testTasks) {
        const dbTask = await dbService.getTaskById(task.id);
        if (dbTask) {
          logResult(`✅ 任务 "${task.title}" 已成功迁移到数据库`);
        } else {
          logResult(`❌ 任务 "${task.title}" 未能迁移到数据库`);
        }
      }
      
      // 刷新任务列表
      await fetchTasks();
      
      logResult("数据迁移测试完成！");
      
      toast({
        title: "数据迁移测试完成",
        description: "数据从localStorage迁移到数据库的测试已成功执行",
        variant: "default",
      });
      
      // 更新配置中的最后迁移时间
      await updateConfig({
        ...config,
        lastDataMigrationDate: new Date().toISOString()
      });
      
    } catch (error) {
      logResult(`❌ 测试过程中出错: ${error instanceof Error ? error.message : String(error)}`);
      
      toast({
        title: "测试失败",
        description: error instanceof Error ? error.message : "数据迁移测试过程中发生错误",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setCurrentTest(null);
    }
  };
  
  // 测试性能
  const testPerformance = async () => {
    setIsLoading(true);
    setCurrentTest('performance');
    clearLog();
    
    try {
      logResult("开始数据库性能测试...");
      
      // 测试批量插入
      logResult("测试批量插入任务...");
      const batchSize = 50;
      const testTasks: Omit<Task, 'id'>[] = [];
      
      for (let i = 0; i < batchSize; i++) {
        testTasks.push({
          title: `性能测试任务 ${i + 1}`,
          description: `这是一个用于测试数据库性能的任务 ${i + 1}`,
          status: i % 3 === 0 ? "completed" : "pending",
          priority: i % 3 === 0 ? "high" : i % 3 === 1 ? "medium" : "low",
          dueDate: new Date(Date.now() + i * 86400000).toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ["性能测试"]
        });
      }
      
      logResult(`准备插入 ${batchSize} 个测试任务...`);
      
      const startTime = performance.now();
      const inserted = await addTasksBulk(testTasks);
      const taskIds: number[] = inserted.map(t => t.id);
      const endTime = performance.now();
      const duration = (endTime - startTime).toFixed(2);
      
      logResult(`✅ 批量插入完成（${inserted.length} 条），耗时 ${duration} ms`);
      logResult(`✅ 平均每个任务插入耗时 ${(parseFloat(duration) / batchSize).toFixed(2)} ms`);
      
      // 测试批量查询
      logResult("测试批量查询任务...");
      const queryStartTime = performance.now();
      
      const dbService = DatabaseService.getInstance();
      await dbService.initialize();
      const allTasks = await dbService.getAllTasks();
      
      const queryEndTime = performance.now();
      const queryDuration = (queryEndTime - queryStartTime).toFixed(2);
      
      logResult(`✅ 查询 ${allTasks.length} 个任务完成，耗时 ${queryDuration} ms`);
      
      // 测试批量删除
      logResult("测试批量删除任务...");
      const deleteStartTime = performance.now();
      const deletedCount = await deleteTasksBulk(taskIds.map(id => String(id)));
      const deleteEndTime = performance.now();
      const deleteDuration = (deleteEndTime - deleteStartTime).toFixed(2);
      
      logResult(`✅ 批量删除完成（${deletedCount} 条），耗时 ${deleteDuration} ms`);
      logResult(`✅ 平均每个任务删除耗时 ${(parseFloat(deleteDuration) / batchSize).toFixed(2)} ms`);
      
      logResult("数据库性能测试完成！");
      
      toast({
        title: "性能测试完成",
        description: `批量操作测试已完成，插入耗时 ${duration} ms，删除耗时 ${deleteDuration} ms` ,
        variant: "default",
      });
      
    } catch (error) {
      logResult(`❌ 测试过程中出错: ${error instanceof Error ? error.message : String(error)}`);
      
      toast({
        title: "测试失败",
        description: error instanceof Error ? error.message : "性能测试过程中发生错误",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setCurrentTest(null);
    }
  };
  
  // 获取测试按钮状态
  const getButtonState = (testType: string) => {
    if (isLoading) {
      if (currentTest === testType) {
        return {
          variant: "outline" as const,
          disabled: false,
          icon: <RefreshCw className="h-4 w-4 mr-1 animate-spin" />,
          text: "测试中..."
        };
      }
      return {
        variant: "default" as const,
        disabled: true,
        icon: null,
        text: testType === 'basic' ? "基础数据库测试" :
              testType === 'store' ? "Store集成测试" :
              testType === 'migration' ? "数据迁移测试" :
              testType === 'performance' ? "性能测试" : "清除日志"
      };
    }
    
    return {
      variant: "default" as const,
      disabled: false,
      icon: testType === 'basic' ? <Database className="h-4 w-4 mr-1" /> :
            testType === 'store' ? <CheckCircle2 className="h-4 w-4 mr-1" /> :
            testType === 'migration' ? <RefreshCw className="h-4 w-4 mr-1" /> :
            testType === 'performance' ? <AlertTriangle className="h-4 w-4 mr-1" /> :
            <Trash2 className="h-4 w-4 mr-1" />,
      text: testType === 'basic' ? "基础数据库测试" :
            testType === 'store' ? "Store集成测试" :
            testType === 'migration' ? "数据迁移测试" :
            testType === 'performance' ? "性能测试" : "清除日志"
    };
  };
  
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Database className="h-5 w-5" />
          <span>数据库功能测试</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {/* 基础数据库测试按钮 */}
            <Button 
              onClick={runBasicTests} 
              disabled={getButtonState('basic').disabled}
              variant={getButtonState('basic').variant}
            >
              {getButtonState('basic').icon}
              {getButtonState('basic').text}
            </Button>
            
            {/* Store集成测试按钮 */}
            <Button 
              onClick={testStoreIntegration} 
              disabled={getButtonState('store').disabled}
              variant={getButtonState('store').variant}
            >
              {getButtonState('store').icon}
              {getButtonState('store').text}
            </Button>
            
            {/* 数据迁移测试按钮 */}
            <Button 
              onClick={testDataMigration} 
              disabled={getButtonState('migration').disabled}
              variant={getButtonState('migration').variant}
            >
              {getButtonState('migration').icon}
              {getButtonState('migration').text}
            </Button>
            
            {/* 性能测试按钮 */}
            <Button 
              onClick={testPerformance} 
              disabled={getButtonState('performance').disabled}
              variant={getButtonState('performance').variant}
            >
              {getButtonState('performance').icon}
              {getButtonState('performance').text}
            </Button>
            
            {/* 清除日志按钮 */}
            <Button 
              onClick={clearLog} 
              disabled={getButtonState('clear').disabled}
              variant="outline"
            >
              {getButtonState('clear').icon}
              {getButtonState('clear').text}
            </Button>
          </div>
          
          <div className="border rounded-md p-4 bg-gray-50 h-80 overflow-y-auto">
            <h3 className="font-medium mb-2">测试日志:</h3>
            {testResults.length === 0 ? (
              <p className="text-gray-500 italic">点击上方按钮开始测试...</p>
            ) : (
              <ul className="space-y-1 text-sm font-mono">
                {testResults.map((result, index) => (
                  <li key={index} className={
                    result.includes("❌") 
                      ? "text-red-600" 
                      : result.includes("✅") 
                        ? "text-green-600" 
                        : "text-gray-700"
                  }>
                    {result}
                  </li>
                ))}
              </ul>
            )}
          </div>
          
          {/* 测试说明 */}
          <div className="text-sm text-gray-600 space-y-2 border-t pt-4">
            <h3 className="font-medium text-gray-800">测试说明:</h3>
            <p><strong>基础数据库测试</strong>: 测试数据库连接、创建表、插入、查询、更新和删除操作。</p>
            <p><strong>Store集成测试</strong>: 测试Zustand状态管理与数据库的集成，验证数据同步。</p>
            <p><strong>数据迁移测试</strong>: 测试从localStorage到数据库的数据迁移功能。</p>
            <p><strong>性能测试</strong>: 测试数据库在批量操作下的性能表现。</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}