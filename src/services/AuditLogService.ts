/**
 * 审计日志服务
 * 记录所有数据修改操作，便于审计追踪
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { AuditEntry } from '../models/types';
import { generateId, formatDateTime } from '../utils/formatters';

// 审计日志目录
const AUDIT_DIR = path.join(__dirname, '../../audit');
const AUDIT_FILE = path.join(AUDIT_DIR, 'audit.log.json');

// 操作类型
export type OperationAction = 'create' | 'update' | 'delete' | 'import' | 'export' | 'restore' | 'backup' | 'login' | 'logout';
export type EntityType = 'clause' | 'record' | 'config' | 'backup' | 'system';

/**
 * 确保审计目录存在
 */
async function ensureAuditDir(): Promise<void> {
  await fs.ensureDir(AUDIT_DIR);
}

/**
 * 加载审计日志
 */
async function loadAuditLog(): Promise<AuditEntry[]> {
  try {
    const data = await fs.readJson(AUDIT_FILE);
    return data as AuditEntry[];
  } catch (error) {
    // 如果文件不存在，返回空数组
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    // JSON 解析错误
    const err = error as Error;
    if (err.name === 'SyntaxError' || err.message.includes('JSON')) {
      throw new Error(`审计日志文件格式错误：${err.message}`);
    }
    throw error;
  }
}

/**
 * 保存审计日志
 */
async function saveAuditLog(entries: AuditEntry[]): Promise<void> {
  await ensureAuditDir();
  await fs.writeJson(AUDIT_FILE, entries, { spaces: 2 });
}

/**
 * 记录操作日志
 * @param action 操作类型
 * @param entityType 实体类型
 * @param entityId 实体ID
 * @param details 操作详情
 * @param user 操作人（可选）
 */
export async function logOperation(
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  user?: string
): Promise<void> {
  const entries = await loadAuditLog();

  const entry: AuditEntry = {
    id: generateId(),
    timestamp: new Date(),
    action,
    entityType,
    entityId,
    details,
    user,
  };

  entries.push(entry);
  await saveAuditLog(entries);
}

/**
 * 获取指定日期范围内的审计日志
 * @param start 开始日期
 * @param end 结束日期
 * @param actionFilter 操作类型筛选（可选）
 * @param entityTypeFilter 实体类型筛选（可选）
 */
export async function getAuditLog(
  start?: Date,
  end?: Date,
  actionFilter?: string,
  entityTypeFilter?: string
): Promise<AuditEntry[]> {
  let entries = await loadAuditLog();

  // 按日期范围筛选
  if (start) {
    entries = entries.filter(e => new Date(e.timestamp) >= start);
  }
  if (end) {
    entries = entries.filter(e => new Date(e.timestamp) <= end);
  }

  // 按操作类型筛选
  if (actionFilter) {
    entries = entries.filter(e => e.action === actionFilter);
  }

  // 按实体类型筛选
  if (entityTypeFilter) {
    entries = entries.filter(e => e.entityType === entityTypeFilter);
  }

  // 按时间降序排列（最新的在前面）
  entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return entries;
}

/**
 * 获取所有操作类型
 */
export async function getOperationTypes(): Promise<string[]> {
  const entries = await loadAuditLog();
  const types = new Set<string>();
  for (const entry of entries) {
    types.add(entry.action);
  }
  return Array.from(types).sort();
}

/**
 * 获取所有实体类型
 */
export async function getEntityTypes(): Promise<string[]> {
  const entries = await loadAuditLog();
  const types = new Set<string>();
  for (const entry of entries) {
    types.add(entry.entityType);
  }
  return Array.from(types).sort();
}

/**
 * 获取审计日志统计信息
 */
export async function getAuditStats(): Promise<{
  total: number;
  byAction: Record<string, number>;
  byEntityType: Record<string, number>;
  dateRange: { start: Date | null; end: Date | null };
}> {
  const entries = await loadAuditLog();

  const byAction: Record<string, number> = {};
  const byEntityType: Record<string, number> = {};
  let startDate: Date | null = null;
  let endDate: Date | null = null;

  for (const entry of entries) {
    byAction[entry.action] = (byAction[entry.action] || 0) + 1;
    byEntityType[entry.entityType] = (byEntityType[entry.entityType] || 0) + 1;

    const entryDate = new Date(entry.timestamp);
    if (!startDate || entryDate < startDate) {
      startDate = entryDate;
    }
    if (!endDate || entryDate > endDate) {
      endDate = entryDate;
    }
  }

  return {
    total: entries.length,
    byAction,
    byEntityType,
    dateRange: { start: startDate, end: endDate },
  };
}

/**
 * 导出审计日志
 * @param entries 要导出的日志条目
 * @param filepath 导出文件路径
 * @param format 导出格式（json/csv）
 */
export async function exportAuditLog(entries: AuditEntry[], filepath: string, format: 'json' | 'csv' = 'json'): Promise<void> {
  await ensureAuditDir();

  if (format === 'json') {
    await fs.writeJson(filepath, entries, { spaces: 2 });
  } else {
    // CSV 格式
    const headers = ['ID', '时间戳', '操作', '实体类型', '实体ID', '详情', '操作人'];
    const lines = entries.map(e => [
      e.id,
      formatDateTime(new Date(e.timestamp)),
      e.action,
      e.entityType,
      e.entityId,
      `"${e.details.replace(/"/g, '""')}"`,
      e.user || '',
    ]);

    const csvContent = [headers.join(','), ...lines.map(l => l.join(','))].join('\n');
    await fs.writeFile(filepath, csvContent, 'utf-8');
  }
}

/**
 * 清理旧审计日志（保留最近 N 条）
 * @param keepCount 保留条数
 */
export async function cleanupOldAuditLogs(keepCount: number = 10000): Promise<void> {
  const entries = await loadAuditLog();

  if (entries.length <= keepCount) {
    return;
  }

  // 按时间降序排列
  entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // 保留最近 keepCount 条
  const toKeep = entries.slice(0, keepCount);
  await saveAuditLog(toKeep);
}

/**
 * 获取指定实体的审计历史
 * @param entityType 实体类型
 * @param entityId 实体ID
 */
export async function getEntityAuditHistory(entityType: string, entityId: string): Promise<AuditEntry[]> {
  const entries = await loadAuditLog();

  return entries
    .filter(e => e.entityType === entityType && e.entityId === entityId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

// 导出所有函数
export default {
  logOperation,
  getAuditLog,
  getOperationTypes,
  getEntityTypes,
  getAuditStats,
  exportAuditLog,
  cleanupOldAuditLogs,
  getEntityAuditHistory,
};