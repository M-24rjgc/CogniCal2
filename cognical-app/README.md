# CogniCal - 智能日程助手

CogniCal 是一个基于 Tauri、React 和 TypeScript 构建的智能日程管理助手，旨在帮助用户高效地管理任务、安排日程并提升工作效率。

## 功能特性

### 📋 任务管理

- 创建、编辑、删除任务
- 设置任务优先级（高/中/低）
- 任务状态管理（待处理/进行中/已完成/已取消）
- 任务分类和标签管理

### 📅 日程视图

- 直观的日历视图展示任务安排
- 拖拽调整任务时间
- 截止日期提醒功能

### 📊 数据分析

- 任务趋势图表（最近 30 天）
- 任务状态分布统计
- 优先级分布环形图
- 完成率趋势分析（最近 8 周）

### 🤖 AI 助手

- 智能任务建议
- 日程优化推荐
- 自然语言任务创建

### 🎯 用户体验优化

- 响应式设计，支持桌面端和移动端
- 快捷键操作支持
- 用户引导系统
- 智能通知和加载反馈

## 技术栈

### 前端技术

- **框架**: React 19 + TypeScript
- **构建工具**: Vite
- **UI 组件库**: shadcn/ui + Radix UI
- **状态管理**: Zustand
- **样式**: Tailwind CSS

### 桌面应用

- **框架**: Tauri 2
- **后端语言**: Rust
- **数据库**: SQLite（通过 Tauri 插件）

## 快速开始

### 开发环境

```bash
# 克隆项目
git clone <repository-url>
cd cognical-app

# 安装依赖
npm install

# 启动开发服务器
npm run tauri dev
```

### 生产构建

```bash
# 构建生产版本
npm run tauri build

# 生成的文件位置：
# - Windows可执行文件: src-tauri/target/release/cognical-app.exe
# - MSI安装包: src-tauri/target/release/bundle/msi/
# - NSIS安装包: src-tauri/target/release/bundle/nsis/
```

## 项目结构

```
src/
├── components/          # React组件
├── pages/               # 页面组件
├── store/               # Zustand状态管理
├── hooks/               # 自定义Hooks
├── lib/                 # 工具库和业务逻辑
├── types/               # TypeScript类型定义
├── debug/               # 调试工具
└── assets/              # 静态资源

src-tauri/
├── src/                 # Rust源代码
├── Cargo.toml           # Rust依赖配置
└── tauri.conf.json      # Tauri配置文件
```

## 核心功能模块

### 任务状态管理

使用 Zustand 进行全局状态管理，支持：

- 任务的增删改查
- 状态持久化
- 缓存优化
- SQLite 数据库集成

### 数据可视化

提供多种图表展示任务数据：

- 任务趋势图（柱状图）
- 状态分布图（进度条）
- 优先级分布图（环形图）
- 完成率趋势图（柱状图）

### AI 集成

AI 助手功能包括：

- 智能任务分析
- 日程优化建议
- 自然语言处理

## 快捷键

- `Ctrl + 1`: 仪表板
- `Ctrl + 2`: 日程视图
- `Ctrl + 3`: 任务管理
- `Ctrl + 4`: 数据分析
- `Ctrl + 5`: AI 助手
- `Ctrl + 6`: 设置
- `Ctrl + N`: 创建新任务
- `Ctrl + K`: 搜索
- `Ctrl + H`: 显示快捷键帮助

## 开发指南

### 添加新功能

1. 在`src/components/`中创建新组件
2. 在`src/store/`中添加相关状态管理逻辑
3. 在`src/App.tsx`中注册路由
4. 更新导航菜单（如需要）

### 数据库操作

使用 Tauri 插件进行 SQLite 数据库操作：

- 任务数据存储
- 统计数据维护
- 配置信息保存

### 测试

- 浏览器控制台测试
- 自动化测试脚本
- 手动功能验证

## 版本信息

当前版本: 0.1.1

## 许可证

[待定]

## 联系方式

如有问题或建议，请联系项目维护者。
