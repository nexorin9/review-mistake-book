/**
 * 数据导入导出服务
 * 提供条款库和扣分记录的 JSON/CSV/Excel 格式导入导出功能
 */

import * as fs from 'fs-extra';
import * as path from 'path';

const { Parser } = require('json2csv');
import Excel from 'exceljs';
import { Clause, DeductionRecord } from '../models/types';
import { loadClauses, saveClauses } from './ClauseService';
import { loadRecords, saveRecords } from './RecordService';
import {
  validateImportedClauses,
  validateImportedRecords,
  handleFileError,
  parseDateSafe,
} from './ValidationService';

// 数据文件路径
const DATA_DIR = path.join(__dirname, '../../data');

/**
 * 将 Date 对象转换为 ISO 字符串以便 JSON 序列化
 */
function dateToISOString(date: Date | string): string {
  if (date instanceof Date) {
    return date.toISOString();
  }
  return new Date(date).toISOString();
}

// ==================== 条款库导出 ====================

/**
 * 导出条款库到 JSON 文件
 */
export async function exportClausesToJSON(filepath: string): Promise<void> {
  const clauses = await loadClauses();
  await fs.ensureDir(path.dirname(filepath));
  await fs.writeJson(filepath, clauses, { spaces: 2 });
}

/**
 * 导出条款库到 CSV 文件
 */
export async function exportClausesToCSV(filepath: string): Promise<void> {
  const clauses = await loadClauses();

  // 定义条款 CSV 字段
  const fields = ['id', 'chapter', 'section', 'code', 'title', 'content', 'category'];
  const parser = new Parser({ fields });
  const csv = parser.parse(clauses);

  await fs.ensureDir(path.dirname(filepath));
  await fs.writeFile(filepath, '\ufeff' + csv, 'utf8'); // BOM for Excel compatibility
}

/**
 * 导出条款库到 Excel 文件
 */
export async function exportClausesToExcel(filepath: string): Promise<void> {
  const clauses = await loadClauses();

  const workbook = new Excel.Workbook();
  workbook.creator = 'review-mistake-book';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('条款库');
  worksheet.columns = [
    { header: 'ID', key: 'id', width: 20 },
    { header: '章节', key: 'chapter', width: 20 },
    { header: '小节', key: 'section', width: 15 },
    { header: '条款编号', key: 'code', width: 12 },
    { header: '标题', key: 'title', width: 30 },
    { header: '内容', key: 'content', width: 50 },
    { header: '分类', key: 'category', width: 15 },
  ];

  // 设置表头样式
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFCCE0FF' },
  };

  // 添加数据
  for (const clause of clauses) {
    worksheet.addRow(clause);
  }

  await fs.ensureDir(path.dirname(filepath));
  await workbook.xlsx.writeFile(filepath);
}

// ==================== 条款库导入 ====================

/**
 * 从 JSON 文件导入条款库
 */
export async function importClausesFromJSON(filepath: string): Promise<Clause[]> {
  let data: any;
  try {
    data = await fs.readJson(filepath);
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  const clauses = data as Clause[];

  // 使用验证服务验证导入的数据
  const validation = validateImportedClauses(clauses);
  if (!validation.valid) {
    throw new Error(`导入条款数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return clauses;
}

/**
 * 从 CSV 文件导入条款库
 */
export async function importClausesFromCSV(filepath: string): Promise<Clause[]> {
  let csvContent: string;
  try {
    csvContent = await fs.readFile(filepath, 'utf8');
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  // 简单 CSV 解析（处理带引号的字段）
  const lines = csvContent
    .replace(/^\ufeff/, '')
    .split('\n')
    .filter(line => line.trim());
  if (lines.length < 2) {
    throw new Error('CSV 文件内容为空或格式错误');
  }

  // 解析表头
  const headers = parseCSVLine(lines[0]);
  const clauses: Clause[] = [];

  // 解析数据行
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length !== headers.length) {
      continue; // 跳过格式不正确的行
    }

    const clause: Record<string, any> = {};
    headers.forEach((header, index) => {
      clause[header.trim()] = values[index]?.trim() || '';
    });

    clauses.push(clause as Clause);
  }

  // 使用验证服务验证导入的数据
  const validation = validateImportedClauses(clauses);
  if (!validation.valid) {
    throw new Error(`导入条款数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return clauses;
}

/**
 * 从 Excel 文件导入条款库
 */
export async function importClausesFromExcel(filepath: string): Promise<Clause[]> {
  let workbook: Excel.Workbook;
  try {
    workbook = new Excel.Workbook();
    await workbook.xlsx.readFile(filepath);
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Excel 文件中没有工作表');
  }

  const clauses: Clause[] = [];
  const headers: string[] = [];

  worksheet.eachRow((row, rowNumber) => {
    const values = row.values as (string | number | undefined)[];
    if (rowNumber === 1) {
      // 表头行
      headers.push(...values.map(v => String(v || '')));
    } else {
      // 数据行
      const clause: Record<string, any> = {};
      headers.forEach((header, index) => {
        clause[header.trim()] = values[index];
      });
      clauses.push(clause as Clause);
    }
  });

  // 使用验证服务验证导入的数据
  const validation = validateImportedClauses(clauses);
  if (!validation.valid) {
    throw new Error(`导入条款数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return clauses;
}

// ==================== 扣分记录导出 ====================

/**
 * 导出扣分记录到 JSON 文件
 */
export async function exportRecordsToJSON(filepath: string): Promise<void> {
  const records = await loadRecords();

  // 转换日期为 ISO 字符串
  const recordsWithDates = records.map(record => ({
    ...record,
    deductionDate: dateToISOString(record.deductionDate),
    deadline: dateToISOString(record.deadline),
  }));

  await fs.ensureDir(path.dirname(filepath));
  await fs.writeJson(filepath, recordsWithDates, { spaces: 2 });
}

/**
 * 导出扣分记录到 CSV 文件
 */
export async function exportRecordsToCSV(filepath: string): Promise<void> {
  const records = await loadRecords();

  // 定义扣分记录 CSV 字段
  const fields = [
    'id',
    'clauseId',
    'deductionDate',
    'deductReason',
    'correctiveAction',
    'responsible',
    'deadline',
    'status',
    'notes',
    'tags',
  ];

  // 转换日期并处理 tags
  const recordsForExport = records.map(record => ({
    ...record,
    deductionDate: dateToISOString(record.deductionDate),
    deadline: dateToISOString(record.deadline),
    tags: record.tags ? record.tags.join(';') : '',
  }));

  const parser = new Parser({ fields });
  const csv = parser.parse(recordsForExport);

  await fs.ensureDir(path.dirname(filepath));
  await fs.writeFile(filepath, '\ufeff' + csv, 'utf8');
}

/**
 * 导出扣分记录到 Excel 文件
 */
export async function exportRecordsToExcel(filepath: string): Promise<void> {
  const records = await loadRecords();

  const workbook = new Excel.Workbook();
  workbook.creator = 'review-mistake-book';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('扣分记录');
  worksheet.columns = [
    { header: 'ID', key: 'id', width: 20 },
    { header: '条款ID', key: 'clauseId', width: 20 },
    { header: '扣分日期', key: 'deductionDate', width: 18 },
    { header: '扣分原因', key: 'deductReason', width: 40 },
    { header: '整改措施', key: 'correctiveAction', width: 40 },
    { header: '责任人', key: 'responsible', width: 15 },
    { header: '截止日期', key: 'deadline', width: 18 },
    { header: '状态', key: 'status', width: 12 },
    { header: '备注', key: 'notes', width: 20 },
    { header: '标签', key: 'tags', width: 20 },
  ];

  // 设置表头样式
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFCCE0FF' },
  };

  // 添加数据
  for (const record of records) {
    worksheet.addRow({
      ...record,
      deductionDate: dateToISOString(record.deductionDate),
      deadline: dateToISOString(record.deadline),
      tags: record.tags ? record.tags.join('; ') : '',
    });
  }

  await fs.ensureDir(path.dirname(filepath));
  await workbook.xlsx.writeFile(filepath);
}

// ==================== 扣分记录导入 ====================

/**
 * 从 JSON 文件导入扣分记录
 */
export async function importRecordsFromJSON(filepath: string): Promise<DeductionRecord[]> {
  let data: any;
  try {
    data = await fs.readJson(filepath);
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  const records = (data as DeductionRecord[]).map(record => ({
    ...record,
    deductionDate: parseDateSafe(record.deductionDate) || new Date(),
    deadline: parseDateSafe(record.deadline) || new Date(),
  }));

  // 使用验证服务验证导入的数据
  const validation = validateImportedRecords(records);
  if (!validation.valid) {
    throw new Error(`导入扣分记录数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return records;
}

/**
 * 从 CSV 文件导入扣分记录
 */
export async function importRecordsFromCSV(filepath: string): Promise<DeductionRecord[]> {
  let csvContent: string;
  try {
    csvContent = await fs.readFile(filepath, 'utf8');
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  const lines = csvContent
    .replace(/^\ufeff/, '')
    .split('\n')
    .filter(line => line.trim());
  if (lines.length < 2) {
    throw new Error('CSV 文件内容为空或格式错误');
  }

  const headers = parseCSVLine(lines[0]);
  const records: DeductionRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length !== headers.length) {
      continue;
    }

    const record: Record<string, any> = {};
    headers.forEach((header, index) => {
      const key = header.trim();
      const strValue = values[index]?.trim() || '';

      // 转换日期字段
      if (key === 'deductionDate' || key === 'deadline') {
        record[key] = parseDateSafe(strValue) || new Date();
      }
      // 转换 tags 字段
      else if (key === 'tags' && strValue) {
        record[key] = strValue
          .split(';')
          .map(t => t.trim())
          .filter(t => t);
      } else {
        record[key] = strValue;
      }
    });

    records.push(record as DeductionRecord);
  }

  // 使用验证服务验证导入的数据
  const validation = validateImportedRecords(records);
  if (!validation.valid) {
    throw new Error(`导入扣分记录数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return records;
}

/**
 * 从 Excel 文件导入扣分记录
 */
export async function importRecordsFromExcel(filepath: string): Promise<DeductionRecord[]> {
  let workbook: Excel.Workbook;
  try {
    workbook = new Excel.Workbook();
    await workbook.xlsx.readFile(filepath);
  } catch (error) {
    throw new Error(handleFileError(error, filepath, '读取'));
  }

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Excel 文件中没有工作表');
  }

  const records: DeductionRecord[] = [];
  const headers: string[] = [];

  worksheet.eachRow((row, rowNumber) => {
    const values = row.values as (string | number | Date | undefined)[];
    if (rowNumber === 1) {
      headers.push(...values.map(v => String(v || '')));
    } else {
      const record: Record<string, any> = {};
      headers.forEach((header, index) => {
        const rawValue = values[index];
        const key = header.trim();

        // 转换日期字段
        if (key === 'deductionDate' || key === 'deadline') {
          record[key] = parseDateSafe(rawValue as string | number | Date) || new Date();
        }
        // 转换 tags 字段
        else if (key === 'tags' && rawValue) {
          record[key] = String(rawValue)
            .split(';')
            .map(t => t.trim())
            .filter(t => t);
        } else {
          record[key] = rawValue;
        }
      });
      records.push(record as DeductionRecord);
    }
  });

  // 使用验证服务验证导入的数据
  const validation = validateImportedRecords(records);
  if (!validation.valid) {
    throw new Error(`导入扣分记录数据验证失败：\n${validation.errors.join('\n')}`);
  }

  return records;
}

// ==================== 辅助函数 ====================

/**
 * 简单 CSV 行解析（处理带引号的字段）
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // 转义引号
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

/**
 * 合并导入的条款（避免ID冲突）
 */
export async function mergeClauses(
  importedClauses: Clause[],
  mode: 'replace' | 'merge' = 'merge'
): Promise<void> {
  if (mode === 'replace') {
    await saveClauses(importedClauses);
    return;
  }

  // merge 模式：导入的条款与现有条款合并，ID冲突时跳过
  const existingClauses = await loadClauses();
  const existingIds = new Set(existingClauses.map(c => c.id));
  const existingCodes = new Set(existingClauses.map(c => c.code));

  for (const clause of importedClauses) {
    // 跳过 ID 或 code 冲突的条款
    if (existingIds.has(clause.id) || existingCodes.has(clause.code)) {
      continue;
    }
    existingClauses.push(clause);
  }

  await saveClauses(existingClauses);
}

/**
 * 合并导入的记录（避免ID冲突）
 */
export async function mergeRecords(
  importedRecords: DeductionRecord[],
  mode: 'replace' | 'merge' = 'merge'
): Promise<void> {
  if (mode === 'replace') {
    await saveRecords(importedRecords);
    return;
  }

  // merge 模式：导入的记录与现有记录合并，ID冲突时跳过
  const existingRecords = await loadRecords();
  const existingIds = new Set(existingRecords.map(r => r.id));

  for (const record of importedRecords) {
    if (existingIds.has(record.id)) {
      continue;
    }
    existingRecords.push(record);
  }

  await saveRecords(existingRecords);
}

// ==================== 综合导出（多Sheet）====================

/**
 * 导出全部数据到Excel（多Sheet：条款库、扣分记录、统计分析）
 */
export async function exportAllToExcel(filepath: string): Promise<void> {
  const clauses = await loadClauses();
  const records = await loadRecords();

  // 导入分析服务获取统计数据
  const { getCorrectiveActionStats, getCompletionRate, getTopDeductedClauses, getChapterDistribution } = await import('./AnalysisService');
  const stats = await getCorrectiveActionStats();
  const completionRate = await getCompletionRate();
  const topClauses = await getTopDeductedClauses(10);
  const chapterDist = await getChapterDistribution();

  const workbook = new Excel.Workbook();
  workbook.creator = 'review-mistake-book';
  workbook.created = new Date();

  // ===== Sheet 1: 条款库 =====
  const clausesSheet = workbook.addWorksheet('条款库');
  clausesSheet.columns = [
    { header: 'ID', key: 'id', width: 20 },
    { header: '章节', key: 'chapter', width: 20 },
    { header: '小节', key: 'section', width: 15 },
    { header: '条款编号', key: 'code', width: 12 },
    { header: '标题', key: 'title', width: 30 },
    { header: '内容', key: 'content', width: 50 },
    { header: '分类', key: 'category', width: 15 },
  ];

  // 表头样式
  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: {
      type: 'pattern' as const,
      pattern: 'solid' as const,
      fgColor: { argb: 'FF4A90D9' },
    },
    alignment: { horizontal: 'center' as const },
    border: {
      top: { style: 'thin' as const },
      bottom: { style: 'thin' as const },
      left: { style: 'thin' as const },
      right: { style: 'thin' as const },
    },
  };

  for (let i = 1; i <= clausesSheet.columnCount; i++) {
    const cell = clausesSheet.getCell(1, i);
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
    cell.border = headerStyle.border;
  }

  for (const clause of clauses) {
    clausesSheet.addRow(clause);
  }

  // 数据行样式
  clausesSheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.border = {
        top: { style: 'thin' as const },
        bottom: { style: 'thin' as const },
        left: { style: 'thin' as const },
        right: { style: 'thin' as const },
      };
      // 交替背景色
      if (rowNumber % 2 === 0) {
        row.fill = {
          type: 'pattern' as const,
          pattern: 'solid' as const,
          fgColor: { argb: 'FFF5F9FF' },
        };
      }
    }
  });

  // ===== Sheet 2: 扣分记录 =====
  const recordsSheet = workbook.addWorksheet('扣分记录');
  recordsSheet.columns = [
    { header: 'ID', key: 'id', width: 20 },
    { header: '条款ID', key: 'clauseId', width: 20 },
    { header: '扣分日期', key: 'deductionDate', width: 18 },
    { header: '扣分原因', key: 'deductReason', width: 40 },
    { header: '整改措施', key: 'correctiveAction', width: 40 },
    { header: '责任人', key: 'responsible', width: 15 },
    { header: '截止日期', key: 'deadline', width: 18 },
    { header: '状态', key: 'status', width: 12 },
    { header: '标签', key: 'tags', width: 20 },
  ];

  for (let i = 1; i <= recordsSheet.columnCount; i++) {
    const cell = recordsSheet.getCell(1, i);
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
    cell.border = headerStyle.border;
  }

  const statusMap: Record<string, string> = {
    pending: '待整改',
    in_progress: '整改中',
    completed: '已完成',
    overdue: '已超时',
  };

  for (const record of records) {
    recordsSheet.addRow({
      ...record,
      deductionDate: dateToISOString(record.deductionDate).split('T')[0],
      deadline: dateToISOString(record.deadline).split('T')[0],
      status: statusMap[record.status] || record.status,
      tags: record.tags ? record.tags.join('; ') : '',
    });
  }

  recordsSheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.border = {
        top: { style: 'thin' as const },
        bottom: { style: 'thin' as const },
        left: { style: 'thin' as const },
        right: { style: 'thin' as const },
      };
      if (rowNumber % 2 === 0) {
        row.fill = {
          type: 'pattern' as const,
          pattern: 'solid' as const,
          fgColor: { argb: 'FFF5F9FF' },
        };
      }
      // 状态颜色
      const statusCell = row.getCell(8);
      if (statusCell.value === '已完成') {
        statusCell.font = { color: { argb: 'FF00B050' } };
      } else if (statusCell.value === '已超时') {
        statusCell.font = { color: { argb: 'FFFF0000' } };
      } else if (statusCell.value === '整改中') {
        statusCell.font = { color: { argb: 'FF0070C0' } };
      }
    }
  });

  // ===== Sheet 3: 统计分析 =====
  const statsSheet = workbook.addWorksheet('统计分析');
  statsSheet.columns = [
    { header: '指标', key: 'metric', width: 25 },
    { header: '数值', key: 'value', width: 20 },
    { header: '说明', key: 'description', width: 40 },
  ];

  for (let i = 1; i <= statsSheet.columnCount; i++) {
    const cell = statsSheet.getCell(1, i);
    cell.font = headerStyle.font;
    cell.fill = headerStyle.fill;
    cell.alignment = headerStyle.alignment;
    cell.border = headerStyle.border;
  }

  // 基础统计
  statsSheet.addRow({ metric: '【基础统计】', value: '', description: '' });
  statsSheet.addRow({ metric: '条款库总数', value: clauses.length, description: '条款库中共有条款数量' });
  statsSheet.addRow({ metric: '扣分记录总数', value: records.length, description: '累计被扣分次数' });
  statsSheet.addRow({ metric: '涉及条款数', value: new Set(records.map(r => r.clauseId)).size, description: '被扣分过的唯一条款数' });

  // 整改状态统计
  statsSheet.addRow({ metric: '【整改状态】', value: '', description: '' });
  statsSheet.addRow({ metric: '待整改', value: stats.pending, description: '尚未开始整改' });
  statsSheet.addRow({ metric: '整改中', value: records.filter(r => r.status === 'in_progress').length, description: '正在整改中' });
  statsSheet.addRow({ metric: '已完成', value: stats.completed, description: '已完成整改' });
  statsSheet.addRow({ metric: '已超时', value: stats.overdue, description: '超过整改期限' });
  statsSheet.addRow({ metric: '整改完成率', value: `${completionRate}%`, description: '已完成/总计' });

  // 高频扣分条款
  statsSheet.addRow({ metric: '【TOP 10 高频扣分条款】', value: '', description: '' });

  // 创建条款ID到信息的映射
  const clauseMap = new Map(clauses.map(c => [c.id, c]));

  for (const item of topClauses) {
    const clause = clauseMap.get(item.clauseId);
    const clauseInfo = clause ? `[${clause.code}] ${clause.title}` : item.clauseId;
    statsSheet.addRow({
      metric: `TOP ${topClauses.indexOf(item) + 1}`,
      value: `${item.count}次`,
      description: clauseInfo,
    });
  }

  // 章节分布
  statsSheet.addRow({ metric: '【章节分布】', value: '', description: '' });
  for (const dist of chapterDist) {
    statsSheet.addRow({
      metric: dist.chapterName,
      value: `${dist.count}次`,
      description: `占总扣分的 ${Math.round((dist.count / records.length) * 100)}%`,
    });
  }

  // 统计Sheet样式
  statsSheet.eachRow((row, rowNumber) => {
    row.getCell(1).border = headerStyle.border;
    row.getCell(2).border = headerStyle.border;
    row.getCell(3).border = headerStyle.border;

    const metric = row.getCell(1).value as string;
    if (metric && metric.startsWith('【')) {
      row.getCell(1).font = { bold: true, color: { argb: 'FF4A90D9' } };
      row.getCell(1).fill = {
        type: 'pattern' as const,
        pattern: 'solid' as const,
        fgColor: { argb: 'FFE8F4FD' },
      };
    }
  });

  // 冻结首行
  clausesSheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1, activeCell: 'A2' }];
  recordsSheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1, activeCell: 'A2' }];
  statsSheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1, activeCell: 'A2' }];

  await fs.ensureDir(path.dirname(filepath));
  await workbook.xlsx.writeFile(filepath);
}

// ==================== 导出所有函数 ====================
export default {
  // 条款导出
  exportClausesToJSON,
  exportClausesToCSV,
  exportClausesToExcel,
  // 条款导入
  importClausesFromJSON,
  importClausesFromCSV,
  importClausesFromExcel,
  // 记录导出
  exportRecordsToJSON,
  exportRecordsToCSV,
  exportRecordsToExcel,
  // 记录导入
  importRecordsFromJSON,
  importRecordsFromCSV,
  importRecordsFromExcel,
  // 合并
  mergeClauses,
  mergeRecords,
  // 综合导出
  exportAllToExcel,
};
