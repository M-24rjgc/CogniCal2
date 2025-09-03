/**
 * 改进的核心功能自动化测试套件
 * 解决Tauri环境下的同步问题和测试失败
 */

import { TestSuite, TestResult, TestSuiteResult } from './TestSuite';
import { useTaskStore } from '../../store/useTaskStore';
import { Task, TaskStatus, TaskPriority } from '../../types/Task';
import { directDeleteConfirm } from '../dialog/DirectDeleteConfirm';
import { environmentService } from '../environment/EnvironmentService';

export class ImprovedCoreFunctionalityTestSuite extends TestSuite {
  constructor() {
    super('改进的核心功能测试');
  }

  /**
   * 等待任务状态稳定
   * 轮询检查直到任务数量和状态符合预期
   */
  private async waitForTaskState(
    expectedCount?: number,
    taskId?: number,
    expectedStatus?: TaskStatus,
    maxWaitTime: number = 10000
  ): Promise<boolean> {
    const startTime = Date.now();
    const pollInterval = 200;
    
    while (Date.now() - startTime < maxWaitTime) {
      const { tasks } = useTaskStore.getState();
      
      // 检查任务数量
      if (expectedCount !== undefined && tasks.length !== expectedCount) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        continue;
      }
      
      // 检查特定任务的状态
      if (taskId !== undefined && expectedStatus !== undefined) {
        const task = tasks.find(t => t.id === taskId);
        if (!task || task.status !== expectedStatus) {
          await new Promise(resolve => setTimeout(resolve, pollInterval));
          continue;
        }
      }
      
      // 所有条件都满足
      return true;
    }
    
    return false;
  }

  /**
   * 等待任务不存在
   */
  private async waitForTaskNotExists(taskId: number, maxWaitTime: number = 10000): Promise<boolean> {
    const startTime = Date.now();
    const pollInterval = 200;
    
    while (Date.now() - startTime < maxWaitTime) {
      const { tasks } = useTaskStore.getState();
      const taskExists = tasks.some(t => t.id === taskId);
      
      if (!taskExists) {
        return true;
      }
      
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }
    
    return false;
  }

  /**
   * 强制刷新任务数据
   */
  private async forceRefreshTasks(): Promise<void> {
    const { fetchTasks } = useTaskStore.getState();
    await fetchTasks();
    // 额外等待确保数据同步
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  /**
   * 清理所有任务的辅助方法
   */
  private async clearAllTasks(): Promise<void> {
    const { tasks, deleteTask } = useTaskStore.getState();
    if (tasks.length > 0) {
      // 逐个删除任务以确保稳定性
      for (const task of tasks) {
        await deleteTask(task.id.toString());
        await this.waitForTaskNotExists(task.id);
      }
      // 额外等待确保所有删除操作完成
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  async run(): Promise<TestSuiteResult> {
    console.log('🚀 开始运行改进的核心功能测试套件...');
    
    // 输出环境信息
    const envInfo = environmentService.getEnvironmentInfo();
    console.log('📋 测试环境信息:', {
      isTauri: envInfo.isTauri,
      canUseSQLite: envInfo.canUseSQLite,
      tauriDetails: envInfo.tauriDetails
    });

    // 测试1: 任务创建测试（改进版）
    await this.runTest('任务创建测试', async () => {
      console.log('📝 开始任务创建测试...');
      
      const { tasks: initialTasks, addTask } = useTaskStore.getState();
      
      // 清理现有任务
      await this.clearAllTasks();
      await this.forceRefreshTasks();
      
      const initialCount = useTaskStore.getState().tasks.length;
      console.log(`初始任务数量: ${initialCount}`);
      
      const tasksToCreate = 10;
      const createdTasks: Task[] = [];
      
      // 逐个创建任务，每次都等待状态稳定
      for (let i = 1; i <= tasksToCreate; i++) {
        console.log(`创建任务 ${i}/${tasksToCreate}...`);
        
        const task = await addTask({
          title: `改进测试任务 ${i}`,
          description: `这是第 ${i} 个改进测试任务`,
          status: 'pending' as TaskStatus,
          priority: 'medium' as TaskPriority,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ['改进测试']
        });
        
        createdTasks.push(task);
        
        // 等待任务数量达到预期
        const expectedCount = initialCount + i;
        const success = await this.waitForTaskState(expectedCount);
        
        if (!success) {
          throw new Error(`任务 ${i} 创建后，任务数量未达到预期。期望: ${expectedCount}, 实际: ${useTaskStore.getState().tasks.length}`);
        }
        
        console.log(`✅ 任务 ${i} 创建成功，当前总数: ${useTaskStore.getState().tasks.length}`);
      }
      
      // 最终验证
      await this.forceRefreshTasks();
      const finalTasks = useTaskStore.getState().tasks;
      const finalCount = finalTasks.length;
      
      if (finalCount !== initialCount + tasksToCreate) {
        throw new Error(`任务创建失败，期望数量：${initialCount + tasksToCreate}，实际：${finalCount}`);
      }
      
      console.log(`✅ 任务创建测试成功，共创建 ${tasksToCreate} 个任务`);
    });

    // 测试2: 任务编辑测试（改进版）
    await this.runTest('任务编辑测试', async () => {
      console.log('✏️ 开始任务编辑测试...');
      
      const { tasks, updateTask } = useTaskStore.getState();
      
      if (tasks.length === 0) {
        throw new Error('没有可编辑的任务');
      }
      
      const taskToEdit = tasks[0];
      const originalTitle = taskToEdit.title;
      const newTitle = `${originalTitle} - 已编辑`;
      
      console.log(`编辑任务: ${taskToEdit.id}, 原标题: ${originalTitle}`);
      
      // 更新任务
      await updateTask(taskToEdit.id.toString(), {
        ...taskToEdit,
        title: newTitle,
        description: '这是编辑后的描述',
        updatedAt: new Date().toISOString()
      });
      
      // 等待更新完成
      await this.forceRefreshTasks();
      
      // 验证更新
      const updatedTasks = useTaskStore.getState().tasks;
      const updatedTask = updatedTasks.find(t => t.id === taskToEdit.id);
      
      if (!updatedTask) {
        throw new Error('任务编辑后找不到任务');
      }
      
      if (updatedTask.title !== newTitle) {
        throw new Error(`任务编辑验证失败，期望标题: ${newTitle}, 实际: ${updatedTask.title}`);
      }
      
      console.log(`✅ 任务编辑成功，新标题: ${updatedTask.title}`);
    });

    // 测试3: 状态切换测试（改进版）
    await this.runTest('状态切换测试', async () => {
      console.log('🔄 开始状态切换测试...');
      
      const { tasks, updateTask } = useTaskStore.getState();
      
      if (tasks.length === 0) {
        throw new Error('没有可切换状态的任务');
      }
      
      const taskToUpdate = tasks[0];
      console.log(`切换任务状态: ${taskToUpdate.id}, 当前状态: ${taskToUpdate.status}`);
      
      // 状态切换序列
      const statusSequence: TaskStatus[] = ['in-progress', 'completed', 'pending'];
      
      for (const newStatus of statusSequence) {
        console.log(`切换到状态: ${newStatus}`);
        
        await updateTask(taskToUpdate.id.toString(), {
          ...taskToUpdate,
          status: newStatus,
          updatedAt: new Date().toISOString(),
          completedAt: newStatus === 'completed' ? new Date().toISOString() : undefined
        });
        
        // 等待状态更新
        const success = await this.waitForTaskState(undefined, taskToUpdate.id, newStatus);
        
        if (!success) {
          await this.forceRefreshTasks();
          const currentTasks = useTaskStore.getState().tasks;
          const currentTask = currentTasks.find(t => t.id === taskToUpdate.id);
          throw new Error(`状态切换到${newStatus}失败，当前状态: ${currentTask?.status || '未找到任务'}`);
        }
        
        console.log(`✅ 状态切换到 ${newStatus} 成功`);
      }
    });

    // 测试4: 任务删除测试（改进版）
    await this.runTest('任务删除测试', async () => {
      console.log('🗑️ 开始任务删除测试...');
      
      const { tasks, deleteTask } = useTaskStore.getState();
      
      if (tasks.length === 0) {
        throw new Error('没有可删除的任务');
      }
      
      const taskToDelete = tasks[tasks.length - 1]; // 删除最后一个任务
      const beforeCount = tasks.length;
      
      console.log(`删除任务: ${taskToDelete.id}, 删除前数量: ${beforeCount}`);
      
      // 确认删除函数返回true
      const confirmResult = await directDeleteConfirm();
      if (!confirmResult) {
        throw new Error('删除确认函数返回false');
      }
      
      // 执行删除
      await deleteTask(taskToDelete.id.toString());
      
      // 等待删除完成
      const deleteSuccess = await this.waitForTaskNotExists(taskToDelete.id);
      
      if (!deleteSuccess) {
        await this.forceRefreshTasks();
        const currentTasks = useTaskStore.getState().tasks;
        const stillExists = currentTasks.some(t => t.id === taskToDelete.id);
        throw new Error(`删除失败，删除前：${beforeCount}，删除后：${currentTasks.length}，任务仍存在：${stillExists}`);
      }
      
      // 验证最终状态
      await this.forceRefreshTasks();
      const afterTasks = useTaskStore.getState().tasks;
      const afterCount = afterTasks.length;
      
      if (afterCount !== beforeCount - 1) {
        throw new Error(`删除后任务数量不正确，期望: ${beforeCount - 1}, 实际: ${afterCount}`);
      }
      
      console.log(`✅ 任务删除成功，删除后数量: ${afterCount}`);
    });

    // 测试5: 批量操作测试（改进版）
    await this.runTest('批量操作测试', async () => {
      console.log('📦 开始批量操作测试...');
      
      const { tasks: initialTasks, addTask, updateTask, deleteTask } = useTaskStore.getState();
      
      // 清理并获取初始状态
      await this.clearAllTasks();
      await this.forceRefreshTasks();
      const initialCount = useTaskStore.getState().tasks.length;
      
      console.log(`初始任务数量: ${initialCount}`);
      
      // 批量创建测试任务
      const batchSize = 3;
      const testTasks: Task[] = [];
      
      for (let i = 1; i <= batchSize; i++) {
        console.log(`批量创建任务 ${i}/${batchSize}...`);
        
        const task = await addTask({
          title: `批量测试任务 ${i}`,
          description: `批量测试任务 ${i} 的描述`,
          status: 'pending' as TaskStatus,
          priority: 'low' as TaskPriority,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ['批量测试']
        });
        
        testTasks.push(task);
        
        // 等待每个任务创建完成
        const expectedCount = initialCount + i;
        const success = await this.waitForTaskState(expectedCount);
        
        if (!success) {
          throw new Error(`批量创建任务 ${i} 失败，期望数量: ${expectedCount}, 实际: ${useTaskStore.getState().tasks.length}`);
        }
      }
      
      console.log(`✅ 批量创建完成，共创建 ${batchSize} 个任务`);
      
      // 批量更新状态
      console.log('批量更新任务状态...');
      for (const task of testTasks) {
        await updateTask(task.id.toString(), {
          ...task,
          status: 'in-progress' as TaskStatus,
          updatedAt: new Date().toISOString()
        });
        
        // 等待状态更新
        const success = await this.waitForTaskState(undefined, task.id, 'in-progress');
        if (!success) {
          throw new Error(`批量更新任务 ${task.id} 状态失败`);
        }
      }
      
      console.log('✅ 批量状态更新完成');
      
      // 批量删除
      console.log('开始批量删除...');
      for (const task of testTasks) {
        console.log(`删除任务: ${task.id}`);
        await deleteTask(task.id.toString());
        
        // 等待删除完成
        const success = await this.waitForTaskNotExists(task.id);
        if (!success) {
          throw new Error(`批量删除任务 ${task.id} 失败`);
        }
      }
      
      // 验证所有测试任务都被删除
      await this.forceRefreshTasks();
      const remainingTasks = useTaskStore.getState().tasks;
      const remainingTestTasks = remainingTasks.filter(t => 
        testTasks.some(testTask => testTask.id === t.id)
      );
      
      if (remainingTestTasks.length > 0) {
        throw new Error(`批量删除失败，仍有剩余任务: ${remainingTestTasks.map(t => t.id).join(', ')}`);
      }
      
      console.log('✅ 批量删除完成，所有测试任务已清理');
    });

    return this.getResults();
  }
}

/**
 * 运行改进的核心功能测试的便捷函数
 */
export async function runImprovedCoreFunctionalityTests(): Promise<TestSuiteResult> {
  const testSuite = new ImprovedCoreFunctionalityTestSuite();
  const results = await testSuite.run();
  
  console.log('\n📊 改进的核心功能测试结果:');
  console.log('=' .repeat(50));
  console.log(`通过: ${results.passedTests}/${results.totalTests}`);
  console.log(`总耗时: ${results.duration}ms`);
  
  const failedResults = results.results.filter(r => !r.passed);
  if (failedResults.length > 0) {
    console.log('\n❌ 失败的测试:');
    failedResults.forEach((test, index) => {
      console.log(`${index + 1}. ${test.name}: ${test.error}`);
    });
  } else {
    console.log('\n🎉 所有测试都通过了！');
  }
  
  return results;
}

// 导出到全局作用域
if (typeof window !== 'undefined') {
  (window as any).runImprovedCoreFunctionalityTests = runImprovedCoreFunctionalityTests;
  console.log('💡 改进的核心功能测试已加载，可在控制台运行: runImprovedCoreFunctionalityTests()');
}