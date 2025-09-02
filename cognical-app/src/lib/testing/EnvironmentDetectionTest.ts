/**
 * 环境检测验证脚本
 * 用于在Tauri环境下验证环境检测是否正确工作
 */

import { environmentService } from '../environment/EnvironmentService';
import { canUseSQLite } from '../utils';

export interface EnvironmentTestResult {
  testName: string;
  passed: boolean;
  details: any;
  error?: string;
}

export class EnvironmentDetectionTest {
  private results: EnvironmentTestResult[] = [];

  /**
   * 运行所有环境检测测试
   */
  async runAllTests(): Promise<EnvironmentTestResult[]> {
    console.log('🔍 开始环境检测验证测试...');
    
    this.results = [];
    
    // 测试基本环境信息
    await this.testBasicEnvironmentInfo();
    
    // 测试SQLite可用性检测
    await this.testSQLiteDetection();
    
    // 测试Tauri对象检测
    await this.testTauriObjectDetection();
    
    // 测试环境服务一致性
    await this.testEnvironmentServiceConsistency();
    
    // 输出测试结果
    this.printResults();
    
    return this.results;
  }

  /**
   * 测试基本环境信息
   */
  private async testBasicEnvironmentInfo(): Promise<void> {
    try {
      const envInfo = environmentService.getEnvironmentInfo();
      
      this.results.push({
        testName: '基本环境信息',
        passed: true,
        details: {
          isTauri: envInfo.isTauri,
          canUseSQLite: envInfo.canUseSQLite,
          canUseNotifications: envInfo.canUseNotifications,
          isDevMode: envInfo.isDevMode,
          tauriDetails: envInfo.tauriDetails
        }
      });
      
      console.log('✅ 基本环境信息获取成功');
    } catch (error) {
      this.results.push({
        testName: '基本环境信息',
        passed: false,
        details: null,
        error: error instanceof Error ? error.message : String(error)
      });
      
      console.error('❌ 基本环境信息获取失败:', error);
    }
  }

  /**
   * 测试SQLite可用性检测
   */
  private async testSQLiteDetection(): Promise<void> {
    try {
      const envServiceResult = environmentService.canUseSQLite();
      const utilsResult = canUseSQLite();
      
      const passed = envServiceResult === utilsResult;
      
      this.results.push({
        testName: 'SQLite可用性检测',
        passed,
        details: {
          environmentService: envServiceResult,
          utils: utilsResult,
          consistent: passed
        },
        error: passed ? undefined : 'environmentService和utils的检测结果不一致'
      });
      
      if (passed) {
        console.log('✅ SQLite可用性检测一致:', envServiceResult);
      } else {
        console.error('❌ SQLite可用性检测不一致:', { envServiceResult, utilsResult });
      }
    } catch (error) {
      this.results.push({
        testName: 'SQLite可用性检测',
        passed: false,
        details: null,
        error: error instanceof Error ? error.message : String(error)
      });
      
      console.error('❌ SQLite可用性检测失败:', error);
    }
  }

  /**
   * 测试Tauri对象检测
   */
  private async testTauriObjectDetection(): Promise<void> {
    try {
      const hasWindow = typeof window !== 'undefined';
      const hasTauriObject = hasWindow && !!(window as any).__TAURI__;
      const hasTauriInternals = hasWindow && !!(window as any).__TAURI_INTERNALS__;
      const hasTauriInvoke = hasWindow && typeof (window as any).__TAURI_INVOKE__ === 'function';
      
      let tauriObjectDetails = null;
      if (hasTauriObject) {
        const tauri = (window as any).__TAURI__;
        tauriObjectDetails = {
          hasCore: !!tauri.core,
          hasInvoke: typeof tauri.core?.invoke === 'function',
          hasSQLPlugin: !!(tauri.sql || tauri.plugins?.sql),
          hasNotificationPlugin: !!(tauri.notification || tauri.plugins?.notification)
        };
      }
      
      this.results.push({
        testName: 'Tauri对象检测',
        passed: true,
        details: {
          hasWindow,
          hasTauriObject,
          hasTauriInternals,
          hasTauriInvoke,
          userAgent: hasWindow ? navigator.userAgent : 'N/A',
          tauriObjectDetails
        }
      });
      
      console.log('✅ Tauri对象检测完成');
    } catch (error) {
      this.results.push({
        testName: 'Tauri对象检测',
        passed: false,
        details: null,
        error: error instanceof Error ? error.message : String(error)
      });
      
      console.error('❌ Tauri对象检测失败:', error);
    }
  }

  /**
   * 测试环境服务一致性
   */
  private async testEnvironmentServiceConsistency(): Promise<void> {
    try {
      // 多次调用检测方法，确保结果一致
      const results = [];
      for (let i = 0; i < 5; i++) {
        results.push({
          isTauri: environmentService.isTauriEnvironment(),
          canUseSQLite: environmentService.canUseSQLite(),
          canUseNotifications: environmentService.canUseNotifications()
        });
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // 检查结果是否一致
      const firstResult = results[0];
      const allConsistent = results.every(result => 
        result.isTauri === firstResult.isTauri &&
        result.canUseSQLite === firstResult.canUseSQLite &&
        result.canUseNotifications === firstResult.canUseNotifications
      );
      
      this.results.push({
        testName: '环境服务一致性',
        passed: allConsistent,
        details: {
          results,
          consistent: allConsistent
        },
        error: allConsistent ? undefined : '多次调用结果不一致'
      });
      
      if (allConsistent) {
        console.log('✅ 环境服务一致性检测通过');
      } else {
        console.error('❌ 环境服务一致性检测失败:', results);
      }
    } catch (error) {
      this.results.push({
        testName: '环境服务一致性',
        passed: false,
        details: null,
        error: error instanceof Error ? error.message : String(error)
      });
      
      console.error('❌ 环境服务一致性检测失败:', error);
    }
  }

  /**
   * 打印测试结果
   */
  private printResults(): void {
    console.log('\n📊 环境检测验证结果:');
    console.log('=' .repeat(50));
    
    let passedCount = 0;
    
    this.results.forEach((result, index) => {
      const status = result.passed ? '✅ 通过' : '❌ 失败';
      console.log(`${index + 1}. ${result.testName}: ${status}`);
      
      if (result.passed) {
        passedCount++;
      } else if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
      
      if (result.details) {
        console.log('   详情:', JSON.stringify(result.details, null, 2));
      }
      
      console.log('');
    });
    
    console.log(`总结: ${passedCount}/${this.results.length} 项测试通过`);
    console.log('=' .repeat(50));
  }
}

/**
 * 运行环境检测验证测试的便捷函数
 */
export async function runEnvironmentDetectionTest(): Promise<EnvironmentTestResult[]> {
  const test = new EnvironmentDetectionTest();
  return await test.runAllTests();
}

// 导出到全局作用域，方便在控制台调用
if (typeof window !== 'undefined') {
  (window as any).runEnvironmentDetectionTest = runEnvironmentDetectionTest;
  console.log('💡 环境检测测试已加载，可在控制台运行: runEnvironmentDetectionTest()');
}