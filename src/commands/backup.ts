/**
 * 备份命令
 * 提供数据备份、恢复和列表功能
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import {
  backup,
  listBackups,
  restore,
  deleteBackup,
  formatBackupSize,
  formatTimestamp,
  BackupInfo,
} from '../services/BackupService';
import { getGlobalOptions } from '../cli';

/**
 * 创建备份命令
 */
export function createBackupCommand(): Command {
  const backupCmd = new Command();

  backupCmd.name('backup').description('数据备份与恢复管理');

  // backup 命令 - 创建新备份
  backupCmd
    .command('create')
    .alias('c')
    .description('创建新的数据备份')
    .action(async () => {
      try {
        const backupInfo = await backup();
        console.log(chalk.green('\n✓ 备份创建成功！'));
        console.log(chalk.blue('  时间戳: ') + backupInfo.timestamp);
        console.log(chalk.blue('  文件数: ') + backupInfo.fileCount);
        console.log(chalk.blue('  大小: ') + formatBackupSize(backupInfo.size));
        console.log(chalk.blue('  路径: ') + backupInfo.path);
      } catch (error) {
        console.error(chalk.red('\n✗ 备份创建失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // list 命令 - 列出所有备份
  backupCmd
    .command('list')
    .alias('l')
    .description('列出所有可用备份')
    .action(async () => {
      try {
        const backups = await listBackups();

        if (backups.length === 0) {
          console.log(chalk.yellow('\n暂无备份记录'));
          return;
        }

        console.log(chalk.blue('\n可用备份列表:'));
        console.log(chalk.gray('─'.repeat(70)));

        const globalOptions = getGlobalOptions();
        if (globalOptions.jsonOutput) {
          console.log(JSON.stringify(backups, null, 2));
          return;
        }

        // 表格头部
        console.log(
          chalk.cyan('  时间戳').padEnd(20) +
            chalk.cyan('日期时间').padEnd(20) +
            chalk.cyan('文件数').padEnd(10) +
            chalk.cyan('大小')
        );
        console.log(chalk.gray('─'.repeat(70)));

        // 表格内容
        for (const b of backups) {
          console.log(
            chalk.white('  ' + b.timestamp).padEnd(20) +
              chalk.white(formatTimestamp(b.timestamp)).padEnd(20) +
              chalk.white(String(b.fileCount)).padEnd(10) +
              chalk.white(formatBackupSize(b.size))
          );
        }

        console.log(chalk.gray('─'.repeat(70)));
        console.log(chalk.blue(`  共 ${backups.length} 个备份`));
      } catch (error) {
        console.error(chalk.red('\n✗ 获取备份列表失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // restore 命令 - 从备份恢复
  const restoreCmd = backupCmd
    .command('restore <timestamp>')
    .description('从指定备份恢复数据')
    .action(async (timestamp: string) => {
      try {
        // 确认恢复操作
        const { confirmed } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'confirmed',
            message: chalk.yellow(`确定要从备份 ${timestamp} 恢复数据吗？当前数据将被覆盖。`),
            default: false,
          },
        ]);

        if (!confirmed) {
          console.log(chalk.yellow('\n操作已取消'));
          return;
        }

        await restore(timestamp);
        console.log(chalk.green('\n✓ 数据恢复成功！'));
      } catch (error) {
        console.error(chalk.red('\n✗ 数据恢复失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // delete 命令 - 删除备份
  backupCmd
    .command('delete <timestamp>')
    .description('删除指定备份')
    .action(async (timestamp: string) => {
      try {
        // 确认删除操作
        const { confirmed } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'confirmed',
            message: chalk.yellow(`确定要删除备份 ${timestamp} 吗？此操作不可恢复。`),
            default: false,
          },
        ]);

        if (!confirmed) {
          console.log(chalk.yellow('\n操作已取消'));
          return;
        }

        await deleteBackup(timestamp);
        console.log(chalk.green('\n✓ 备份删除成功！'));
      } catch (error) {
        console.error(chalk.red('\n✗ 删除备份失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // info 命令 - 查看备份详情
  backupCmd
    .command('info <timestamp>')
    .description('查看指定备份的详细信息')
    .action(async (timestamp: string) => {
      try {
        const { restore, getBackupDetails } = await import('../services/BackupService');
        const backupInfo = await getBackupDetails(timestamp);

        if (!backupInfo) {
          console.error(chalk.red(`\n备份 ${timestamp} 不存在`));
          process.exit(1);
        }

        console.log(chalk.blue('\n备份详细信息:'));
        console.log(chalk.gray('─'.repeat(50)));
        console.log(chalk.white('  时间戳: ') + chalk.cyan(backupInfo.timestamp));
        console.log(
          chalk.white('  创建时间: ') + chalk.cyan(backupInfo.createdAt.toLocaleString('zh-CN'))
        );
        console.log(chalk.white('  文件数: ') + chalk.cyan(String(backupInfo.fileCount)));
        console.log(chalk.white('  总大小: ') + chalk.cyan(formatBackupSize(backupInfo.size)));
        console.log(chalk.white('  路径: ') + chalk.cyan(backupInfo.path));
        console.log(chalk.gray('─'.repeat(50)));
      } catch (error) {
        console.error(chalk.red('\n✗ 获取备份信息失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  return backupCmd;
}

export default createBackupCommand;
