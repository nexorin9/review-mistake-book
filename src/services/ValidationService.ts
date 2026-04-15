/**
 * 数据验证服务
 * 提供条款、扣分记录的数据验证和错误处理功能
 */

import { Clause, DeductionRecord } from '../models/types';

/**
 * 验证结果类型
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 有效状态列表
 */
const VALID_CLAUSE_STATUSES: string[] = [];
const VALID_RECORD_STATUSES = ['pending', 'in_progress', 'completed', 'overdue'];

/**
 * 状态转换规则：哪些状态可以转换到哪些状态
 */
const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['in_progress', 'completed', 'overdue'],
  in_progress: ['completed', 'overdue', 'pending'],
  completed: ['in_progress', 'pending'], // 可以重新打开
  overdue: ['in_progress', 'completed', 'pending'],
};

/**
 * 验证条款数据
 */
export function validateClause(clause: Clause): ValidationResult {
  const errors: string[] = [];

  // 必填字段检查
  if (!clause.id || typeof clause.id !== 'string') {
    errors.push('条款 ID 不能为空且必须为字符串');
  }

  if (!clause.chapter || typeof clause.chapter !== 'string') {
    errors.push('章节不能为空且必须为字符串');
  }

  if (!clause.section || typeof clause.section !== 'string') {
    errors.push('小节编号不能为空且必须为字符串');
  }

  if (!clause.code || typeof clause.code !== 'string') {
    errors.push('条款编号不能为空且必须为字符串');
  }

  if (!clause.title || typeof clause.title !== 'string') {
    errors.push('条款标题不能为空且必须为字符串');
  }

  if (!clause.content || typeof clause.content !== 'string') {
    errors.push('条款内容不能为空且必须为字符串');
  }

  if (!clause.category || typeof clause.category !== 'string') {
    errors.push('分类不能为空且必须为字符串');
  }

  // 字段长度检查
  if (clause.code && clause.code.length > 50) {
    errors.push('条款编号长度不能超过 50 个字符');
  }

  if (clause.title && clause.title.length > 200) {
    errors.push('条款标题长度不能超过 200 个字符');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 验证扣分记录数据
 */
export function validateRecord(record: DeductionRecord): ValidationResult {
  const errors: string[] = [];

  // 必填字段检查
  if (!record.id || typeof record.id !== 'string') {
    errors.push('记录 ID 不能为空且必须为字符串');
  }

  if (!record.clauseId || typeof record.clauseId !== 'string') {
    errors.push('关联条款 ID 不能为空且必须为字符串');
  }

  if (!record.deductReason || typeof record.deductReason !== 'string') {
    errors.push('扣分原因不能为空且必须为字符串');
  }

  if (!record.correctiveAction || typeof record.correctiveAction !== 'string') {
    errors.push('整改措施不能为空且必须为字符串');
  }

  if (!record.responsible || typeof record.responsible !== 'string') {
    errors.push('责任人不能为空且必须为字符串');
  }

  // 日期字段检查
  if (!record.deductionDate) {
    errors.push('扣分日期不能为空');
  } else if (!isValidDate(record.deductionDate)) {
    errors.push('扣分日期格式无效');
  }

  if (!record.deadline) {
    errors.push('整改期限不能为空');
  } else if (!isValidDate(record.deadline)) {
    errors.push('整改期限格式无效');
  }

  // 状态检查
  if (!record.status || !VALID_RECORD_STATUSES.includes(record.status)) {
    errors.push(`状态值无效，有效值为: ${VALID_RECORD_STATUSES.join(', ')}`);
  }

  // 字段长度检查
  if (record.deductReason && record.deductReason.length > 500) {
    errors.push('扣分原因长度不能超过 500 个字符');
  }

  if (record.correctiveAction && record.correctiveAction.length > 500) {
    errors.push('整改措施长度不能超过 500 个字符');
  }

  if (record.responsible && record.responsible.length > 100) {
    errors.push('责任人长度不能超过 100 个字符');
  }

  if (record.notes && record.notes.length > 1000) {
    errors.push('备注长度不能超过 1000 个字符');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 检查日期是否有效
 */
export function isValidDate(date: any): boolean {
  if (date instanceof Date) {
    return !isNaN(date.getTime());
  }
  if (typeof date === 'string' || typeof date === 'number') {
    const d = new Date(date);
    return !isNaN(d.getTime());
  }
  return false;
}

/**
 * 检查状态转换是否合法
 */
export function isValidStatusTransition(currentStatus: string, newStatus: string): boolean {
  // 如果状态不变，认为是合法的
  if (currentStatus === newStatus) {
    return true;
  }

  // 检查是否允许该转换
  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  if (!allowedTransitions) {
    return false;
  }

  return allowedTransitions.includes(newStatus);
}

/**
 * 获取状态转换错误信息
 */
export function getStatusTransitionError(currentStatus: string, newStatus: string): string {
  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  if (!allowedTransitions || allowedTransitions.length === 0) {
    return `从状态 "${currentStatus}" 不能转换到任何其他状态`;
  }
  return `从状态 "${currentStatus}" 不能直接转换到 "${newStatus}"，允许的状态为: ${allowedTransitions.join(', ')}`;
}

/**
 * 检查条款编号是否唯一（不包含自身）
 */
export async function isClauseCodeUnique(code: string, excludeId?: string): Promise<boolean> {
  const { loadClauses } = await import('./ClauseService');
  const clauses = await loadClauses();
  return !clauses.some(c => c.code === code && c.id !== excludeId);
}

/**
 * 检查记录 ID 是否唯一
 */
export async function isRecordIdUnique(id: string): Promise<boolean> {
  const { loadRecords } = await import('./RecordService');
  const records = await loadRecords();
  return !records.some(r => r.id === id);
}

/**
 * 检查条款 ID 是否存在
 */
export async function isClauseIdExists(clauseId: string): Promise<boolean> {
  const { getClauseById } = await import('./ClauseService');
  const clause = await getClauseById(clauseId);
  return clause !== null;
}

/**
 * 解析日期字符串，支持多种格式
 */
export function parseDateSafe(dateStr: string | number | Date): Date | null {
  if (dateStr instanceof Date) {
    return isValidDate(dateStr) ? dateStr : null;
  }

  const date = new Date(dateStr);
  if (isValidDate(date)) {
    return date;
  }

  // 尝试常见日期格式
  const formats = [
    /^(\d{4})-(\d{2})-(\d{2})$/, // YYYY-MM-DD
    /^(\d{4})\/(\d{2})\/(\d{2})$/, // YYYY/MM/DD
    /^(\d{4})\.(\d{2})\.(\d{2})$/, // YYYY.MM.DD
  ];

  for (const format of formats) {
    const match = String(dateStr).match(format);
    if (match) {
      const [, year, month, day] = match;
      const parsed = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (isValidDate(parsed)) {
        return parsed;
      }
    }
  }

  return null;
}

/**
 * 处理 JSON 解析错误
 */
export function parseJSONError(error: any, context: string = '数据'): string {
  if (error instanceof SyntaxError && error.message.includes('JSON')) {
    return `${context} JSON 格式错误：${error.message}`;
  }
  if (error.code === 'ENOENT') {
    return `${context}文件不存在`;
  }
  if (error.code === 'EACCES') {
    return `${context}文件没有读取权限`;
  }
  return `${context}读取失败：${error.message}`;
}

/**
 * 处理文件错误
 */
export function handleFileError(error: any, filename: string, operation: string = '读取'): string {
  if (error.code === 'ENOENT') {
    return `文件 "${filename}" 不存在，${operation}失败`;
  }
  if (error.code === 'EACCES') {
    return `文件 "${filename}" 没有${operation}权限`;
  }
  if (error.code === 'EISNAM') {
    return `文件 "${filename}" 不是常规文件`;
  }
  if (error.code === 'ENOTDIR') {
    return `路径 "${filename}" 的父目录不是有效目录`;
  }
  return `${operation}文件 "${filename}" 失败：${error.message}`;
}

/**
 * 验证导入的条款数据
 */
export function validateImportedClauses(clauses: any[]): ValidationResult {
  const errors: string[] = [];

  for (let i = 0; i < clauses.length; i++) {
    const clauseResult = validateClause(clauses[i] as Clause);
    if (!clauseResult.valid) {
      errors.push(`条款 ${i + 1}: ${clauseResult.errors.join('; ')}`);
    }
  }

  // 检查 ID 重复
  const ids = clauses.map(c => c.id);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    errors.push(`存在重复的条款 ID: ${[...new Set(duplicateIds)].join(', ')}`);
  }

  // 检查 code 重复
  const codes = clauses.map(c => c.code);
  const duplicateCodes = codes.filter((code, index) => codes.indexOf(code) !== index);
  if (duplicateCodes.length > 0) {
    errors.push(`存在重复的条款编号: ${[...new Set(duplicateCodes)].join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 验证导入的扣分记录数据
 */
export function validateImportedRecords(records: any[]): ValidationResult {
  const errors: string[] = [];

  for (let i = 0; i < records.length; i++) {
    const recordResult = validateRecord(records[i] as DeductionRecord);
    if (!recordResult.valid) {
      errors.push(`记录 ${i + 1}: ${recordResult.errors.join('; ')}`);
    }
  }

  // 检查 ID 重复
  const ids = records.map(r => r.id);
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    errors.push(`存在重复的记录 ID: ${[...new Set(duplicateIds)].join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 导出所有函数
 */
export default {
  validateClause,
  validateRecord,
  isValidDate,
  isValidStatusTransition,
  getStatusTransitionError,
  isClauseCodeUnique,
  isRecordIdUnique,
  isClauseIdExists,
  parseDateSafe,
  parseJSONError,
  handleFileError,
  validateImportedClauses,
  validateImportedRecords,
  VALID_RECORD_STATUSES,
};
