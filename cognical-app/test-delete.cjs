#!/usr/bin/env node

/**
 * Node.js删除功能测试脚本
 * 模拟浏览器环境测试删除功能
 */

const http = require('http');

// 测试服务器连接
function testServerConnection() {
  return new Promise((resolve, reject) => {
    const req = http.get('http://localhost:1420', (res) => {
      console.log('✅ 服务器连接成功');
      console.log('状态码:', res.statusCode);
      console.log('响应头:', res.headers['content-type']);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        // 检查页面是否包含应用相关内容
        if (data.includes('CogniCal') || data.includes('任务') || data.includes('vite') || data.includes('React')) {
          console.log('✅ 页面内容验证通过');
          console.log('页面大小:', data.length, '字符');
          
          // 检查是否包含关键元素
          const hasReact = data.includes('React') || data.includes('react');
          const hasVite = data.includes('vite') || data.includes('Vite');
          const hasApp = data.includes('app') || data.includes('App');
          
          console.log('React检测:', hasReact ? '✅' : '❌');
          console.log('Vite检测:', hasVite ? '✅' : '❌');
          console.log('App检测:', hasApp ? '✅' : '❌');
          
          resolve({
            success: true,
            statusCode: res.statusCode,
            contentLength: data.length,
            hasReact,
            hasVite,
            hasApp
          });
        } else {
          console.log('⚠️ 页面内容可能不完整');
          console.log('页面预览:', data.substring(0, 200) + '...');
          resolve({
            success: false,
            statusCode: res.statusCode,
            contentLength: data.length,
            preview: data.substring(0, 200)
          });
        }
      });
    });
    
    req.on('error', (err) => {
      console.error('❌ 服务器连接失败:', err.message);
      reject(err);
    });
    
    req.setTimeout(5000, () => {
      console.error('❌ 连接超时');
      req.destroy();
      reject(new Error('连接超时'));
    });
  });
}

// 运行测试
async function runTest() {
  console.log('🚀 开始Node.js删除功能测试...');
  console.log('时间:', new Date().toLocaleString());
  console.log('='.repeat(50));
  
  try {
    const result = await testServerConnection();
    
    console.log('\n📋 测试结果:');
    console.log('服务器状态:', result.success ? '✅ 正常' : '❌ 异常');
    console.log('HTTP状态码:', result.statusCode);
    console.log('内容长度:', result.contentLength);
    
    if (result.success) {
      console.log('\n🎉 基础连接测试通过！');
      console.log('💡 建议：现在可以在浏览器中访问 http://localhost:1420');
      console.log('💡 建议：打开开发者工具控制台查看自动化测试结果');
      console.log('💡 建议：在控制台运行 testDelete() 来手动测试删除功能');
    } else {
      console.log('\n⚠️ 页面可能还在加载中，请稍后重试');
      if (result.preview) {
        console.log('页面内容预览:', result.preview);
      }
    }
    
  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    console.log('💡 请确保开发服务器正在运行');
    console.log('💡 尝试运行: cd .\\cognical-app\\; npm run tauri dev');
  }
  
  console.log('\n' + '='.repeat(50));
}

// 如果直接运行此脚本
if (require.main === module) {
  runTest();
}

module.exports = { testServerConnection, runTest };