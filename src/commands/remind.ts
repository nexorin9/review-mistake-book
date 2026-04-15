/**
 * 提醒与通知命令
 * 提供到期提醒、超时记录检测、提醒设置等功能
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  checkUpcomingDeadlines,
  checkOverdueRecords,
  getReminderStats,
  getReminderLevel,
} from '../services/NotificationService';
import { getClauseById } from '../services/ClauseService';
import { formatDate } from '../utils/formatters';
import {
  printSuccess,
  printError,
  printWarning,
  printText,
  printDivider,
  printBlank,
} from '../utils/console';

/**
 * 创建 remind 命令
 */
export function createRemindCommand(): Command {
  const remind = new Command('remind');

  remind
    .description('到期提醒：显示即将到期和已超期的扣分记录')
    .option('-d, --days <number>', '提前多少天提醒', '7')
    .option('-o, --overdue', '仅显示已超期记录')
    .option('-u, --upcoming', '仅显示即将到期记录')
    .action(async options => {
      try {
        printBlank();
        printDivider();
        printText(chalk.bold.cyan('🔔 整改提醒'));
        printDivider();

        const overdueRecords = await checkOverdueRecords();
        const upcomingRecords = await checkUpcomingDeadlines(parseInt(options.days) || 7);

        // 根据选项过滤
        let displayOverdue = overdueRecords;
        let displayUpcoming = upcomingRecords;

        if (options.overdue) {
          displayUpcoming = [];
        }
        if (options.upcoming) {
          displayOverdue = [];
        }

        // 统计
        const stats = await getReminderStats();

        // 显示统计摘要
        printBlank();
        printText(chalk.bold('📊 提醒摘要'));
        printDivider();
        if (displayOverdue.length > 0) {
          console.log(chalk.red(`  🚨 已超期: ${displayOverdue.length} 条`));
        }
        if (displayUpcoming.length > 0) {
          const urgent = displayUpcoming.filter(r => getReminderLevel(r) === 'urgent').length;
          const warning = displayUpcoming.filter(r => getReminderLevel(r) === 'warning').length;
          const normal = displayUpcoming.length - urgent - warning;
          if (urgent > 0) {
            console.log(chalk.red(`  ⚡ 紧急(${urgent}天内): ${urgent} 条`));
          }
          if (warning > 0) {
            console.log(chalk.yellow(`  ⚠ 即将到期(7天内): ${warning} 条`));
          }
          if (normal > 0) {
            console.log(chalk.blue(`  📅 正常: ${normal} 条`));
          }
        }
        if (displayOverdue.length === 0 && displayUpcoming.length === 0) {
          printSuccess('暂无待整改记录，状态良好！');
        }
        printBlank();

        // 显示超期记录
        if (displayOverdue.length > 0) {
          printDivider();
          printText(chalk.bold.red('🚨 已超期记录'));
          printDivider();

          for (const record of displayOverdue) {
            const clause = await getClauseById(record.clauseId);
            const clauseCode = clause ? clause.code : record.clauseId.substring(0, 8);
            const deadline = formatDate(new Date(record.deadline));
            const overdueDays = Math.ceil(
              (new Date().getTime() - new Date(record.deadline).getTime()) / (1000 * 60 * 60 * 24)
            );

            console.log(chalk.red(`  ┌─ [${clauseCode}] ${record.responsible}`));
            console.log(chalk.red(`  │  原因: ${record.deductReason.substring(0, 40)}...`));
            console.log(chalk.red(`  │  期限: ${deadline} (超期 ${overdueDays} 天)`));
            console.log(chalk.red(`  └─ ID: ${record.id.substring(0, 8)}`));
            printBlank();
          }
        }

        // 显示即将到期记录
        if (displayUpcoming.length > 0) {
          printDivider();
          printText(chalk.bold.yellow('⏰ 即将到期记录'));
          printDivider();

          for (const record of displayUpcoming) {
            const clause = await getClauseById(record.clauseId);
            const clauseCode = clause ? clause.code : record.clauseId.substring(0, 8);
            const deadline = formatDate(new Date(record.deadline));
            const daysUntil = Math.ceil(
              (new Date(record.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
            );

            let colorFn = chalk.blue;
            if (daysUntil <= 3) {
              colorFn = chalk.red;
            } else if (daysUntil <= 7) {
              colorFn = chalk.yellow;
            }

            console.log(colorFn(`  ┌─ [${clauseCode}] ${record.responsible}`));
            console.log(colorFn(`  │  原因: ${record.deductReason.substring(0, 40)}...`));
            console.log(
              colorFn(
                `  │  期限: ${deadline} (${daysUntil === 0 ? '今天到期' : `${daysUntil} 天后到期`})`
              )
            );
            console.log(colorFn(`  └─ ID: ${record.id.substring(0, 8)}`));
            printBlank();
          }
        }

        printDivider();
        printBlank();
      } catch (error) {
        printError(`获取提醒信息失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // remind stats - 显示提醒统计
  remind
    .command('stats')
    .description('显示提醒统计信息')
    .action(async () => {
      try {
        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📊 提醒统计'));
        printDivider();

        const stats = await getReminderStats();

        printBlank();
        console.log(`  ${chalk.red('🚨')} 已超期: ${chalk.bold(stats.overdue)} 条`);
        console.log(`  ${chalk.red('⚡')} 紧急:   ${chalk.bold(stats.urgent)} 条`);
        console.log(`  ${chalk.yellow('⚠')} 预警:   ${chalk.bold(stats.warning)} 条`);
        console.log(`  ${chalk.blue('📅')} 即将到期: ${chalk.bold(stats.upcoming)} 条`);
        printBlank();

        const total =
          stats.overdue +
          stats.urgent +
          stats.warning +
          (stats.upcoming - stats.urgent - stats.warning);
        if (total === 0) {
          printSuccess('🎉 太棒了！暂无待整改记录！');
        } else {
          printWarning(`共有 ${total} 条记录需要关注`);
        }
        printBlank();
      } catch (error) {
        printError(`获取统计信息失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return remind;
}
