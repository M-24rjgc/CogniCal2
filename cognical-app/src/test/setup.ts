import '@testing-library/jest-dom';
import { vi } from 'vitest';

// 模拟Tauri API
const mockTauriApi = {
  invoke: vi.fn(),
  listen: vi.fn(),
  emit: vi.fn(),
  once: vi.fn(),
  unlisten: vi.fn(),
};

const mockTauriDialog = {
  open: vi.fn(),
  save: vi.fn(),
  message: vi.fn(),
  ask: vi.fn(),
  confirm: vi.fn(),
};

const mockTauriNotification = {
  sendNotification: vi.fn(),
  isPermissionGranted: vi.fn().mockResolvedValue(true),
  requestPermission: vi.fn().mockResolvedValue('granted'),
};

const mockTauriSql = {
  Database: {
    load: vi.fn(),
  },
};

const mockTauriHttp = {
  fetch: vi.fn(),
  Client: vi.fn(),
};

// 设置全局Tauri对象
(global as any).__TAURI__ = {
  invoke: mockTauriApi.invoke,
  listen: mockTauriApi.listen,
  emit: mockTauriApi.emit,
  once: mockTauriApi.once,
  unlisten: mockTauriApi.unlisten,
};

// 模拟Tauri插件
vi.mock('@tauri-apps/api/core', () => ({
  invoke: mockTauriApi.invoke,
}));

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: mockTauriDialog.open,
  save: mockTauriDialog.save,
  message: mockTauriDialog.message,
  ask: mockTauriDialog.ask,
  confirm: mockTauriDialog.confirm,
}));

vi.mock('@tauri-apps/plugin-notification', () => ({
  sendNotification: mockTauriNotification.sendNotification,
  isPermissionGranted: mockTauriNotification.isPermissionGranted,
  requestPermission: mockTauriNotification.requestPermission,
}));

vi.mock('@tauri-apps/plugin-sql', () => ({
  Database: {
    load: mockTauriSql.Database.load,
  },
}));

vi.mock('@tauri-apps/plugin-http', () => ({
  fetch: mockTauriHttp.fetch,
  Client: mockTauriHttp.Client,
}));

// 模拟Winston日志
vi.mock('winston', () => ({
  createLogger: vi.fn(() => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  })),
  format: {
    combine: vi.fn(),
    timestamp: vi.fn(),
    errors: vi.fn(),
    json: vi.fn(),
    printf: vi.fn(),
  },
  transports: {
    Console: vi.fn(),
  },
}));

// 模拟localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// 模拟sessionStorage
Object.defineProperty(window, 'sessionStorage', {
  value: localStorageMock,
});

// 模拟matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// 模拟ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// 模拟IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// 导出模拟对象供测试使用
export {
  mockTauriApi,
  mockTauriDialog,
  mockTauriNotification,
  mockTauriSql,
  mockTauriHttp,
  localStorageMock,
};