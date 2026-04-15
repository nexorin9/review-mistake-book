/**
 * 审计日志命令
 * 提供审计日志查询、筛选和导出功能
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  getAuditLog,
  getAuditStats,
  exportAuditLog,
  getOperationTypes,
  getEntityTypes,
} from '../services/AuditLogService';
import { formatDateTime, formatRelativeTime } from '../utils/formatters';
import { getGlobalOptions } from '../cli';

/**
 * 创建审计命令
 */
export function createAuditCommand(): Command {
  const auditCmd = new Command();

  auditCmd.name('audit').description('审计日志管理');

  // audit list 命令 - 列出审计日志
  auditCmd
    .command('list')
    .alias('l')
    .description('查看审计日志')
    .option('-s, --start <date>', '开始日期 (YYYY-MM-DD)')
    .option('-e, --end <date>', '结束日期 (YYYY-MM-DD)')
    .option('-a, --action <type>', '按操作类型筛选 (create/update/delete)')
    .option('-t, --type <entityType>', '按实体类型筛选 (clause/record)')
    .option('-l, --limit <number>', '限制返回条数 (默认100)', '100')
    .action(async (options) => {
      try {
        const start = options.start ? new Date(options.start) : undefined;
        const end = options.end ? new Date(options.end + 'T23:59:59') : undefined;
        const limit = parseInt(options.limit) || 100;

        const entries = await getAuditLog(start, end, options.action, options.type);

        if (entries.length === 0) {
          console.log(chalk.yellow('\n暂无审计日志记录'));
          return;
        }

        const globalOptions = getGlobalOptions();
        if (globalOptions.jsonOutput) {
          console.log(JSON.stringify(entries.slice(0, limit), null, 2));
          return;
        }

        console.log(chalk.blue('\n审计日志:'));
        console.log(chalk.gray('─'.repeat(80)));
        console.log(
          chalk.cyan('  时间').padEnd(20) +
          chalk.cyan('操作').padEnd(10) +
          chalk.cyan('类型').padEnd(10) +
          chalk.cyan('实体ID').padEnd(15) +
          chalk.cyan('详情')
        );
        console.log(chalk.gray('─'.repeat(80)));

        const displayEntries = entries.slice(0, limit);
        for (const entry of displayEntries) {
          const time = formatRelativeTime(new Date(entry.timestamp));
          const actionColor = getActionColor(entry.action);
          console.log(
            chalk.white('  ' + time).padEnd(20) +
            actionColor(entry.action.padEnd(10)) +
            chalk.blue(entry.entityType.padEnd(10)) +
            chalk.gray(entry.entityId.substring(0, 12).padEnd(15)) +
            chalk.white(truncate(entry.details, 30))
          );
        }

        console.log(chalk.gray('─'.repeat(80)));
        console.log(chalk.blue(`  共 ${entries.length} 条记录 (显示 ${displayEntries.length} 条)`));
      } catch (error) {
        console.error(chalk.red('\n✗ 获取审计日志失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // audit stats 命令 - 显示统计信息
  auditCmd
    .command('stats')
    .alias('s')
    .description('显示审计日志统计信息')
    .action(async () => {
      try {
        const stats = await getAuditStats();
        const globalOptions = getGlobalOptions();

        if (globalOptions.jsonOutput) {
          console.log(JSON.stringify(stats, null, 2));
          return;
        }

        console.log(chalk.blue('\n审计日志统计:'));
        console.log(chalk.gray('─'.repeat(50)));

        console.log(chalk.white('  总记录数: ') + chalk.cyan(String(stats.total)));

        if (stats.dateRange.start && stats.dateRange.end) {
          console.log(
            chalk.white('  日期范围: ') +
            chalk.cyan(formatDateTime(stats.dateRange.start) + ' ~ ' + formatDateTime(stats.dateRange.end))
          );
        }

        console.log(chalk.blue('\n  按操作类型:'));
        for (const [action, count] of Object.entries(stats.byAction)) {
          const actionColor = getActionColor(action);
          console.log(chalk.white('    - ') + actionColor(action) + chalk.white(': ') + chalk.cyan(String(count)));
        }

        console.log(chalk.blue('\n  按实体类型:'));
        for (const [entityType, count] of Object.entries(stats.byEntityType)) {
          console.log(chalk.white('    - ') + chalk.blue(entityType) + chalk.white(': ') + chalk.cyan(String(count)));
        }

        console.log(chalk.gray('─'.repeat(50)));
      } catch (error) {
        console.error(chalk.red('\n✗ 获取审计统计失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // audit export 命令 - 导出审计日志
  auditCmd
    .command('export <filepath>')
    .description('导出审计日志到文件')
    .option('-s, --start <date>', '开始日期 (YYYY-MM-DD)')
    .option('-e, --end <date>', '结束日期 (YYYY-MM-DD)')
    .option('-a, --action <type>', '按操作类型筛选')
    .option('-t, --type <entityType>', '按实体类型筛选')
    .option('-f, --format <format>', '导出格式 (json/csv)', 'json')
    .action(async (filepath, options) => {
      try {
        const start = options.start ? new Date(options.start) : undefined;
        const end = options.end ? new Date(options.end + 'T23:59:59') : undefined;
        const format = (options.format || 'json').toLowerCase() as 'json' | 'csv';

        if (format !== 'json' && format !== 'csv') {
          console.error(chalk.red('\n✗ 无效的导出格式，请使用 json 或 csv'));
          process.exit(1);
        }

        const entries = await getAuditLog(start, end, options.action, options.type);

        if (entries.length === 0) {
          console.log(chalk.yellow('\n没有符合条件的审计日志可导出'));
          return;
        }

        await exportAuditLog(entries, filepath, format);
        console.log(chalk.green('\n✓ 审计日志导出成功!'));
        console.log(chalk.blue('  文件: ') + chalk.white(filepath));
        console.log(chalk.blue('  记录数: ') + chalk.cyan(String(entries.length)));
        console.log(chalk.blue('  格式: ') + chalk.cyan(format.toUpperCase()));
      } catch (error) {
        console.error(chalk.red('\n✗ 导出审计日志失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // audit types 命令 - 显示所有操作类型和实体类型
  auditCmd
    .command('types')
    .alias('t')
    .description('显示所有可用的操作类型和实体类型')
    .action(async () => {
      try {
        const actionTypes = await getOperationTypes();
        const entityTypes = await getEntityTypes();

        console.log(chalk.blue('\n操作类型:'));
        if (actionTypes.length === 0) {
          console.log(chalk.gray('  暂无记录'));
        } else {
          for (const type of actionTypes) {
            const actionColor = getActionColor(type);
            console.log(chalk.white('  - ') + actionColor(type));
          }
        }

        console.log(chalk.blue('\n实体类型:'));
        if (entityTypes.length === 0) {
          console.log(chalk.gray('  暂无记录'));
        } else {
          for (const type of entityTypes) {
            console.log(chalk.white('  - ') + chalk.blue(type));
          }
        }
      } catch (error) {
        console.error(chalk.red('\n✗ 获取类型列表失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  return auditCmd;
}

/**
 * 根据操作类型获取颜色
 */
function getActionColor(action: string): (text: string) => string {
  switch (action) {
    case 'create':
      return chalk.green;
    case 'update':
      return chalk.yellow;
    case 'delete':
      return chalk.red;
    case 'import':
      return chalk.cyan;
    case 'export':
      return chalk.blue;
    case 'restore':
      return chalk.magenta;
    case 'backup':
      return chalk.gray;
    default:
      return chalk.white;
  }
}

/**
 * 截断字符串
 */
function truncate(str: string, length: number): string {
  if (str.length <= length) {
    return str;
  }
  return str.substring(0, length - 3) + '...';
}

export default createAuditCommand;