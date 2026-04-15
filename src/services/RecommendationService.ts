/**
 * 备考建议生成服务
 * 基于历史扣分数据生成备考建议清单，按优先级排序
 */

import { DeductionRecord, StudyRecommendation, Clause } from '../models/types';
import { loadRecords } from './RecordService';
import { loadClauses, getClauseById } from './ClauseService';
import { getOverdueRecords } from './AnalysisService';

/**
 * 生成备考建议列表
 */
export async function generateStudyRecommendations(): Promise<StudyRecommendation[]> {
  const records = await loadRecords();
  const clauses = await loadClauses();
  const overdueRecords = await getOverdueRecords();

  if (records.length === 0) {
    return [];
  }

  // 按条款ID分组统计
  const clauseStatsMap = new Map<
    string,
    {
      clause: Clause | null;
      deductionCount: number;
      lastDeductionDate: Date;
      records: DeductionRecord[];
      isOverdue: boolean;
    }
  >();

  for (const record of records) {
    const existing = clauseStatsMap.get(record.clauseId);
    const clause = await getClauseById(record.clauseId);

    if (existing) {
      existing.deductionCount++;
      if (new Date(record.deductionDate) > existing.lastDeductionDate) {
        existing.lastDeductionDate = new Date(record.deductionDate);
      }
      existing.records.push(record);
      // 检查是否有未完成的逾期记录
      const isRecordOverdue = overdueRecords.some(o => o.id === record.id);
      if (isRecordOverdue) {
        existing.isOverdue = true;
      }
    } else {
      const isRecordOverdue = overdueRecords.some(o => o.id === record.id);
      clauseStatsMap.set(record.clauseId, {
        clause,
        deductionCount: 1,
        lastDeductionDate: new Date(record.deductionDate),
        records: [record],
        isOverdue: isRecordOverdue,
      });
    }
  }

  // 生成备考建议
  const recommendations: StudyRecommendation[] = [];

  for (const [clauseId, stats] of clauseStatsMap.entries()) {
    const reasons: string[] = [];

    // 基于扣分次数添加原因
    if (stats.deductionCount >= 5) {
      reasons.push(`该条款已被扣分 ${stats.deductionCount} 次，是高频失分点`);
    } else if (stats.deductionCount >= 3) {
      reasons.push(`该条款已被扣分 ${stats.deductionCount} 次，需要重点关注`);
    } else if (stats.deductionCount >= 2) {
      reasons.push(`该条款已被扣分 ${stats.deductionCount} 次，建议复习相关要求`);
    } else {
      reasons.push(`该条款曾被扣分 ${stats.deductionCount} 次，建议了解扣分原因`);
    }

    // 基于最近扣分时间添加原因
    const now = new Date();
    const monthsSinceLastDeduction = Math.floor(
      (now.getTime() - stats.lastDeductionDate.getTime()) / (1000 * 60 * 60 * 24 * 30)
    );

    if (monthsSinceLastDeduction <= 3) {
      reasons.push('近期（3个月内）刚被扣分，需优先复习');
    } else if (monthsSinceLastDeduction <= 6) {
      reasons.push('近半年内曾被扣分，建议回顾');
    } else if (monthsSinceLastDeduction <= 12) {
      reasons.push('近一年内曾被扣分，需保持熟悉');
    } else {
      reasons.push('距上次扣分已超过一年，但仍建议回顾');
    }

    // 基于逾期状态添加原因
    if (stats.isOverdue) {
      reasons.push('存在未整改到位的逾期记录，必须优先处理');
    }

    // 基于整改完成率添加原因
    const completedCount = stats.records.filter(r => r.status === 'completed').length;
    const completionRate =
      stats.deductionCount > 0 ? Math.round((completedCount / stats.deductionCount) * 100) : 0;

    if (completionRate < 50) {
      reasons.push(`该条款整改完成率仅 ${completionRate}%，历史整改效果不佳`);
    }

    // 生成优先级分数
    const priority = generatePriorityScore(stats.records[0], stats.deductionCount, stats.isOverdue);

    recommendations.push({
      clauseId,
      clauseCode: stats.clause?.code || clauseId,
      clauseTitle: stats.clause?.title || '未知条款',
      deductionCount: stats.deductionCount,
      lastDeductionDate: stats.lastDeductionDate,
      priority,
      reasons,
    });
  }

  // 按优先级排序
  return recommendations.sort((a, b) => b.priority - a.priority);
}

/**
 * 生成优先级分数
 * 分数越高越需要优先复习
 */
export function generatePriorityScore(
  record: DeductionRecord,
  deductionCount: number,
  isOverdue: boolean
): number {
  let score = 0;

  // 扣分次数权重（最高40分）
  score += Math.min(deductionCount * 8, 40);

  // 逾期状态权重（最高25分）
  if (isOverdue) {
    score += 25;
  }

  // 距今时间权重（最高20分）
  const now = new Date();
  const daysSinceDeduction = Math.floor(
    (now.getTime() - new Date(record.deductionDate).getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysSinceDeduction <= 30) {
    score += 20; // 30天内扣分
  } else if (daysSinceDeduction <= 90) {
    score += 15; // 90天内扣分
  } else if (daysSinceDeduction <= 180) {
    score += 10; // 180天内扣分
  } else if (daysSinceDeduction <= 365) {
    score += 5; // 1年内扣分
  }

  // 状态权重（最高15分）
  if (record.status === 'overdue') {
    score += 15;
  } else if (record.status === 'pending') {
    score += 10;
  } else if (record.status === 'in_progress') {
    score += 5;
  }

  return Math.round(score);
}

/**
 * 按频率优先级排序
 */
export function prioritizeByFrequency(
  recommendations: StudyRecommendation[]
): StudyRecommendation[] {
  return [...recommendations].sort((a, b) => {
    // 首先按扣分次数降序
    if (b.deductionCount !== a.deductionCount) {
      return b.deductionCount - a.deductionCount;
    }
    // 然后按优先级分数降序
    return b.priority - a.priority;
  });
}

/**
 * 按最近扣分时间排序
 */
export function prioritizeByRecency(recommendations: StudyRecommendation[]): StudyRecommendation[] {
  return [...recommendations].sort((a, b) => {
    // 按最后扣分日期降序（最新的在前）
    return new Date(b.lastDeductionDate).getTime() - new Date(a.lastDeductionDate).getTime();
  });
}

/**
 * 按逾期优先级排序
 */
export function prioritizeByOverdue(recommendations: StudyRecommendation[]): StudyRecommendation[] {
  return [...recommendations].sort((a, b) => {
    // 按优先级分数降序
    return b.priority - a.priority;
  });
}

/**
 * 格式化备考建议为可读字符串
 */
export function formatRecommendation(rec: StudyRecommendation): string {
  const lines: string[] = [];

  lines.push(`【${rec.clauseCode}】${rec.clauseTitle}`);
  lines.push(`  扣分次数: ${rec.deductionCount} 次`);
  lines.push(`  最近扣分: ${rec.lastDeductionDate.toLocaleDateString('zh-CN')}`);
  lines.push(`  优先级: ${rec.priority} 分`);
  lines.push('  推荐原因:');

  for (const reason of rec.reasons) {
    lines.push(`    - ${reason}`);
  }

  return lines.join('\n');
}

/**
 * 格式化备考建议列表为简短摘要
 */
export function formatRecommendationSummary(recommendations: StudyRecommendation[]): string[] {
  return recommendations.map((rec, index) => {
    const priorityLabel = rec.priority >= 60 ? '【高】' : rec.priority >= 40 ? '【中】' : '【低】';
    return `${index + 1}. ${priorityLabel} ${rec.clauseCode} - ${rec.clauseTitle} (扣分${rec.deductionCount}次, 优先级${rec.priority})`;
  });
}

// 导出所有函数
export default {
  generateStudyRecommendations,
  prioritizeByFrequency,
  prioritizeByRecency,
  prioritizeByOverdue,
  generatePriorityScore,
  formatRecommendation,
  formatRecommendationSummary,
};
