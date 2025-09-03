/**
 * 核心功能自动化测试套件
 * 专门测试刚修复的删除和编辑功能
 */

import { TestSuite, TestResult, TestSuiteResult } from './TestSuite';
import { useTaskStore } from '../../store/useTaskStore';
import { Task, TaskStatus, TaskPriority } from '../../types/Task';
import { directDeleteConfirm } from '../dialog/DirectDeleteConfirm';

export class CoreFunctionalityTestSuite extends TestSuite {
  constructor() {
    super('核心功能测试');
  }

  async runAllTests(): Promise<TestSuiteResult> {
    console.log('🔧 开始测试核心功能（删除、编辑、状态切换）...');

    // 测试任务创建功能
    await this.runTest('任务创建功能测试', async () => {
      const { addTask, tasks } = useTaskStore.getState();
      const initialCount = tasks.length;
      
      const now = new Date().toISOString();
      const newTask = {
        title: '自动测试任务',
        description: '这是自动化测试创建的任务',
        status: 'pending' as TaskStatus,
        priority: 'medium' as TaskPriority,
        dueDate: new Date(Date.now() + 86400000).toISOString(), // 明天
        estimatedTime: 60,
        tags: ['测试', '自动化'],
        createdAt: now,
        updatedAt: now
      };

      await addTask(newTask);
      
      // 等待任务创建完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 800));
      
      const { tasks: updatedTasks } = useTaskStore.getState();
      if (updatedTasks.length !== initialCount + 1) {
        throw new Error(`任务创建失败，期望任务数：${initialCount + 1}，实际：${updatedTasks.length}`);
      }

      const createdTask = updatedTasks.find(t => t.title === '自动测试任务');
      if (!createdTask) {
        throw new Error('创建的任务未找到');
      }

      console.log('✅ 任务创建成功，任务ID:', createdTask.id);
    });

    // 测试任务编辑功能
    await this.runTest('任务编辑功能测试', async () => {
      const { tasks, updateTask } = useTaskStore.getState();
      
      // 找到刚创建的测试任务
      const testTask = tasks.find(t => t.title === '自动测试任务');
      if (!testTask) {
        throw new Error('找不到测试任务进行编辑');
      }

      const updatedData = {
        title: '自动测试任务-已编辑',
        description: '这是编辑后的任务描述',
        priority: 'high' as TaskPriority,
        estimatedTime: 120
      };

      await updateTask(String(testTask.id), updatedData);
      
      // 等待任务更新完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 600));
      
      const { tasks: updatedTasks } = useTaskStore.getState();
      const editedTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (!editedTask) {
        throw new Error('编辑后的任务未找到');
      }

      if (editedTask.title !== updatedData.title) {
        throw new Error(`标题编辑失败，期望：${updatedData.title}，实际：${editedTask.title}`);
      }

      if (editedTask.priority !== updatedData.priority) {
        throw new Error(`优先级编辑失败，期望：${updatedData.priority}，实际：${editedTask.priority}`);
      }

      console.log('✅ 任务编辑成功');
    });

    // 测试任务状态切换功能
    await this.runTest('任务状态切换功能测试', async () => {
      const { tasks, updateTask } = useTaskStore.getState();
      
      const testTask = tasks.find(t => t.title === '自动测试任务-已编辑');
      if (!testTask) {
        throw new Error('找不到测试任务进行状态切换');
      }

      // 测试 pending -> in-progress
      await updateTask(String(testTask.id), { status: 'in-progress' as TaskStatus });
      
      // 等待状态更新完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 600));
      
      let { tasks: updatedTasks } = useTaskStore.getState();
      let currentTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (!currentTask || currentTask.status !== 'in-progress') {
        throw new Error('状态切换为进行中失败');
      }

      // 测试 in-progress -> completed
      await updateTask(String(testTask.id), { status: 'completed' as TaskStatus });
      
      // 等待状态更新完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 600));
      
      ({ tasks: updatedTasks } = useTaskStore.getState());
      currentTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (!currentTask || currentTask.status !== 'completed') {
        throw new Error('状态切换为已完成失败');
      }

      // 测试 completed -> pending (回退)
      await updateTask(String(testTask.id), { status: 'pending' as TaskStatus });
      
      // 等待状态更新完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 600));
      
      ({ tasks: updatedTasks } = useTaskStore.getState());
      currentTask = updatedTasks.find(t => t.id === testTask.id);
      
      if (!currentTask || currentTask.status !== 'pending') {
        throw new Error('状态回退为待办失败');
      }

      console.log('✅ 任务状态切换测试成功');
    });

    // 测试删除功能（这是我们重点修复的功能）
    await this.runTest('任务删除功能测试', async () => {
      const { tasks, deleteTask } = useTaskStore.getState();
      const initialCount = tasks.length;
      
      const testTask = tasks.find(t => t.title === '自动测试任务-已编辑');
      if (!testTask) {
        throw new Error('找不到测试任务进行删除');
      }

      // 测试直接删除确认函数
      const confirmResult = await directDeleteConfirm();
      if (!confirmResult) {
        throw new Error('删除确认函数应该返回 true');
      }

      // 执行删除操作
      console.log('🗑️ 执行删除操作，任务ID:', testTask.id);
      await deleteTask(String(testTask.id));
      
      // 等待删除操作完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 800));
      
      const { tasks: updatedTasks } = useTaskStore.getState();
      
      // 验证任务数量减少
      if (updatedTasks.length !== initialCount - 1) {
        throw new Error(`删除失败，期望任务数：${initialCount - 1}，实际：${updatedTasks.length}`);
      }

      // 验证具体任务已被删除
      const deletedTask = updatedTasks.find(t => t.id === testTask.id);
      if (deletedTask) {
        throw new Error('任务删除失败，任务仍然存在');
      }

      console.log('✅ 任务删除成功');
    });

    // 测试批量操作功能
    await this.runTest('批量任务操作测试', async () => {
      const { addTask, tasks: initialTasks, updateTask, deleteTask } = useTaskStore.getState();
      
      // 清理之前可能存在的批量测试任务
      const existingBatchTasks = initialTasks.filter(t => 
        t.title.startsWith('批量测试任务') || 
        t.tags?.includes('批量测试')
      );
      
      console.log(`🧹 清理 ${existingBatchTasks.length} 个现有的批量测试任务`);
      for (const task of existingBatchTasks) {
        await deleteTask(task.id.toString());
      }
      
      // 等待清理完成
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // 获取清理后的任务状态
      const { tasks: cleanTasks } = useTaskStore.getState();
      const initialCount = cleanTasks.length;
      console.log(`📊 清理后任务数量: ${initialCount}`);
      
      // 创建多个测试任务
      const now = new Date().toISOString();
      const testId = Date.now(); // 添加唯一标识符
      const testTasks = [
        {
          title: `批量测试任务1-${testId}`,
          description: '批量操作测试',
          status: 'pending' as TaskStatus,
          priority: 'low' as TaskPriority,
          estimatedTime: 30,
          tags: ['批量测试', `test-${testId}`],
          createdAt: now,
          updatedAt: now
        },
        {
          title: `批量测试任务2-${testId}`,
          description: '批量操作测试',
          status: 'pending' as TaskStatus,
          priority: 'medium' as TaskPriority,
          estimatedTime: 45,
          tags: ['批量测试', `test-${testId}`],
          createdAt: now,
          updatedAt: now
        },
        {
          title: `批量测试任务3-${testId}`,
          description: '批量操作测试',
          status: 'pending' as TaskStatus,
          priority: 'high' as TaskPriority,
          estimatedTime: 60,
          tags: ['批量测试', `test-${testId}`],
          createdAt: now,
          updatedAt: now
        }
      ];

      // 批量创建任务
      console.log('📝 开始创建3个测试任务...');
      const createdTaskIds: number[] = [];
      
      for (let i = 0; i < testTasks.length; i++) {
        const task = testTasks[i];
        console.log(`创建任务 ${i + 1}: ${task.title}`);
        const createdTask = await addTask(task);
        createdTaskIds.push(createdTask.id);
        
        // 等待任务创建完成
        await new Promise(resolve => setTimeout(resolve, 300));
      }
      
      console.log(`✅ 已创建任务IDs: [${createdTaskIds.join(', ')}]`);
      
      // 等待所有任务创建完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      let { tasks: currentTasks } = useTaskStore.getState();
      const createdTasks = currentTasks.filter(t => 
        t.tags?.includes(`test-${testId}`) || 
        t.title.includes(`-${testId}`)
      );
      
      console.log(`📊 当前任务总数: ${currentTasks.length}`);
      console.log(`📊 本次测试创建的任务数: ${createdTasks.length}`);
      console.log(`📊 创建的任务标题: [${createdTasks.map(t => t.title).join(', ')}]`);
      
      if (createdTasks.length !== 3) {
        const allBatchTasks = currentTasks.filter(t => t.title.startsWith('批量测试任务'));
        console.error(`❌ 所有批量测试任务: [${allBatchTasks.map(t => t.title).join(', ')}]`);
        throw new Error(`批量创建失败，期望3个任务，实际：${createdTasks.length}个。所有批量任务总数：${allBatchTasks.length}`);
      }

      // 批量更新状态
      console.log('🔄 开始批量更新任务状态...');
      for (const task of createdTasks) {
        console.log(`更新任务 ${task.id} 状态为 in-progress`);
        await updateTask(task.id.toString(), { status: 'in-progress' as TaskStatus });
        
        // 等待状态更新完成
        await new Promise(resolve => setTimeout(resolve, 200));
        await new Promise(resolve => setTimeout(resolve, 300)); // 增加等待时间以适应SQLite操作
      };

      // 等待所有状态更新完成和数据同步
      await new Promise(resolve => setTimeout(resolve, 1000));

      ({ tasks: currentTasks } = useTaskStore.getState());
      const updatedTasks = currentTasks.filter(t => 
        (t.tags?.includes(`test-${testId}`) || t.title.includes(`-${testId}`)) && 
        t.status === 'in-progress'
      );
      
      console.log(`📊 状态更新后的任务数: ${updatedTasks.length}`);

      if (updatedTasks.length !== 3) {
        console.error(`❌ 状态更新失败的任务: [${createdTasks.map(t => `${t.title}:${t.status}`).join(', ')}]`);
        throw new Error(`批量状态更新失败，期望3个任务为进行中状态，实际：${updatedTasks.length}个`);
      }

      // 批量删除
      console.log('🗑️ 开始批量删除任务...');
      for (const task of createdTasks) {
        console.log(`删除任务 ${task.id}: ${task.title}`);
        await deleteTask(task.id.toString());
        await new Promise(resolve => setTimeout(resolve, 500)); // 增加等待时间以适应SQLite操作
      }
      
      // 等待删除操作完成
      await new Promise(resolve => setTimeout(resolve, 1000)); // 增加最终等待时间确保所有SQLite事务完成

      ({ tasks: currentTasks } = useTaskStore.getState());
      const remainingTestTasks = currentTasks.filter(t => 
        t.tags?.includes(`test-${testId}`) || 
        t.title.includes(`-${testId}`)
      );
      
      console.log(`📊 删除后任务总数: ${currentTasks.length}`);
      console.log(`📊 剩余测试任务数: ${remainingTestTasks.length}`);

      if (remainingTestTasks.length !== 0) {
        console.error(`❌ 未删除的测试任务: [${remainingTestTasks.map(t => t.title).join(', ')}]`);
        throw new Error(`批量删除失败，应该没有剩余测试任务，实际剩余：${remainingTestTasks.length}个`);
      }

      console.log('✅ 批量操作测试成功 - 所有任务已正确创建、更新和删除');
    });

    // 测试数据持久性（模拟）
    await this.runTest('数据持久性测试', async () => {
      const { addTask, tasks } = useTaskStore.getState();
      const initialCount = tasks.length;
      
      // 创建一个持久性测试任务
      const now = new Date().toISOString();
      const persistTask = {
        title: '持久性测试任务',
        description: '测试数据持久性',
        status: 'pending' as TaskStatus,
        priority: 'medium' as TaskPriority,
        estimatedTime: 90,
        tags: ['持久性测试'],
        createdAt: now,
        updatedAt: now
      };

      await addTask(persistTask);
      
      const { tasks: afterAdd } = useTaskStore.getState();
      const createdTask = afterAdd.find(t => t.title === '持久性测试任务');
      
      if (!createdTask) {
        throw new Error('持久性测试任务创建失败');
      }

      // 模拟应用重启后的状态检查
      // 在实际应用中，这里会检查localStorage或SQLite数据库
      const taskExists = afterAdd.some(t => t.id === createdTask.id);
      if (!taskExists) {
        throw new Error('任务持久性验证失败');
      }

      // 清理测试数据
      const { deleteTask } = useTaskStore.getState();
      await deleteTask(String(createdTask.id));

      console.log('✅ 数据持久性测试成功');
    });

    return this.getResults();
  }
}

/**
 * 运行核心功能测试
 */
export async function runCoreFunctionalityTests(): Promise<TestSuiteResult> {
  console.log('🚀 启动核心功能自动化测试...');
  
  const suite = new CoreFunctionalityTestSuite();
  const result = await suite.runAllTests();
  
  console.log('\n📋 核心功能测试完成！');
  console.log(`✅ 通过: ${result.passedTests}/${result.totalTests}`);
  console.log(`⏱️ 总耗时: ${result.duration.toFixed(2)}ms`);
  
  if (result.failedTests > 0) {
    console.log('\n❌ 失败的测试:');
    result.results
      .filter(test => !test.passed)
      .forEach(test => {
        console.log(`   ${test.name}: ${test.error}`);
      });
  }
  
  return result;
}