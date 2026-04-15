/**
 * 历史分析命令
 * 提供扣分趋势分析、高频条款统计、章节分布、整改完成率等分析功能
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  getTopDeductedClauses,
  getChapterDistribution,
  getCorrectiveActionStats,
  getDeductionTrendByMonth,
  getOverdueRecords,
  getCompletionRate,
  generateAnalysisSummary,
} from '../services/AnalysisService';
import { getClauseById } from '../services/ClauseService';
import { getAllTags, getRecordsByTag } from '../services/RecordService';
import { formatDate } from '../utils/formatters';
import {
  printSuccess,
  printError,
  printWarning,
  printInfo,
  printText,
  printDivider,
  printBlank,
  printLabel,
  printNumberedItem,
  printProgressBar,
  printKeyValueList,
} from '../utils/console';

/**
 * 创建 analysis 命令
 */
export function createAnalysisCommand(): Command {
  const analysis = new Command('analysis');

  analysis.description('历史分析：扣分趋势、高频条款、章节分布、整改完成率等');

  // analysis summary - 显示分析摘要
  analysis
    .command('summary')
    .alias('as')
    .description('显示分析摘要（总条款数、扣分次数、整改完成率等）')
    .action(async () => {
      try {
        const summary = await generateAnalysisSummary();

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📊 分析摘要'));
        printDivider();

        const stats = await getCorrectiveActionStats();

        printKeyValueList({
          涉及条款数: String(summary.totalClauses),
          扣分记录总数: String(summary.totalRecords),
          已完成整改: chalk.green(String(summary.completedCount)),
          待整改: chalk.yellow(String(summary.pendingCount)),
          已超时: chalk.red(String(summary.overdueCount)),
          整改完成率: chalk.cyan(`${summary.completionRate}%`),
        });

        printDivider();
        printProgressBar(summary.completedCount, summary.totalRecords);
        printDivider();
        printBlank();
      } catch (error) {
        printError(`分析摘要失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis top - 显示高频扣分条款TOP N
  analysis
    .command('top [limit]')
    .alias('at')
    .description('显示高频扣分条款TOP N（默认10条）')
    .action(async (limit: string) => {
      try {
        const topLimit = parseInt(limit) || 10;
        const topClauses = await getTopDeductedClauses(topLimit);

        printBlank();
        printDivider();
        printText(chalk.bold.cyan(`📈 TOP ${topLimit} 高频扣分条款`));
        printDivider();

        if (topClauses.length === 0) {
          printWarning('暂无扣分记录');
        } else {
          // 表头
          console.log(
            chalk.yellow.bold(`${'排名'.padEnd(6)}${'条款ID'.padEnd(20)}${'扣分次数'}`) +
              chalk.gray(' | '.padEnd(20))
          );
          console.log(chalk.gray('─'.repeat(60)));

          for (let i = 0; i < topClauses.length; i++) {
            const item = topClauses[i];
            const clause = await getClauseById(item.clauseId);
            const rank = `#${i + 1}`.padEnd(6);
            const clauseInfo = clause
              ? `[${clause.code}] ${clause.title}`.substring(0, 30).padEnd(30)
              : item.clauseId.substring(0, 30).padEnd(30);
            const count = chalk.red.bold(String(item.count));

            console.log(`${rank}${clauseInfo}${count}`);
          }

          console.log(chalk.gray('─'.repeat(60)));
        }
        printBlank();
      } catch (error) {
        printError(`查询高频条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis chapter-dist - 显示章节分布
  analysis
    .command('chapter-dist')
    .description('显示扣分条款的章节分布')
    .action(async () => {
      try {
        const distribution = await getChapterDistribution();

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📚 章节分布统计'));
        printDivider();

        if (distribution.length === 0) {
          printWarning('暂无扣分记录');
        } else {
          // 表头
          console.log(
            chalk.yellow.bold(`${'章节'.padEnd(25)}${'扣分次数'.padEnd(12)}${'占比'}`) +
              chalk.gray(' | '.padEnd(20))
          );
          console.log(chalk.gray('─'.repeat(60)));

          const total = distribution.reduce((sum, d) => sum + d.count, 0);

          for (const item of distribution) {
            const chapterName = item.chapterName.substring(0, 23).padEnd(25);
            const count = String(item.count).padEnd(12);
            const percentage = total > 0 ? ((item.count / total) * 100).toFixed(1) + '%' : '0%';

            console.log(`${chapterName}${chalk.cyan(count)}${percentage}`);
          }

          console.log(chalk.gray('─'.repeat(60)));
          printLabel('总计', `${total} 条扣分记录，分布在上方 ${distribution.length} 个章节`);
        }
        printBlank();
      } catch (error) {
        printError(`查询章节分布失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis trend - 显示月度趋势
  analysis
    .command('trend')
    .description('显示月度扣分趋势')
    .action(async () => {
      try {
        const trend = await getDeductionTrendByMonth();

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📉 月度扣分趋势'));
        printDivider();

        if (trend.length === 0) {
          printWarning('暂无扣分记录');
        } else {
          // 表头
          console.log(
            chalk.yellow.bold(`${'月份'.padEnd(15)}${'扣分次数'.padEnd(12)}${'趋势'}`) +
              chalk.gray(' | '.padEnd(20))
          );
          console.log(chalk.gray('─'.repeat(60)));

          let prevCount = 0;
          for (const item of trend) {
            const month = item.month.padEnd(15);
            const count = String(item.count).padEnd(12);

            // 计算趋势箭头
            let trendArrow = '';
            if (prevCount > 0) {
              const diff = item.count - prevCount;
              if (diff > 0) {
                trendArrow = chalk.red(' ↑' + diff);
              } else if (diff < 0) {
                trendArrow = chalk.green(' ↓' + Math.abs(diff));
              } else {
                trendArrow = chalk.gray(' ─');
              }
            } else {
              trendArrow = '';
            }

            console.log(`${month}${chalk.cyan(count)}${trendArrow}`);
            prevCount = item.count;
          }

          console.log(chalk.gray('─'.repeat(60)));
          printLabel(
            '总计',
            `${trend.reduce((sum, t) => sum + t.count, 0)} 条扣分记录，跨越 ${trend.length} 个月`
          );
        }
        printBlank();
      } catch (error) {
        printError(`查询月度趋势失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis overdue - 显示待整改记录
  analysis
    .command('overdue')
    .description('显示已超期的整改记录')
    .action(async () => {
      try {
        const overdueRecords = await getOverdueRecords();

        printBlank();
        printDivider();
        printText(chalk.bold.red('⚠️ 待整改记录（已超时）'));
        printDivider();

        if (overdueRecords.length === 0) {
          printSuccess('暂无超时记录，继续保持！');
        } else {
          printInfo(`共有 ${overdueRecords.length} 条超时记录需要关注`);
          printDivider();

          // 表头
          console.log(
            chalk.yellow.bold(`${'条款ID'.padEnd(15)}${'截止日期'.padEnd(12)}${'状态'}`) +
              chalk.gray(' | '.padEnd(20))
          );
          console.log(chalk.gray('─'.repeat(60)));

          for (const record of overdueRecords) {
            const clauseId = record.clauseId.substring(0, 13).padEnd(15);
            const deadline = formatDate(new Date(record.deadline)).padEnd(12);
            const status = chalk.red('已超时');

            console.log(`${clauseId}${deadline}${status}`);
          }

          console.log(chalk.gray('─'.repeat(60)));
          printWarning('请尽快处理上述超时记录！');
        }
        printBlank();
      } catch (error) {
        printError(`查询超时记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis stats - 显示统计数据
  analysis
    .command('stats')
    .description('显示详细统计数据')
    .action(async () => {
      try {
        const stats = await getCorrectiveActionStats();
        const completionRate = await getCompletionRate();
        const summary = await generateAnalysisSummary();
        const topClauses = await getTopDeductedClauses(5);

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📊 统计数据总览'));
        printDivider();

        // 整体统计
        printText(chalk.bold.gray('【整体情况】'));
        printKeyValueList({
          涉及条款数: String(summary.totalClauses),
          扣分记录总数: String(summary.totalRecords),
          整改完成率: chalk.cyan(`${completionRate.toFixed(2)}%`),
        });

        printBlank();
        printText(chalk.bold.gray('【整改状态分布】'));
        printKeyValueList({
          已完成: chalk.green(String(stats.completed)),
          整改中: chalk.blue(String(stats.pending)),
          已超时: chalk.red(String(stats.overdue)),
          合计: String(stats.total),
        });

        printBlank();
        printProgressBar(stats.completed, stats.total);

        printBlank();
        printText(chalk.bold.gray('【TOP 5 高频扣分条款】'));
        if (topClauses.length > 0) {
          for (let i = 0; i < topClauses.length; i++) {
            const item = topClauses[i];
            const clause = await getClauseById(item.clauseId);
            const clauseInfo = clause ? `[${clause.code}] ${clause.title}` : item.clauseId;
            printLabel(`#${i + 1}`, `${clauseInfo} - ${chalk.red(item.count + '次')}`);
          }
        } else {
          printWarning('暂无扣分记录');
        }

        printDivider();
        printBlank();
      } catch (error) {
        printError(`查询统计数据失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // analysis tag-dist - 显示标签分布
  analysis
    .command('tag-dist')
    .description('显示扣分记录的标签分布统计')
    .action(async () => {
      try {
        const allTags = await getAllTags();

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('🏷️ 标签分布统计'));
        printDivider();

        if (allTags.length === 0) {
          printWarning('暂无标签，请先为记录添加标签（使用 record tag <id> -a <tag>）');
        } else {
          // 表头
          console.log(
            chalk.yellow.bold(`${'标签'.padEnd(25)}${'记录数'.padEnd(10)}${'占比'}`) +
              chalk.gray(' | '.padEnd(20))
          );
          console.log(chalk.gray('─'.repeat(60)));

          // 获取每个标签的记录数
          const tagStats: { tag: string; count: number }[] = [];
          for (const tag of allTags) {
            const tagRecords = await getRecordsByTag(tag);
            tagStats.push({ tag, count: tagRecords.length });
          }

          // 按记录数降序排序
          tagStats.sort((a, b) => b.count - a.count);

          const total = tagStats.reduce((sum, t) => sum + t.count, 0);

          for (const stat of tagStats) {
            const tagName = stat.tag.substring(0, 23).padEnd(25);
            const count = String(stat.count).padEnd(10);
            const percentage = total > 0 ? ((stat.count / total) * 100).toFixed(1) + '%' : '0%';

            console.log(`${tagName}${chalk.cyan(count)}${percentage}`);
          }

          console.log(chalk.gray('─'.repeat(60)));
          printLabel('总计', `${total} 条记录，分布在 ${tagStats.length} 个标签`);
        }
        printBlank();
      } catch (error) {
        printError(`查询标签分布失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return analysis;
}
