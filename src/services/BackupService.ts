/**
 * 数据备份服务
 * 提供数据备份、恢复和列表功能
 */

import * as fs from 'fs-extra';
import * as path from 'path';

export interface BackupInfo {
  timestamp: string;
  path: string;
  size: number;
  fileCount: number;
  createdAt: Date;
}

// 备份目录
const BACKUP_DIR = path.join(__dirname, '../../backup');
const MAX_BACKUPS = 10;

/**
 * 获取备份目录路径
 */
export function getBackupDir(): string {
  return BACKUP_DIR;
}

/**
 * 生成时间戳格式的备份文件名
 */
function generateTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const second = String(now.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}_${hour}${minute}${second}`;
}

/**
 * 确保备份目录存在
 */
async function ensureBackupDir(): Promise<void> {
  await fs.ensureDir(BACKUP_DIR);
}

/**
 * 执行数据备份
 * 将 data/ 目录下的所有文件备份到 backup/ 目录
 */
export async function backup(): Promise<BackupInfo> {
  await ensureBackupDir();

  const dataDir = path.join(__dirname, '../../data');
  const timestamp = generateTimestamp();
  const backupPath = path.join(BACKUP_DIR, `backup_${timestamp}`);

  // 检查数据目录是否存在
  if (!(await fs.pathExists(dataDir))) {
    throw new Error(`数据目录 ${dataDir} 不存在`);
  }

  // 复制数据目录到备份目录
  await fs.copy(dataDir, backupPath);

  // 获取备份信息
  const stats = await fs.stat(backupPath);
  const files = await fs.readdir(backupPath);

  // 计算备份大小
  let totalSize = 0;
  for (const file of files) {
    const filePath = path.join(backupPath, file);
    const fileStats = await fs.stat(filePath);
    if (fileStats.isFile()) {
      totalSize += fileStats.size;
    }
  }

  const backupInfo: BackupInfo = {
    timestamp,
    path: backupPath,
    size: totalSize,
    fileCount: files.length,
    createdAt: new Date(),
  };

  // 清理旧备份，保留最近 MAX_BACKUPS 个
  await cleanupOldBackups();

  return backupInfo;
}

/**
 * 列出所有可用备份
 */
export async function listBackups(): Promise<BackupInfo[]> {
  await ensureBackupDir();

  const entries = await fs.readdir(BACKUP_DIR);
  const backups: BackupInfo[] = [];

  for (const entry of entries) {
    if (!entry.startsWith('backup_')) {
      continue;
    }

    const backupPath = path.join(BACKUP_DIR, entry);
    const stats = await fs.stat(backupPath);

    if (!stats.isDirectory()) {
      continue;
    }

    const files = await fs.readdir(backupPath);
    let totalSize = 0;
    for (const file of files) {
      const filePath = path.join(backupPath, file);
      const fileStats = await fs.stat(filePath);
      if (fileStats.isFile()) {
        totalSize += fileStats.size;
      }
    }

    // 从目录名提取时间戳 (backup_YYYYMMDD_HHmmss)
    const timestamp = entry.replace('backup_', '');

    backups.push({
      timestamp,
      path: backupPath,
      size: totalSize,
      fileCount: files.length,
      createdAt: stats.birthtime,
    });
  }

  // 按时间戳降序排列（最新的在前面）
  backups.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return backups;
}

/**
 * 从指定备份恢复数据
 */
export async function restore(timestamp: string): Promise<void> {
  const backupPath = path.join(BACKUP_DIR, `backup_${timestamp}`);
  const dataDir = path.join(__dirname, '../../data');

  // 检查备份是否存在
  if (!(await fs.pathExists(backupPath))) {
    throw new Error(`备份 ${timestamp} 不存在`);
  }

  // 检查备份目录是否是有效目录
  const stats = await fs.stat(backupPath);
  if (!stats.isDirectory()) {
    throw new Error(`备份路径 ${backupPath} 不是有效目录`);
  }

  // 在恢复前先创建当前数据的临时备份
  const tempBackup = await backup();

  try {
    // 清空现有数据目录
    await fs.emptyDir(dataDir);

    // 从备份复制数据
    await fs.copy(backupPath, dataDir);
  } catch (error) {
    // 恢复失败时，尝试从临时备份恢复
    try {
      await fs.emptyDir(dataDir);
      await fs.copy(path.join(BACKUP_DIR, `backup_${tempBackup.timestamp}`), dataDir);
    } catch {
      // 临时备份恢复也失败，抛出原始错误
    }
    throw new Error(`恢复失败：${(error as Error).message}`);
  }
}

/**
 * 清理旧备份，保留最近 MAX_BACKUPS 个
 */
async function cleanupOldBackups(): Promise<void> {
  const backups = await listBackups();

  if (backups.length <= MAX_BACKUPS) {
    return;
  }

  // 删除超出数量的最旧备份
  const toDelete = backups.slice(MAX_BACKUPS);

  for (const backup of toDelete) {
    await fs.remove(backup.path);
  }
}

/**
 * 获取指定备份的详细信息
 */
export async function getBackupDetails(timestamp: string): Promise<BackupInfo | null> {
  const backups = await listBackups();
  return backups.find(b => b.timestamp === timestamp) || null;
}

/**
 * 删除指定备份
 */
export async function deleteBackup(timestamp: string): Promise<void> {
  const backupPath = path.join(BACKUP_DIR, `backup_${timestamp}`);

  if (!(await fs.pathExists(backupPath))) {
    throw new Error(`备份 ${timestamp} 不存在`);
  }

  await fs.remove(backupPath);
}

/**
 * 格式化备份大小为可读字符串
 */
export function formatBackupSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  } else if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

/**
 * 格式化时间戳为可读格式
 */
export function formatTimestamp(timestamp: string): string {
  if (timestamp.length !== 15) {
    return timestamp;
  }

  const year = timestamp.substring(0, 4);
  const month = timestamp.substring(4, 6);
  const day = timestamp.substring(6, 8);
  const hour = timestamp.substring(9, 11);
  const minute = timestamp.substring(11, 13);
  const second = timestamp.substring(13, 15);

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

// 导出所有函数
export default {
  getBackupDir,
  backup,
  listBackups,
  restore,
  getBackupDetails,
  deleteBackup,
  formatBackupSize,
  formatTimestamp,
};
