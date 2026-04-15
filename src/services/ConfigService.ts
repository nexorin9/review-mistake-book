/**
 * 配置管理服务
 * 提供配置的加载、保存、获取和设置功能
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { Config } from '../models/types';

// 默认配置
const DEFAULT_CONFIG: Config = {
  dataDir: 'data',
  dateFormat: 'YYYY-MM-DD',
  defaultPageSize: 20,
  autoBackup: true,
  maxBackups: 10,
};

// 配置文件名
const CONFIG_FILE_NAME = '.review-mistake-book.json';

/**
 * 获取配置目录路径 (~/.review-mistake-book.json 所在目录)
 */
export function getConfigDir(): string {
  return os.homedir();
}

/**
 * 获取配置文件完整路径
 */
export function getConfigPath(): string {
  return path.join(getConfigDir(), CONFIG_FILE_NAME);
}

/**
 * 加载配置文件
 * 如果文件不存在，返回默认配置
 */
export async function loadConfig(): Promise<Config> {
  const configPath = getConfigPath();

  try {
    const data = await fs.readJson(configPath);
    // 合并默认配置，确保所有字段都存在
    return {
      ...DEFAULT_CONFIG,
      ...data,
    } as Config;
  } catch (error) {
    // 文件不存在或解析错误，返回默认配置
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ...DEFAULT_CONFIG };
    }
    // JSON 解析错误或其他错误，使用默认配置
    console.warn(`配置文件读取失败，使用默认配置: ${(error as Error).message}`);
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * 保存配置到文件
 */
export async function saveConfig(config: Config): Promise<void> {
  const configPath = getConfigPath();
  const configDir = getConfigDir();

  // 确保配置目录存在
  await fs.ensureDir(configDir);

  // 写入配置文件
  await fs.writeJson(configPath, config, { spaces: 2 });
}

/**
 * 获取指定配置项的值
 */
export async function getConfig(key: keyof Config): Promise<any> {
  const config = await loadConfig();
  return config[key];
}

/**
 * 设置指定配置项的值
 */
export async function setConfig(key: keyof Config, value: any): Promise<void> {
  const config = await loadConfig();

  // 类型安全的配置更新
  switch (key) {
    case 'dataDir':
      config.dataDir = String(value);
      break;
    case 'dateFormat':
      config.dateFormat = String(value);
      break;
    case 'defaultPageSize':
      const pageSize = parseInt(String(value), 10);
      if (isNaN(pageSize) || pageSize < 1 || pageSize > 100) {
        throw new Error('分页大小必须在 1-100 之间');
      }
      config.defaultPageSize = pageSize;
      break;
    case 'autoBackup':
      config.autoBackup = Boolean(value);
      break;
    case 'maxBackups':
      const maxBackups = parseInt(String(value), 10);
      if (isNaN(maxBackups) || maxBackups < 1 || maxBackups > 100) {
        throw new Error('最大备份数量必须在 1-100 之间');
      }
      config.maxBackups = maxBackups;
      break;
    default:
      throw new Error(`未知配置项: ${key}`);
  }

  await saveConfig(config);
}

/**
 * 重置配置为默认值
 */
export async function resetConfig(): Promise<void> {
  await saveConfig({ ...DEFAULT_CONFIG });
}

/**
 * 获取所有配置项的说明
 */
export function getConfigDescriptions(): Record<string, string> {
  return {
    dataDir: '数据存储目录（相对路径或绝对路径）',
    dateFormat: '日期显示格式（如 YYYY-MM-DD）',
    defaultPageSize: '列表默认分页大小（1-100）',
    autoBackup: '是否在保存前自动备份（true/false）',
    maxBackups: '最大保留备份数量（1-100）',
    searchHistory: '搜索历史记录（自动维护）',
    fuzzySearchEnabled: '是否默认启用模糊搜索（true/false）',
  };
}

/**
 * 验证配置值是否有效
 */
export function validateConfigValue(
  key: keyof Config,
  value: any
): { valid: boolean; error?: string } {
  switch (key) {
    case 'dataDir':
      if (!value || typeof value !== 'string' || value.trim() === '') {
        return { valid: false, error: '数据目录不能为空' };
      }
      return { valid: true };
    case 'dateFormat':
      if (!value || typeof value !== 'string' || value.trim() === '') {
        return { valid: false, error: '日期格式不能为空' };
      }
      return { valid: true };
    case 'defaultPageSize':
      const pageSize = parseInt(String(value), 10);
      if (isNaN(pageSize) || pageSize < 1 || pageSize > 100) {
        return { valid: false, error: '分页大小必须在 1-100 之间' };
      }
      return { valid: true };
    case 'autoBackup':
      if (value !== true && value !== false && value !== 'true' && value !== 'false') {
        return { valid: false, error: '自动备份值必须是 true 或 false' };
      }
      return { valid: true };
    case 'maxBackups':
      const maxBackups = parseInt(String(value), 10);
      if (isNaN(maxBackups) || maxBackups < 1 || maxBackups > 100) {
        return { valid: false, error: '最大备份数量必须在 1-100 之间' };
      }
      return { valid: true };
    default:
      return { valid: false, error: `未知配置项: ${key}` };
  }
}

// 导出所有函数
export default {
  getConfigDir,
  getConfigPath,
  loadConfig,
  saveConfig,
  getConfig,
  setConfig,
  resetConfig,
  getConfigDescriptions,
  validateConfigValue,
};
