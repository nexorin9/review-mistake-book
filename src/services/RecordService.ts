/**
 * 扣分记录数据服务
 * 提供扣分记录的 CRUD 操作、查询、状态管理等功能
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { DeductionRecord } from '../models/types';
import {
  validateRecord,
  isRecordIdUnique,
  isValidStatusTransition,
  getStatusTransitionError,
  isClauseIdExists,
} from './ValidationService';

// 数据文件路径
const DATA_DIR = path.join(__dirname, '../../data');
const RECORDS_FILE = path.join(DATA_DIR, 'records.json');

/**
 * 加载所有扣分记录
 */
export async function loadRecords(): Promise<DeductionRecord[]> {
  try {
    const data = await fs.readJson(RECORDS_FILE);
    // 确保每个记录的日期字段被正确解析为 Date 对象
    return (data as DeductionRecord[]).map(record => ({
      ...record,
      deductionDate: new Date(record.deductionDate),
      deadline: new Date(record.deadline),
    }));
  } catch (error) {
    // 如果文件不存在，返回空数组
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    // JSON 解析错误或其他错误
    const err = error as Error;
    if (err.name === 'SyntaxError' || err.message.includes('JSON')) {
      throw new Error(
        `扣分记录文件格式错误：${err.message}。请检查 data/records.json 文件是否为有效的 JSON 格式。`
      );
    }
    throw error;
  }
}

/**
 * 保存扣分记录到文件
 */
export async function saveRecords(records: DeductionRecord[]): Promise<void> {
  // 自动备份当前数据
  try {
    const { backup } = await import('./BackupService');
    await backup();
  } catch {
    // 备份失败不影响保存操作
  }
  await fs.ensureDir(DATA_DIR);
  await fs.writeJson(RECORDS_FILE, records, { spaces: 2 });
}

/**
 * 根据ID获取扣分记录
 */
export async function getRecordById(id: string): Promise<DeductionRecord | null> {
  const records = await loadRecords();
  return records.find(r => r.id === id) || null;
}

/**
 * 根据条款ID获取扣分记录
 */
export async function getRecordsByClauseId(clauseId: string): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  return records.filter(r => r.clauseId === clauseId);
}

/**
 * 根据日期范围获取扣分记录
 */
export async function getRecordsByDateRange(start: Date, end: Date): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  return records.filter(r => {
    const recordDate = new Date(r.deductionDate);
    return recordDate >= start && recordDate <= end;
  });
}

/**
 * 根据状态获取扣分记录
 */
export async function getRecordsByStatus(status: string): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  return records.filter(r => r.status === status);
}

/**
 * 添加扣分记录
 */
export async function addRecord(record: DeductionRecord): Promise<void> {
  const records = await loadRecords();

  // 使用验证服务验证记录数据
  const validation = validateRecord(record);
  if (!validation.valid) {
    throw new Error(`扣分记录数据验证失败：${validation.errors.join('; ')}`);
  }

  // 检查ID是否已存在
  const existingIdUnique = await isRecordIdUnique(record.id);
  if (!existingIdUnique) {
    throw new Error(`记录 ID "${record.id}" 已存在`);
  }

  // 检查关联的条款是否存在
  const clauseExists = await isClauseIdExists(record.clauseId);
  if (!clauseExists) {
    throw new Error(`关联的条款 ID "${record.clauseId}" 不存在`);
  }

  // 检查状态是否有效
  const validStatuses = ['pending', 'in_progress', 'completed', 'overdue'];
  if (!validStatuses.includes(record.status)) {
    throw new Error(`状态 "${record.status}" 无效，有效值为: ${validStatuses.join(', ')}`);
  }

  // 检查整改期限是否合理
  if (record.deadline && record.deductionDate) {
    const deadlineDate = new Date(record.deadline);
    const deductionDate = new Date(record.deductionDate);
    if (deadlineDate < deductionDate) {
      throw new Error('整改期限不能早于扣分日期');
    }
  }

  records.push(record);
  await saveRecords(records);
}

/**
 * 更新扣分记录
 */
export async function updateRecord(id: string, updates: Partial<DeductionRecord>): Promise<void> {
  const records = await loadRecords();
  const index = records.findIndex(r => r.id === id);

  if (index === -1) {
    throw new Error(`记录 ID "${id}" 不存在`);
  }

  // 如果更新条款ID，检查条款是否存在
  if (updates.clauseId) {
    const clauseExists = await isClauseIdExists(updates.clauseId);
    if (!clauseExists) {
      throw new Error(`关联的条款 ID "${updates.clauseId}" 不存在`);
    }
  }

  // 如果更新状态，检查状态转换是否合法
  if (updates.status && updates.status !== records[index].status) {
    const isValidTransition = isValidStatusTransition(records[index].status, updates.status);
    if (!isValidTransition) {
      throw new Error(getStatusTransitionError(records[index].status, updates.status));
    }
  }

  // 如果更新整改期限，检查是否合理
  if (updates.deadline || updates.deductionDate) {
    const deductionDate = new Date(updates.deductionDate || records[index].deductionDate);
    const deadline = new Date(updates.deadline || records[index].deadline);
    if (deadline < deductionDate) {
      throw new Error('整改期限不能早于扣分日期');
    }
  }

  // 验证更新后的完整数据
  const updatedRecord = { ...records[index], ...updates };
  const validation = validateRecord(updatedRecord);
  if (!validation.valid) {
    throw new Error(`扣分记录数据验证失败：${validation.errors.join('; ')}`);
  }

  records[index] = updatedRecord;
  await saveRecords(records);
}

/**
 * 删除扣分记录
 */
export async function deleteRecord(id: string): Promise<void> {
  const records = await loadRecords();
  const index = records.findIndex(r => r.id === id);

  if (index === -1) {
    throw new Error(`记录 ID "${id}" 不存在，无法删除`);
  }

  records.splice(index, 1);
  await saveRecords(records);
}

/**
 * 获取记录总数
 */
export async function getRecordCount(): Promise<number> {
  const records = await loadRecords();
  return records.length;
}

/**
 * 根据标签获取扣分记录
 */
export async function getRecordsByTag(tag: string): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  return records.filter(r => r.tags && r.tags.includes(tag));
}

/**
 * 获取所有使用的标签
 */
export async function getAllTags(): Promise<string[]> {
  const records = await loadRecords();
  const tagsSet = new Set<string>();
  for (const record of records) {
    if (record.tags) {
      for (const tag of record.tags) {
        tagsSet.add(tag);
      }
    }
  }
  return Array.from(tagsSet).sort();
}

/**
 * 更新记录状态（带自动过期检测）
 */
export async function updateRecordStatus(
  id: string,
  newStatus: DeductionRecord['status']
): Promise<void> {
  const records = await loadRecords();
  const index = records.findIndex(r => r.id === id);

  if (index === -1) {
    throw new Error(`记录 ID "${id}" 不存在`);
  }

  records[index].status = newStatus;

  // 如果标记为完成，添加完成日期
  if (newStatus === 'completed') {
    // completedDate 字段可以在这里添加，但当前 DeductionRecord 类型没有这个字段
    // 状态更新只在当前类型范围内
  }

  // 如果设置为已完成或进行中，检查是否已过期
  if (newStatus === 'in_progress' || newStatus === 'completed') {
    const now = new Date();
    const deadline = new Date(records[index].deadline);
    if (now > deadline && records[index].status !== 'completed') {
      records[index].status = 'overdue';
    }
  }

  await saveRecords(records);
}

// 导出所有函数
export default {
  loadRecords,
  saveRecords,
  getRecordById,
  getRecordsByClauseId,
  getRecordsByDateRange,
  getRecordsByStatus,
  addRecord,
  updateRecord,
  deleteRecord,
  getRecordCount,
  getRecordsByTag,
  getAllTags,
  updateRecordStatus,
};
