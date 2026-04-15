/**
 * 历史分析服务
 * 提供扣分趋势分析、高频条款统计、章节分布、整改完成率等功能
 */

import { DeductionRecord, AnalysisSummary } from '../models/types';
import { loadRecords } from './RecordService';
import { loadClauses, getChapters } from './ClauseService';

/**
 * 获取高频扣分条款TOP N
 */
export async function getTopDeductedClauses(
  limit: number = 10
): Promise<{ clauseId: string; count: number }[]> {
  const records = await loadRecords();

  // 按条款ID统计扣分次数
  const clauseCountMap = new Map<string, number>();
  for (const record of records) {
    const currentCount = clauseCountMap.get(record.clauseId) || 0;
    clauseCountMap.set(record.clauseId, currentCount + 1);
  }

  // 转换为数组并排序
  const sortedClauses = Array.from(clauseCountMap.entries())
    .map(([clauseId, count]) => ({ clauseId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);

  return sortedClauses;
}

/**
 * 获取章节分布统计
 */
export async function getChapterDistribution(): Promise<
  { chapterId: string; chapterName: string; count: number }[]
> {
  const records = await loadRecords();
  const clauses = await loadClauses();

  // 创建条款ID到章节名称的映射
  const clauseToChapter = new Map<string, string>();
  for (const clause of clauses) {
    clauseToChapter.set(clause.id, clause.chapter);
  }

  // 按章节统计扣分次数
  const chapterCountMap = new Map<string, number>();
  for (const record of records) {
    const chapterName = clauseToChapter.get(record.clauseId) || '未知章节';
    const currentCount = chapterCountMap.get(chapterName) || 0;
    chapterCountMap.set(chapterName, currentCount + 1);
  }

  // 转换为数组并排序
  const distribution: { chapterId: string; chapterName: string; count: number }[] = [];
  let order = 1;
  for (const [chapterName, count] of chapterCountMap.entries()) {
    distribution.push({
      chapterId: `chapter-${order++}`,
      chapterName,
      count,
    });
  }

  return distribution.sort((a, b) => b.count - a.count);
}

/**
 * 获取整改措施统计
 */
export async function getCorrectiveActionStats(): Promise<{
  total: number;
  completed: number;
  pending: number;
  overdue: number;
}> {
  const records = await loadRecords();

  let completed = 0;
  let pending = 0;
  let overdue = 0;

  const now = new Date();

  for (const record of records) {
    if (record.status === 'completed') {
      completed++;
    } else if (record.status === 'overdue' || new Date(record.deadline) < now) {
      overdue++;
    } else {
      pending++;
    }
  }

  return {
    total: records.length,
    completed,
    pending,
    overdue,
  };
}

/**
 * 获取月度扣分趋势
 */
export async function getDeductionTrendByMonth(): Promise<{ month: string; count: number }[]> {
  const records = await loadRecords();

  // 按月份统计扣分次数
  const monthCountMap = new Map<string, number>();

  for (const record of records) {
    const date = new Date(record.deductionDate);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const currentCount = monthCountMap.get(monthKey) || 0;
    monthCountMap.set(monthKey, currentCount + 1);
  }

  // 转换为数组并排序
  const trend = Array.from(monthCountMap.entries())
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return trend;
}

/**
 * 获取已过期记录
 */
export async function getOverdueRecords(): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  const now = new Date();

  return records.filter(record => {
    if (record.status === 'completed') {
      return false;
    }
    return new Date(record.deadline) < now;
  });
}

/**
 * 获取整改完成率
 */
export async function getCompletionRate(): Promise<number> {
  const records = await loadRecords();

  if (records.length === 0) {
    return 0;
  }

  const completedCount = records.filter(r => r.status === 'completed').length;
  return Math.round((completedCount / records.length) * 100 * 100) / 100; // 保留2位小数
}

/**
 * 生成分析摘要
 */
export async function generateAnalysisSummary(): Promise<AnalysisSummary> {
  const records = await loadRecords();
  const stats = await getCorrectiveActionStats();
  const completionRate = await getCompletionRate();

  // 获取条款总数（去重）
  const uniqueClauseIds = new Set(records.map(r => r.clauseId));

  return {
    totalClauses: uniqueClauseIds.size,
    totalRecords: records.length,
    completedCount: stats.completed,
    pendingCount: stats.pending,
    overdueCount: stats.overdue,
    completionRate,
  };
}

// 导出所有函数
export default {
  getTopDeductedClauses,
  getChapterDistribution,
  getCorrectiveActionStats,
  getDeductionTrendByMonth,
  getOverdueRecords,
  getCompletionRate,
  generateAnalysisSummary,
};
