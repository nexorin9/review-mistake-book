/**
 * 交互式仪表盘命令
 * 一屏显示关键指标，帮助快速了解整体情况
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  generateAnalysisSummary,
  getTopDeductedClauses,
  getCorrectiveActionStats,
} from '../services/AnalysisService';
import { loadRecords } from '../services/RecordService';
import { loadClauses } from '../services/ClauseService';
import { formatDate, truncate } from '../utils/formatters';
import { printError, printInfo, printBlank } from '../utils/console';

/**
 * 获取状态中文文本
 */
function getStatusText(status: string): string {
  const statusMap: Record<string, string> = {
    pending: '待整改',
    in_progress: '整改中',
    completed: '已完成',
    overdue: '已超时',
  };
  return statusMap[status] || status;
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: string): 'yellow' | 'blue' | 'green' | 'red' {
  const colorMap: Record<string, 'yellow' | 'blue' | 'green' | 'red'> = {
    pending: 'yellow',
    in_progress: 'blue',
    completed: 'green',
    overdue: 'red',
  };
  return colorMap[status] || 'yellow';
}

/**
 * 绘制ASCII仪表盘
 */
function drawDashboard(
  summary: any,
  stats: any,
  topClauses: any[],
  recentRecords: any[],
  clauseMap: Map<string, any>
): void {
  const width = Math.max(80, process.stdout.columns || 80);

  // 清除ANSI码获取纯文本长度的辅助函数
  const visualLength = (str: string): number => {
    return str.replace(/\x1B\[[0-9;]*m/g, '').length;
  };

  // 上边框
  console.log(chalk.cyan('╔' + '═'.repeat(width - 2) + '╗'));

  // 标题行
  const title = '  等级评审「错题本」仪表盘  ';
  const titleLen = visualLength(title);
  const titlePadding = Math.max(0, Math.floor((width - titleLen - 4) / 2));
  console.log(
    chalk.cyan('║') +
      ' '.repeat(titlePadding) +
      chalk.bgCyan.black.bold(title) +
      ' '.repeat(width - titleLen - titlePadding - 4) +
      chalk.cyan('║')
  );

  // 分隔线
  console.log(chalk.cyan('╠' + '═'.repeat(width - 2) + '╣'));

  // 第一行指标卡片
  const cardWidth = Math.floor((width - 20) / 5);
  const card1 = `总条款数: ${summary.totalClauses}`;
  const card2 = `总扣分: ${summary.totalRecords}`;
  const card3 = `待整改: ${stats.pending}`;
  const card4 = `已超时: ${stats.overdue}`;
  const card5 = `完成率: ${summary.completionRate}%`;

  const cards: { text: string; color: 'cyan' | 'blue' | 'yellow' | 'red' | 'green' }[] = [
    { text: card1, color: 'cyan' },
    { text: card2, color: 'blue' },
    { text: card3, color: 'yellow' },
    { text: card4, color: 'red' },
    { text: card5, color: 'green' },
  ];

  // chalk 颜色映射
  const chalkColor: Record<string, (text: string) => string> = {
    cyan: chalk.cyan,
    blue: chalk.blue,
    yellow: chalk.yellow,
    red: chalk.red,
    green: chalk.green,
  };

  // 构建卡片行
  const cardLineParts: string[] = [];
  let totalCardVisualLen = 0;

  for (const card of cards) {
    const padding = Math.max(0, cardWidth - card.text.length);
    const leftPad = Math.floor(padding / 2);
    const rightPad = padding - leftPad;
    const coloredCard = chalkColor[card.color](
      ` ${' '.repeat(leftPad)}${card.text}${' '.repeat(rightPad)} `
    );
    cardLineParts.push(coloredCard);
    totalCardVisualLen += card.text.length + padding + 2; // +2 for the spaces around text
  }

  // 计算剩余空间来居中卡片行
  const remainingSpace = width - 2 - totalCardVisualLen; // -2 for the ║║ border chars
  const leftSpace = Math.floor(remainingSpace / 2);
  const rightSpace = remainingSpace - leftSpace;

  console.log('║' + ' '.repeat(leftSpace) + cardLineParts.join('') + ' '.repeat(rightSpace) + '║');

  // 分隔线
  console.log(chalk.cyan('╠' + '═'.repeat(width - 2) + '╣'));

  // LEFT SECTION: TOP 5 高频扣分条款
  const leftSectionWidth = Math.floor(width * 0.45);

  // TOP 5 高频扣分条款
  console.log(chalk.cyan('║') + chalk.bold('  TOP 5 高频扣分条款'));

  if (topClauses.length === 0) {
    console.log(chalk.cyan('║') + chalk.gray('    暂无数据'));
  } else {
    for (let i = 0; i < Math.min(5, topClauses.length); i++) {
      const item = topClauses[i];
      const clause = clauseMap.get(item.clauseId);
      const clauseInfo = clause
        ? `[${clause.code}] ${truncate(clause.title, 15)}`
        : item.clauseId.substring(0, 20);
      const countStr = `×${item.count}次`;
      const line = `    ${i + 1}. ${clauseInfo}`;
      const countPad = Math.max(1, leftSectionWidth - line.length - countStr.length - 2);
      console.log(chalk.cyan('║') + line + ' '.repeat(countPad) + chalk.red.bold(countStr));
    }
  }

  // 分隔线（中间）
  console.log(chalk.cyan('║') + '─'.repeat(leftSectionWidth - 2) + '╬');

  // RECENT 5 最近添加的扣分记录
  console.log(chalk.cyan('║') + chalk.bold('  最近添加的扣分记录'));

  if (recentRecords.length === 0) {
    console.log(chalk.cyan('║') + chalk.gray('    暂无数据'));
  } else {
    for (let i = 0; i < Math.min(5, recentRecords.length); i++) {
      const record = recentRecords[i];
      const clause = clauseMap.get(record.clauseId);
      const clauseCode = clause ? clause.code.substring(0, 8) : 'Unknown';
      const dateStr = formatDate(new Date(record.deductionDate)).substring(0, 10);
      const statusText = getStatusText(record.status);
      const statusColorFn = chalk[getStatusColor(record.status)];

      const line = `    ${dateStr} ${clauseCode} `;
      const statusStr = statusText;
      const lineLen = line.length + statusStr.length;
      const padding = leftSectionWidth - lineLen - 2;
      console.log(
        chalk.cyan('║') + line + ' '.repeat(Math.max(1, padding)) + statusColorFn(statusStr)
      );
    }
  }

  // 右下空白区域填充
  const rightSectionWidth = width - leftSectionWidth - 1;
  const rightFillLines = 13; // 与左侧行数对齐
  for (let i = 0; i < rightFillLines; i++) {
    console.log(
      chalk.cyan('║') +
        ' '.repeat(leftSectionWidth - 2) +
        '║' +
        ' '.repeat(rightSectionWidth - 2) +
        chalk.cyan('║')
    );
  }

  // 下边框
  console.log(chalk.cyan('╚' + '═'.repeat(width - 2) + '╝'));

  printBlank();
  printInfo(
    '使用命令: clause <id> 查看详情 | record list 查看全部记录 | analysis summary 查看分析'
  );
}

/**
 * 创建 dashboard 命令
 */
export function createDashboardCommand(): Command {
  const dashboard = new Command('dashboard');

  dashboard
    .description('交互式仪表盘，一屏显示关键指标')
    .alias('dash')
    .action(async () => {
      try {
        printBlank();

        // 获取分析摘要
        const summary = await generateAnalysisSummary();

        // 获取整改统计
        const stats = await getCorrectiveActionStats();

        // 获取TOP5高频扣分条款
        const topClauses = await getTopDeductedClauses(5);

        // 获取最近5条扣分记录
        const allRecords = await loadRecords();
        const recentRecords = [...allRecords]
          .sort((a, b) => new Date(b.deductionDate).getTime() - new Date(a.deductionDate).getTime())
          .slice(0, 5);

        // 加载条款信息用于显示
        const clauses = await loadClauses();
        const clauseMap = new Map(clauses.map(c => [c.id, c]));

        // 绘制仪表盘
        drawDashboard(summary, stats, topClauses, recentRecords, clauseMap);
      } catch (error) {
        printError(`加载仪表盘数据失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return dashboard;
}
