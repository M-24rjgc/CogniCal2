/**
 * 版本管理工具
 * 统一从package.json获取版本信息
 */

// 导入package.json获取版本信息
import packageJson from '../../../package.json';

/**
 * 获取应用版本号
 * @returns 应用版本号
 */
export function getAppVersion(): string {
  return packageJson.version;
}

/**
 * 获取应用名称
 * @returns 应用名称
 */
export function getAppName(): string {
  return packageJson.name;
}

/**
 * 获取完整的应用信息
 * @returns 包含名称和版本的对象
 */
export function getAppInfo() {
  return {
    name: packageJson.name,
    version: packageJson.version,
    displayName: 'CogniCal'
  };
}

/**
 * 比较版本号
 * @param version1 版本号1
 * @param version2 版本号2
 * @returns 1: version1 > version2, 0: 相等, -1: version1 < version2
 */
export function compareVersions(version1: string, version2: string): number {
  const v1Parts = version1.split('.').map(Number);
  const v2Parts = version2.split('.').map(Number);
  
  const maxLength = Math.max(v1Parts.length, v2Parts.length);
  
  for (let i = 0; i < maxLength; i++) {
    const v1Part = v1Parts[i] || 0;
    const v2Part = v2Parts[i] || 0;
    
    if (v1Part > v2Part) return 1;
    if (v1Part < v2Part) return -1;
  }
  
  return 0;
}