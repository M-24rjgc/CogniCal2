import { useEffect, useCallback } from "react";

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  action: () => void;
  description: string;
  category?: string;
}

export const useKeyboardShortcuts = (shortcuts: KeyboardShortcut[]) => {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // 忽略在输入框中的快捷键
      const target = event.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.contentEditable === "true"
      ) {
        return;
      }

      const matchingShortcut = shortcuts.find((shortcut) => {
        return (
          shortcut.key.toLowerCase() === event.key.toLowerCase() &&
          !!shortcut.ctrlKey === event.ctrlKey &&
          !!shortcut.altKey === event.altKey &&
          !!shortcut.shiftKey === event.shiftKey
        );
      });

      if (matchingShortcut) {
        event.preventDefault();
        matchingShortcut.action();
      }
    },
    [shortcuts]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleKeyDown]);
};

// 预定义的快捷键配置
export const getDefaultShortcuts = (actions: {
  goToDashboard: () => void;
  goToCalendar: () => void;
  goToTaskList?: () => void;
  goToTasks: () => void;
  goToAIAssistant: () => void;
  goToAnalytics: () => void;
  goToSettings: () => void;
  toggleTheme?: () => void;
  showHelp?: () => void;
  newTask?: () => void;
  search?: () => void;
}): KeyboardShortcut[] => [
  {
    key: "1",
    ctrlKey: true,
    action: actions.goToDashboard,
    description: "打开仪表板",
    category: "导航",
  },
  {
    key: "2",
    ctrlKey: true,
    action: actions.goToCalendar,
    description: "打开日程视图",
    category: "导航",
  },
  {
    key: "3",
    ctrlKey: true,
    action: actions.goToTaskList || (() => {}),
    description: "打开任务列表",
    category: "导航",
  },
  {
    key: "4",
    ctrlKey: true,
    action: actions.goToTasks,
    description: "打开任务详情",
    category: "导航",
  },
  {
    key: "5",
    ctrlKey: true,
    action: actions.goToAIAssistant,
    description: "打开AI助手",
    category: "导航",
  },
  {
    key: "6",
    ctrlKey: true,
    action: actions.goToAnalytics,
    description: "打开统计分析",
    category: "导航",
  },
  {
    key: "7",
    ctrlKey: true,
    action: actions.goToSettings,
    description: "打开设置",
    category: "导航",
  },
  {
    key: "n",
    ctrlKey: true,
    action: actions.newTask || (() => {}),
    description: "创建新任务",
    category: "任务",
  },
  {
    key: "k",
    ctrlKey: true,
    action: actions.search || (() => {}),
    description: "搜索",
    category: "通用",
  },
  {
    key: "h",
    ctrlKey: true,
    action: actions.showHelp || (() => {}),
    description: "显示帮助",
    category: "通用",
  },
  {
    key: "t",
    ctrlKey: true,
    action: actions.toggleTheme || (() => {}),
    description: "切换主题",
    category: "外观",
  },
];
