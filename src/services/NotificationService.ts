/**
 * 提醒与通知服务
 * 提供到期提醒、超时记录检测等功能
 */

import { DeductionRecord } from '../models/types';
import { loadRecords } from './RecordService';
import { getClauseById } from './ClauseService';

/**
 * 获取即将到期的记录
 * @param days 提前多少天提醒
 */
export async function checkUpcomingDeadlines(days: number = 7): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  const now = new Date();
  const futureDate = new Date();
  futureDate.setDate(now.getDate() + days);

  return records.filter(record => {
    // 排除已完成的记录
    if (record.status === 'completed') {
      return false;
    }

    const deadline = new Date(record.deadline);
    // 期限在当前时间之后，且在指定天数之内
    return deadline >= now && deadline <= futureDate;
  });
}

/**
 * 获取已超期的记录
 */
export async function checkOverdueRecords(): Promise<DeductionRecord[]> {
  const records = await loadRecords();
  const now = new Date();

  return records.filter(record => {
    // 排除已完成的记录
    if (record.status === 'completed') {
      return false;
    }

    const deadline = new Date(record.deadline);
    // 期限已过但未完成
    return deadline < now;
  });
}

/**
 * 获取超期天数
 */
export function getOverdueDays(record: DeductionRecord): number {
  const now = new Date();
  const deadline = new Date(record.deadline);
  const diffTime = now.getTime() - deadline.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 获取距离到期的天数（负数表示已超期）
 */
export function getDaysUntilDeadline(record: DeductionRecord): number {
  const now = new Date();
  const deadline = new Date(record.deadline);
  const diffTime = deadline.getTime() - now.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 获取到期提醒级别
 */
export function getReminderLevel(
  record: DeductionRecord
): 'overdue' | 'urgent' | 'warning' | 'normal' {
  const daysUntil = getDaysUntilDeadline(record);

  if (daysUntil < 0) {
    return 'overdue';
  } else if (daysUntil <= 3) {
    return 'urgent';
  } else if (daysUntil <= 7) {
    return 'warning';
  }
  return 'normal';
}

/**
 * 格式化超期/到期信息
 */
export async function formatReminderInfo(record: DeductionRecord): Promise<string> {
  const clause = await getClauseById(record.clauseId);
  const clauseCode = clause ? clause.code : record.clauseId.substring(0, 8);
  const daysUntil = getDaysUntilDeadline(record);

  let timeInfo: string;
  let statusIcon: string;

  if (daysUntil < 0) {
    const overdueDays = Math.abs(daysUntil);
    timeInfo = `已超期 ${overdueDays} 天`;
    statusIcon = '🚨';
  } else if (daysUntil === 0) {
    timeInfo = '今天到期';
    statusIcon = '⏰';
  } else if (daysUntil === 1) {
    timeInfo = '明天到期';
    statusIcon = '⚡';
  } else {
    timeInfo = `${daysUntil} 天后到期`;
    statusIcon = '📅';
  }

  return `${statusIcon} [${clauseCode}] ${record.responsible} - ${timeInfo}`;
}

/**
 * 统计提醒信息
 */
export async function getReminderStats(): Promise<{
  overdue: number;
  urgent: number;
  warning: number;
  upcoming: number;
}> {
  const overdueRecords = await checkOverdueRecords();
  const upcomingRecords = await checkUpcomingDeadlines(7);

  let urgent = 0;
  let warning = 0;

  for (const record of upcomingRecords) {
    const level = getReminderLevel(record);
    if (level === 'urgent') {
      urgent++;
    } else if (level === 'warning') {
      warning++;
    }
  }

  return {
    overdue: overdueRecords.length,
    urgent,
    warning,
    upcoming: upcomingRecords.length,
  };
}

// 导出所有函数
export default {
  checkUpcomingDeadlines,
  checkOverdueRecords,
  getOverdueDays,
  getDaysUntilDeadline,
  getReminderLevel,
  formatReminderInfo,
  getReminderStats,
};
