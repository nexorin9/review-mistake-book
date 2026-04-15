/**
 * 配置命令
 * 提供配置的查看、设置、重置等功能
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import {
  loadConfig,
  setConfig,
  resetConfig,
  getConfigPath,
  getConfigDescriptions,
} from '../services/ConfigService';
import { getGlobalOptions } from '../cli';

/**
 * 创建配置命令
 */
export function createConfigCommand(): Command {
  const configCmd = new Command();

  configCmd.name('config').description('配置管理');

  // config get 命令 - 查看所有配置或指定配置项
  configCmd
    .command('get [key]')
    .alias('g')
    .description('查看配置项值（不指定 key 时显示所有配置）')
    .action(async (key?: string) => {
      try {
        const config = await loadConfig();
        const globalOptions = getGlobalOptions();

        if (!key) {
          // 显示所有配置
          console.log(chalk.blue('\n当前配置:'));
          console.log(chalk.gray('─'.repeat(50)));

          const descriptions = getConfigDescriptions();

          for (const [configKey, value] of Object.entries(config)) {
            const desc = descriptions[configKey as keyof typeof descriptions] || '';
            console.log(chalk.cyan(`  ${configKey}:`) + chalk.white(` ${value}`));
            console.log(chalk.gray(`    ${desc}`));
          }

          console.log(chalk.gray('─'.repeat(50)));
          console.log(chalk.blue(`  配置文件路径: ${getConfigPath()}`));
        } else {
          // 显示指定配置项
          if (!(key in config)) {
            console.error(chalk.red(`\n✗ 未知配置项: ${key}`));
            console.log(chalk.yellow('可用配置项:'), Object.keys(config).join(', '));
            process.exit(1);
          }

          if (globalOptions.jsonOutput) {
            console.log(JSON.stringify({ [key]: config[key as keyof typeof config] }, null, 2));
          } else {
            console.log(chalk.blue(`\n${key}:`), config[key as keyof typeof config]);
          }
        }
      } catch (error) {
        console.error(chalk.red('\n✗ 获取配置失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // config set 命令 - 设置配置项值
  configCmd
    .command('set <key> <value>')
    .alias('s')
    .description('设置配置项值')
    .action(async (key: string, value: string) => {
      try {
        // 先验证值
        const config = await loadConfig();

        if (!(key in config)) {
          console.error(chalk.red(`\n✗ 未知配置项: ${key}`));
          console.log(chalk.yellow('可用配置项:'), Object.keys(config).join(', '));
          process.exit(1);
        }

        // 转换值为适当类型
        let parsedValue: any = value;
        if (key === 'defaultPageSize' || key === 'maxBackups') {
          parsedValue = parseInt(value, 10);
          if (isNaN(parsedValue)) {
            console.error(chalk.red(`\n✗ ${key} 必须是数字`));
            process.exit(1);
          }
        } else if (key === 'autoBackup') {
          parsedValue = value === 'true' || value === '1';
        }

        await setConfig(key as any, parsedValue);

        const globalOptions = getGlobalOptions();
        if (!globalOptions.quiet) {
          console.log(chalk.green(`\n✓ 配置项 ${key} 已设置为: ${parsedValue}`));
        }
      } catch (error) {
        console.error(chalk.red('\n✗ 设置配置失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // config reset 命令 - 重置为默认值
  configCmd
    .command('reset')
    .alias('r')
    .description('重置所有配置为默认值')
    .action(async () => {
      try {
        const { confirmed } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'confirmed',
            message: chalk.yellow('确定要重置所有配置为默认值吗？'),
            default: false,
          },
        ]);

        if (!confirmed) {
          console.log(chalk.yellow('\n操作已取消'));
          return;
        }

        await resetConfig();
        console.log(chalk.green('\n✓ 配置已重置为默认值'));
      } catch (error) {
        console.error(chalk.red('\n✗ 重置配置失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // config interactive 命令 - 交互式设置
  configCmd
    .command('interactive')
    .alias('i')
    .description('交互式配置向导')
    .action(async () => {
      try {
        const config = await loadConfig();
        const descriptions = getConfigDescriptions();

        const answers = await inquirer.prompt([
          {
            type: 'input',
            name: 'dataDir',
            message: '数据存储目录:',
            default: config.dataDir,
            validate: (input: string) => input.trim() !== '' || '数据目录不能为空',
          },
          {
            type: 'input',
            name: 'dateFormat',
            message: '日期格式:',
            default: config.dateFormat,
            validate: (input: string) => input.trim() !== '' || '日期格式不能为空',
          },
          {
            type: 'number',
            name: 'defaultPageSize',
            message: '默认分页大小 (1-100):',
            default: config.defaultPageSize,
            validate: (input: number) =>
              (input >= 1 && input <= 100) || '分页大小必须在 1-100 之间',
          },
          {
            type: 'confirm',
            name: 'autoBackup',
            message: '启用自动备份:',
            default: config.autoBackup,
          },
          {
            type: 'number',
            name: 'maxBackups',
            message: '最大备份数量 (1-100):',
            default: config.maxBackups,
            validate: (input: number) =>
              (input >= 1 && input <= 100) || '最大备份数量必须在 1-100 之间',
          },
        ]);

        // 保存所有配置
        await Promise.all([
          setConfig('dataDir', answers.dataDir),
          setConfig('dateFormat', answers.dateFormat),
          setConfig('defaultPageSize', answers.defaultPageSize),
          setConfig('autoBackup', answers.autoBackup),
          setConfig('maxBackups', answers.maxBackups),
        ]);

        console.log(chalk.green('\n✓ 配置已保存'));
      } catch (error) {
        console.error(chalk.red('\n✗ 配置保存失败:'));
        console.error(chalk.red((error as Error).message));
        process.exit(1);
      }
    });

  // config path 命令 - 显示配置文件路径
  configCmd
    .command('path')
    .description('显示配置文件路径')
    .action(() => {
      console.log(chalk.blue('\n配置文件路径:'));
      console.log(chalk.cyan(getConfigPath()));
    });

  return configCmd;
}

export default createConfigCommand;
