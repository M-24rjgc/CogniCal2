import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  
  // 定义全局变量以支持Node.js模块在浏览器中运行
  define: {
    global: 'globalThis',
    'process.env': {},
    'process.platform': '"browser"',
    'process.version': '"v18.0.0"',
  },

  // 构建优化配置
  build: {
    // 启用代码分割
    rollupOptions: {
      output: {
        // 手动分割代码块
        manualChunks: {
          // React 相关库单独打包
          'react-vendor': ['react', 'react-dom'],
          // UI 组件库单独打包
          'ui-vendor': ['lucide-react', '@radix-ui/react-toast'],
          // 工具库单独打包
          'utils-vendor': ['clsx', 'tailwind-merge'],
          // Zustand 状态管理单独打包
          'store-vendor': ['zustand'],
          // AI 相关功能单独打包
          'ai-modules': [
            './src/lib/ai/AIAnalyzer.ts',
            './src/lib/ai/NaturalLanguageProcessor.ts',
            './src/lib/ai/TaskScheduler.ts',
            './src/lib/ai/PreferenceManager.ts'
          ],
          // 数据库相关功能单独打包
          'db-modules': [
            './src/lib/db/DatabaseService.ts',
            './src/lib/db/initDatabase.ts'
          ]
        },
        // 优化文件名
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]'
      }
    },
    // 启用压缩
    minify: 'terser',
    terserOptions: {
      compress: {
        // 移除 console.log
        drop_console: true,
        // 移除 debugger
        drop_debugger: true,
        // 移除未使用的代码
        dead_code: true
      }
    },
    // 设置 chunk 大小警告限制
    chunkSizeWarningLimit: 1000,
    // 启用 CSS 代码分割
    cssCodeSplit: true
  },

  // 开发服务器优化
  server: {
    port: 1420,
    strictPort: true,
    allowedHosts: true as const,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 忽略不必要的文件监听
      ignored: ["**/src-tauri/**", "**/node_modules/**", "**/.git/**"],
    },
    // 代理配置，解决浏览器环境下的CORS问题
    proxy: {
      // 代理LM Studio API请求
      '/api/lmstudio': {
        target: 'http://localhost:1234',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/lmstudio/, ''),
        configure: (proxy, _options) => {
          proxy.on('error', (err, _req, _res) => {
            console.log('LM Studio代理错误:', err);
          });
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            console.log('代理请求:', req.method, req.url, '-> LM Studio');
            // 确保正确设置Content-Type
            if (req.method === 'POST') {
              proxyReq.setHeader('Content-Type', 'application/json');
            }
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // 设置CORS头
            proxyRes.headers['Access-Control-Allow-Origin'] = '*';
            proxyRes.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
            proxyRes.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
          });
        }
      }
    }
  },

  // 优化依赖预构建
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'lucide-react',
      'zustand',
      'clsx',
      'tailwind-merge'
    ],
    exclude: ['@tauri-apps/api', 'winston', 'winston-transport']
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
}));
