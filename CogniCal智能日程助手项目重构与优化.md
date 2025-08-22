# CogniCal智能日程助手项目重构与优化

## Core Features

- 智能日程管理

- AI驱动建议

- 通知系统

- 跨平台支持

- 状态管理

- 响应式UI

## Tech Stack

{
  "Web": {
    "arch": "react",
    "component": "mui"
  },
  "Desktop": "Tauri 2 + React + TypeScript",
  "State Management": "Zustand",
  "Styling": "Tailwind CSS + MUI",
  "Build Tool": "Vite"
}

## Design

采用Material Design 3.0设计系统，深蓝色主色调，卡片式布局，12列栅格系统，专业现代的用户界面设计

## Plan

Note: 

- [ ] is holding
- [/] is doing
- [X] is done

---

[ ] 项目结构审查和清理 - 扫描并删除空文件、未使用的资源和冗余依赖

[ ] TypeScript配置统一 - 修复类型错误，统一两个项目的TS配置

[ ] 建立共享组件库架构 - 创建packages目录，抽取公共组件和工具函数

[ ] MUI组件库集成 - 安装MUI依赖，配置主题系统

[ ] 核心组件迁移 - 将shadcn组件逐步迁移到MUI组件

[ ] 状态管理优化 - 重构Zustand store，建立统一的数据流

[ ] AI模块功能完善 - 实现智能日程分析和建议功能

[ ] 通知系统重构 - 优化桌面通知和应用内提醒机制

[ ] 日程管理核心功能 - 完善CRUD操作和日历视图

[ ] 响应式布局优化 - 确保桌面和Web版本的UI一致性

[ ] 性能优化和测试 - 代码分割、懒加载和单元测试

[ ] 构建和打包优化 - 统一构建流程，优化打包体积
