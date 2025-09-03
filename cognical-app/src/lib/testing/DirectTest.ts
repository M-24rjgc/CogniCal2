/**
 * 直接执行的核心功能测试
 * 可以在开发者控制台直接运行
 */

import { useTaskStore } from '../../store/useTaskStore';
import { directDeleteConfirm } from '../dialog/DirectDeleteConfirm';

// 等待一小段时间，确保异步操作完成
const wait = (ms: number = 100) => new Promise(resolve => setTimeout(resolve, ms));

export async function testCoreFunctionality() {
  console.log('🚀 开始核心功能测试...');
  
  let testsPassed = 0;
  let testsFailed = 0;
  const failures: string[] = [];
  
  try {
    // 获取初始状态
    const { addTask, updateTask, deleteTask, tasks: initialTasks } = useTaskStore.getState();
    const initialCount = initialTasks.length;
    console.log('📊 初始任务数量:', initialCount);
    
    // 测试 1: 任务创建
    console.log('\n🧪 测试 1: 任务创建');
    try {
      const now = new Date().toISOString();
      const newTask = await addTask({
        title: '自动测试任务',
        description: '这是自动化测试创建的任务',
        status: 'pending',
        priority: 'medium',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
        estimatedTime: 60,
        tags: ['测试', '自动化'],
        createdAt: now,
        updatedAt: now
      });
      
      await wait(200);
      
      const { tasks: afterAdd } = useTaskStore.getState();
      const createdTask = afterAdd.find(t => t.title === '自动测试任务');
      
      if (afterAdd.length === initialCount + 1 && createdTask) {
        console.log('✅ 任务创建测试通过');
        testsPassed++;
      } else {
        throw new Error(`任务创建失败，期望数量：${initialCount + 1}，实际：${afterAdd.length}`);
      }
    } catch (error) {
      console.error('❌ 任务创建测试失败:', error);
      testsFailed++;
      failures.push('任务创建: ' + (error as Error).message);
    }
    
    // 测试 2: 任务编辑
    console.log('\n🧪 测试 2: 任务编辑');
    try {
      const { tasks } = useTaskStore.getState();
      const testTask = tasks.find(t => t.title === '自动测试任务');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      await updateTask(String(testTask.id), {
        title: '自动测试任务-已编辑',
        priority: 'high',
        estimatedTime: 120
      });
      
      await wait(200);
      
      const { tasks: afterEdit } = useTaskStore.getState();
      const editedTask = afterEdit.find(t => t.id === testTask.id);
      
      if (editedTask && 
          editedTask.title === '自动测试任务-已编辑' && 
          editedTask.priority === 'high' &&
          editedTask.estimatedTime === 120) {
        console.log('✅ 任务编辑测试通过');
        testsPassed++;
      } else {
        throw new Error('任务编辑验证失败');
      }
    } catch (error) {
      console.error('❌ 任务编辑测试失败:', error);
      testsFailed++;
      failures.push('任务编辑: ' + (error as Error).message);
    }
    
    // 测试 3: 状态切换
    console.log('\n🧪 测试 3: 状态切换');
    try {
      const { tasks } = useTaskStore.getState();
      const testTask = tasks.find(t => t.title === '自动测试任务-已编辑');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      // pending -> in-progress
      await updateTask(String(testTask.id), { status: 'in-progress' });
      await wait(100);
      
      let { tasks: currentTasks } = useTaskStore.getState();
      let task = currentTasks.find(t => t.id === testTask.id);
      
      if (!task || task.status !== 'in-progress') {
        throw new Error('状态切换到进行中失败');
      }
      
      // in-progress -> completed
      await updateTask(String(testTask.id), { status: 'completed' });
      await wait(100);
      
      ({ tasks: currentTasks } = useTaskStore.getState());
      task = currentTasks.find(t => t.id === testTask.id);
      
      if (!task || task.status !== 'completed') {
        throw new Error('状态切换到已完成失败');
      }
      
      console.log('✅ 任务状态切换测试通过');
      testsPassed++;
    } catch (error) {
      console.error('❌ 任务状态切换测试失败:', error);
      testsFailed++;
      failures.push('状态切换: ' + (error as Error).message);
    }
    
    // 测试 4: 删除功能（重点测试）
    console.log('\n🧪 测试 4: 删除功能 (重点修复功能)');
    try {
      const { tasks } = useTaskStore.getState();
      const beforeDelete = tasks.length;
      const testTask = tasks.find(t => t.title === '自动测试任务-已编辑');
      
      if (!testTask) {
        throw new Error('找不到测试任务');
      }
      
      console.log('🗑️ 执行删除操作，任务ID:', testTask.id);
      
      // 测试直接删除确认
      const confirmResult = await directDeleteConfirm();
      if (!confirmResult) {
        throw new Error('删除确认函数应该返回 true');
      }
      
      // 执行删除
      await deleteTask(testTask.id.toString());
      await wait(300);
      
      const { tasks: afterDelete } = useTaskStore.getState();
      const deletedTask = afterDelete.find(t => t.id === testTask.id);
      
      if (afterDelete.length === beforeDelete - 1 && !deletedTask) {
        console.log('✅ 任务删除测试通过');
        testsPassed++;
      } else {
        throw new Error(`删除失败，删除前：${beforeDelete}，删除后：${afterDelete.length}，任务仍存在：${!!deletedTask}`);
      }
    } catch (error) {
      console.error('❌ 任务删除测试失败:', error);
      testsFailed++;
      failures.push('任务删除: ' + (error as Error).message);
    }
    
    // 测试 5: 批量操作
    console.log('\n🧪 测试 5: 批量操作');
    try {
      const { addTask, updateTask, deleteTask } = useTaskStore.getState();
      const createdTaskIds: number[] = [];
      
      // 创建3个测试任务
      const now = new Date().toISOString();
      for (let i = 1; i <= 3; i++) {
        const task = await addTask({
          title: `批量测试任务${i}`,
          description: '批量操作测试',
          status: 'pending',
          priority: 'medium',
          estimatedTime: 30,
          tags: ['批量测试'],
          createdAt: now,
          updatedAt: now
        });
        createdTaskIds.push(task.id);
        await wait(50);
      }
      
      let { tasks } = useTaskStore.getState();
      const batchTasks = tasks.filter(t => t.title.startsWith('批量测试任务'));
      
      if (batchTasks.length !== 3) {
        throw new Error(`批量创建失败，期望3个，实际${batchTasks.length}个`);
      }
      
      // 批量更新状态
      for (const task of batchTasks) {
        await updateTask(task.id.toString(), { status: 'in-progress' });
        await wait(200); // 增加等待时间以适应SQLite操作
      }
      
      // 批量删除
      for (const task of batchTasks) {
        await deleteTask(task.id.toString());
        await wait(500); // 大幅增加等待时间以确保SQLite事务完成
      }
      
      ({ tasks } = useTaskStore.getState());
      const remainingBatchTasks = tasks.filter(t => t.title.startsWith('批量测试任务'));
      
      if (remainingBatchTasks.length === 0) {
        console.log('✅ 批量操作测试通过');
        testsPassed++;
      } else {
        throw new Error('批量删除失败，仍有剩余任务');
      }
    } catch (error) {
      console.error('❌ 批量操作测试失败:', error);
      testsFailed++;
      failures.push('批量操作: ' + (error as Error).message);
    }
    
  } catch (error) {
    console.error('💥 测试执行出现意外错误:', error);
    testsFailed++;
    failures.push('测试执行: ' + (error as Error).message);
  }
  
  // 输出测试结果
  console.log('\n' + '='.repeat(50));
  console.log('📊 核心功能测试完成！');
  console.log('='.repeat(50));
  console.log(`📋 总测试数: ${testsPassed + testsFailed}`);
  console.log(`✅ 通过: ${testsPassed}`);
  console.log(`❌ 失败: ${testsFailed}`);
  console.log(`📈 成功率: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(2)}%`);
  
  if (testsFailed > 0) {
    console.log('\n❌ 失败详情:');
    failures.forEach(failure => {
      console.log(`   • ${failure}`);
    });
  } else {
    console.log('\n🎉 所有核心功能测试都通过了！');
    console.log('✨ 删除和编辑功能工作正常！');
  }
  
  return {
    passed: testsPassed,
    failed: testsFailed,
    total: testsPassed + testsFailed,
    failures,
    success: testsFailed === 0
  };
}

// 导出到全局变量（开发环境）
if (typeof window !== 'undefined') {
  (window as any).testCoreFunctionality = testCoreFunctionality;
}
