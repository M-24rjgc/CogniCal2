# CogniCal - 智能日程助手

> 基于 AI 驱动的现代化桌面任务管理应用

CogniCal 是一个功能完整的智能日程管理助手，采用 Tauri 2 + React 19 + TypeScript 技术栈构建。它不仅提供传统的任务管理功能，还集成了 AI 分析、智能调度、数据可视化等高级特性，为用户提供个性化的生产力提升解决方案。

## ✨ 核心特性

### 🎯 智能任务管理
- **自然语言解析**: 支持自然语言输入创建任务，AI 自动解析优先级、时间等信息
- **智能调度**: 基于个人偏好和历史数据的智能任务安排
- **多维度管理**: 支持状态、优先级、分类、标签等多维度任务组织
- **批量操作**: 高效的批量编辑、删除、状态切换功能

### 📊 数据驱动洞察
- **实时统计**: 任务完成率、时间分布、效率趋势等多维度统计
- **可视化图表**: 基于 Chart.js 的交互式数据可视化
- **生产力分析**: AI 驱动的个人生产力模式分析和建议
- **历史追踪**: 完整的任务历史记录和时间线追踪

### 🤖 AI 智能助手
- **任务优化建议**: 基于工作模式的个性化任务安排建议
- **时间冲突检测**: 自动识别并提供解决方案
- **效率提升建议**: 根据历史数据提供工作效率优化建议
- **智能提醒**: 基于任务重要性和个人习惯的智能通知

### 🎨 现代化用户体验
- **响应式设计**: 完美适配桌面、平板、移动端，基于 `useResponsive.ts` Hook
- **快捷键支持**: 全面的键盘快捷键操作，通过 `useKeyboardShortcuts.ts` 实现
- **用户引导**: 新用户友好的交互式引导系统
- **主题系统**: 支持浅色/深色主题切换，集成外观设置面板
- **智能搜索**: 高级任务搜索功能，支持多维度过滤
- **标签管理**: 完整的标签和分类管理系统
- **增强通知**: 自定义通知系统，支持多种通知类型

## 🏗️ 技术架构

### 前端技术栈
```
React 19.1        # 最新的 React 框架，支持并发特性
TypeScript 5.8    # 类型安全的 JavaScript 超集
Vite 7.1          # 极速的前端构建工具
Tailwind CSS 3.4  # 实用优先的 CSS 框架
shadcn/ui        # 现代化的 React 组件库
Radix UI         # 无障碍的底层 UI 原语
```

### 桌面应用技术栈
```
Tauri 2.7         # 轻量级的桌面应用框架
Rust 1.88         # 高性能的系统编程语言
SQLite           # 嵌入式关系数据库
```

### 状态管理与工具
```
Zustand 5.0      # 轻量级状态管理库
Lucide React     # 美观的图标库
DnD Kit 6.3      # 拖拽功能实现
OpenAI 5.16      # AI 功能集成
Chart.js         # 数据可视化图表
```

## 📁 项目结构

```
cognical-app/
├── src/
│   ├── components/              # React 组件
│   │   ├── ui/                 # 基础 UI 组件 (shadcn/ui)
│   │   ├── Dashboard.tsx       # 仪表板组件
│   │   ├── CalendarView.tsx    # 日历视图组件
│   │   ├── IntegratedTaskManager.tsx  # 任务管理器
│   │   ├── AIAssistant.tsx     # AI 助手组件
│   │   ├── Analytics.tsx       # 数据分析组件
│   │   ├── Settings.tsx        # 设置页面
│   │   ├── UserGuide.tsx       # 用户引导组件
│   │   ├── TaskCharts.tsx      # 任务图表组件
│   │   ├── ProductivityAnalysis.tsx # 生产力分析
│   │   ├── TagManager.tsx      # 标签管理器
│   │   ├── ErrorBoundary.tsx   # 错误边界组件
│   │   ├── TestRunner.tsx      # 测试运行器
│   │   └── ...                 # 其他功能组件
│   ├── lib/                    # 核心业务逻辑
│   │   ├── ai/                 # AI 功能模块
│   │   │   ├── AIAnalyzer.ts           # AI 分析协调器
│   │   │   ├── NaturalLanguageProcessor.ts  # 自然语言处理
│   │   │   ├── TaskScheduler.ts        # 智能任务调度
│   │   │   └── PreferenceManager.ts    # 个人偏好管理
│   │   ├── db/                 # 数据库服务
│   │   │   ├── DatabaseService.ts      # 数据库操作封装
│   │   │   └── initDatabase.ts         # 数据库初始化
│   │   ├── notifications/      # 通知系统
│   │   ├── environment/        # 环境检测
│   │   ├── config/            # 配置管理
│   │   ├── cache/             # 缓存系统
│   │   ├── performance/       # 性能监控
│   │   └── utils/             # 工具函数
│   ├── store/                  # 状态管理
│   │   └── useTaskStore.ts     # 任务状态管理
│   ├── types/                  # TypeScript 类型定义
│   │   └── Task.ts             # 任务类型定义
│   ├── hooks/                  # 自定义 React Hooks
│   │   ├── useKeyboardShortcuts.ts  # 快捷键支持
│   │   ├── useResponsive.ts         # 响应式设计
│   │   ├── useNotifications.ts      # 通知管理
│   │   ├── useConfig.ts            # 配置管理
│   │   ├── useTaskStats.ts         # 任务统计
│   │   ├── useSmartTaskFilter.ts   # 智能任务过滤
│   │   └── ...                      # 其他 Hooks
│   ├── pages/                  # 页面组件
│   │   ├── AnalyticsPage.tsx   # 分析页面
│   │   ├── SearchPage.tsx      # 搜索页面
│   │   ├── StatisticsPage.tsx  # 统计页面
│   │   └── TagCategoryPage.tsx # 标签分类页面
│   ├── debug/                  # 调试工具
│   │   ├── TaskChartDebug.ts   # 图表调试
│   │   └── TaskChartTest.ts    # 图表测试
│   └── assets/                 # 静态资源
├── src-tauri/                  # Tauri 后端
│   ├── src/                    # Rust 源代码
│   ├── Cargo.toml             # Rust 依赖配置
│   └── tauri.conf.json        # Tauri 应用配置
├── public/                     # 公共资源
├── dist/                       # 构建输出
└── 配置文件...
```

## 🚀 快速开始

### 环境要求

- **Node.js**: >= 18.0.0 (推荐 20.0.0+，当前测试版本: 23.10.0)
- **Rust**: >= 1.70.0 (当前测试版本: 1.88.0)
- **操作系统**: Windows 10+, macOS 10.15+, Linux (Ubuntu 18.04+)

### 安装与运行

```bash
# 1. 克隆项目
git clone <repository-url>
cd CogniCal2/cognical-app

# 2. 安装前端依赖
npm install

# 3. 开发模式运行
npm run tauri dev

# 4. 构建生产版本
npm run tauri build
```

### 开发服务器

```bash
# 启动前端开发服务器 (http://localhost:1420)
npm run dev

# 启动 Tauri 开发模式 (包含热重载)
npm run tauri dev

# Windows PowerShell 用户注意：
# 如果遇到执行策略问题，请先运行：
# Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## 🎮 使用指南

### 快捷键操作

| 快捷键 | 功能 |
|--------|------|
| `Ctrl + 1` | 切换到仪表板 |
| `Ctrl + 2` | 切换到日程视图 |
| `Ctrl + 3` | 切换到任务管理 |
| `Ctrl + 4` | 切换到数据分析 |
| `Ctrl + 5` | 切换到 AI 助手 |
| `Ctrl + 6` | 切换到设置 |
| `Ctrl + N` | 创建新任务 |
| `Ctrl + K` | 搜索任务 |
| `Ctrl + H` | 显示快捷键帮助 |

### 任务管理

1. **创建任务**: 支持自然语言输入，如 "明天下午3点开会，高优先级"
2. **任务状态**: 待处理 → 进行中 → 已完成 / 已取消
3. **优先级管理**: 高 / 中 / 低 三级优先级
4. **标签分类**: 灵活的标签系统，支持颜色编码
5. **时间管理**: 截止日期、预估时间、实际用时追踪

### AI 助手功能

1. **智能解析**: 自动从自然语言中提取任务信息
2. **调度建议**: 基于个人习惯和工作负载的最优时间安排
3. **冲突检测**: 自动识别时间冲突并提供解决方案
4. **效率分析**: 个人生产力模式分析和改进建议

## 🔧 配置与自定义

### 数据存储

- **桌面环境**: SQLite 数据库 (`cognical.db`)
- **Web 环境**: localStorage (开发/测试用)
- **数据同步**: 支持导入/导出功能

### 通知设置

- **桌面通知**: 基于 Tauri 通知插件
- **任务提醒**: 可配置的提前提醒时间
- **完成庆祝**: 任务完成时的成就反馈

### 主题定制

- **颜色方案**: 支持浅色/深色主题
- **字体设置**: 可调节字体大小和字体族
- **布局选项**: 侧边栏折叠、密度调节等

## 📊 数据分析功能

### 统计图表

1. **任务趋势图**: 最近 30 天的任务创建和完成趋势
2. **状态分布图**: 当前任务的状态分布统计
3. **优先级分析**: 不同优先级任务的分布和完成情况
4. **效率趋势**: 最近 8 周的完成率变化趋势
5. **时间分析**: 任务耗时分布和效率热力图

### 生产力洞察

- **最佳工作时段**: 基于历史数据的个人高效时段分析
- **任务模式识别**: 识别个人的任务处理模式和习惯
- **瓶颈分析**: 找出影响效率的关键因素
- **改进建议**: AI 驱动的个性化效率提升建议

## 🧪 测试与调试

### 🧪 测试与调试

### 自动化测试

项目包含完整的测试套件：

```bash
# 运行核心功能测试
npm run test

# 浏览器环境测试 (开发者控制台)
testDelete()  # 测试删除功能
```

### 调试工具

- **内置测试运行器**: `TestRunner.tsx` 组件提供可视化测试界面
- **图表调试工具**: 专门的 `TaskChartDebug.ts` 和 `TaskChartTest.ts` 调试模块
- **数据库测试**: `DatabaseTest.tsx` 组件用于数据库功能测试
- **通知测试**: `NotificationTest.tsx` 组件用于通知系统测试
- **设置测试**: `SettingsTest.tsx` 组件用于设置功能测试
- **错误边界**: `ErrorBoundary.tsx` 优雅的错误处理和恢复机制
- **性能监控**: 实时性能指标监控
- **日志系统**: 详细的操作日志和错误追踪

## 🔒 安全与隐私

### 数据安全

- **本地存储**: 所有数据存储在本地，不上传到云端
- **数据加密**: 敏感信息采用加密存储
- **备份恢复**: 支持数据备份和恢复功能

### 隐私保护

- **无网络依赖**: 核心功能完全离线运行
- **权限最小化**: 仅请求必要的系统权限
- **透明度**: 开源代码，完全透明的数据处理逻辑

## 📦 构建与分发

### 构建输出

```bash
# 在 cognical-app 目录下运行
npm run tauri build
```

生成文件：
- **Windows**: `CogniCal_0.1.1_x64-setup.exe` (NSIS 安装包)
- **Windows**: `CogniCal_0.1.1_x64_en-US.msi` (MSI 安装包)
- **macOS**: `CogniCal.app` (应用程序包)
- **Linux**: `cognical-app` (AppImage/deb/rpm)

构建文件位置：`src-tauri/target/release/bundle/`

### 性能优化

- **代码分割**: 按功能模块自动分割代码
- **懒加载**: 组件和路由的按需加载
- **缓存策略**: 智能的数据缓存和失效机制
- **资源压缩**: 自动的资源压缩和优化

## 🤝 开发指南

### 添加新功能

1. **组件开发**: 在 `src/components/` 中创建新组件
2. **状态管理**: 在 `src/store/` 中添加相关状态逻辑
3. **类型定义**: 在 `src/types/` 中定义 TypeScript 类型
4. **路由注册**: 在 `src/App.tsx` 中注册新页面

### 代码规范

- **TypeScript**: 严格的类型检查，禁用 `any` 类型
- **ESLint**: 代码质量和风格检查
- **Prettier**: 自动代码格式化
- **Husky**: Git hooks 确保代码质量

### 贡献指南

1. Fork 项目并创建功能分支
2. 遵循现有的代码风格和架构模式
3. 添加必要的测试用例
4. 更新相关文档
5. 提交 Pull Request

## 📈 性能特性

### 运行时性能

- **React 19**: 利用最新的并发特性和优化
- **Zustand**: 轻量级状态管理，最小化重渲染
- **虚拟化**: 大数据列表的虚拟滚动
- **防抖节流**: 搜索和输入的性能优化

### 内存管理

- **缓存策略**: 智能的 LRU 缓存机制
- **内存监控**: 实时内存使用监控
- **垃圾回收**: 及时清理无用的缓存和监听器
- **资源释放**: 组件卸载时的资源清理

## 🌟 版本信息

**当前版本**: 0.1.1

### 版本历史

- **v0.1.1**: 用户体验优化、错误修复、性能提升
- **v0.1.0**: 初始版本，核心功能实现

### 路线图

- **v0.2.0**: 云同步功能、团队协作
- **v0.3.0**: 插件系统、第三方集成
- **v1.0.0**: 稳定版本发布

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 🙏 致谢

感谢以下开源项目的支持：

- [Tauri](https://tauri.app/) - 现代化的桌面应用框架
- [React](https://react.dev/) - 用户界面构建库
- [shadcn/ui](https://ui.shadcn.com/) - 现代化的 React 组件库
- [Tailwind CSS](https://tailwindcss.com/) - 实用优先的 CSS 框架
- [Zustand](https://zustand-demo.pmnd.rs/) - 轻量级状态管理

---

**CogniCal** - 让智能助力你的每一天 🚀