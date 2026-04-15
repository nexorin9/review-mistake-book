/**
 * 等级评审「错题本」CLI 主入口
 * 使用 commander 实现命令行接口
 */

import { Command } from 'commander';
import chalk from 'chalk';
import figlet from 'figlet';
import path from 'path';
import { createClauseCommand } from './commands/clause';
import { createRecordCommand } from './commands/record';
import { createAnalysisCommand } from './commands/analysis';
import { createStudyCommand } from './commands/study';
import { createReportCommand } from './commands/report';
import { createBackupCommand } from './commands/backup';
import { createDashboardCommand } from './commands/dashboard';
import { createRemindCommand } from './commands/remind';
import { createConfigCommand } from './commands/config';
import { createAuditCommand } from './commands/audit';

// CommonJS 环境下直接使用 __dirname
// 这是 TypeScript 编译为 CommonJS 时的标准做法
const CURRENT_DIR = __dirname;

// 全局选项
interface GlobalOptions {
  jsonOutput: boolean;
  quiet: boolean;
}

// 全局状态
const globalOptions: GlobalOptions = {
  jsonOutput: false,
  quiet: false,
};

/**
 * 配置 chalk 主题样式
 */
function configureChalkTheme(): void {
  // 设置 chalk 主题（chalk v5 自动检测终端颜色支持）
  chalk.level = 1; // 基础颜色支持
}

/**
 * 注册全局错误处理器
 */
function registerGlobalErrorHandlers(): void {
  // 处理未捕获的 Promise 拒绝
  process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
    if (!globalOptions.quiet) {
      console.error(chalk.red('\n[错误] 未处理的异步错误:'));
      if (reason instanceof Error) {
        console.error(chalk.red(reason.message));
        if (reason.stack) {
          console.error(chalk.gray(reason.stack));
        }
      } else {
        console.error(chalk.red(String(reason)));
      }
    }
    process.exit(1);
  });

  // 处理未捕获的异常
  process.on('uncaughtException', (error: Error) => {
    if (!globalOptions.quiet) {
      console.error(chalk.red('\n[错误] 未捕获的异常:'));
      console.error(chalk.red(error.message));
      if (error.stack) {
        console.error(chalk.gray(error.stack));
      }
    }
    process.exit(1);
  });

  // 处理 SIGINT (Ctrl+C)
  process.on('SIGINT', () => {
    if (!globalOptions.quiet) {
      console.log(chalk.yellow('\n\n操作已取消。'));
    }
    process.exit(0);
  });
}

/**
 * 打印 ASCII 艺术标题
 */
function printBanner(): void {
  if (globalOptions.quiet) return;

  const banner = figlet.textSync('错题本', {
    font: 'ANSI Shadow',
    horizontalLayout: 'default',
    verticalLayout: 'default',
    width: 80,
    whitespaceBreak: true,
  });

  console.log(chalk.cyan(banner));
  console.log(chalk.blue('='.repeat(60)));
  console.log(chalk.blue('  等级评审「错题本」管理系统 v1.0.0'));
  console.log(chalk.blue('  记录扣分条款 · 分析薄弱环节 · 助力评审备考'));
  console.log(chalk.blue('='.repeat(60)));
  console.log('');
}

/**
 * 创建主程序
 */
export function createProgram(): Command {
  const program = new Command();

  // 配置程序信息
  program
    .name('review-mistake-book')
    .version('1.0.0')
    .description(
      '等级评审「错题本」管理系统：自动记录历次等级评审/飞检被扣分条款、扣分原因、整改措施，形成可追溯的错题本，辅助下次评审备考。'
    )
    .configureHelp({
      visibleOptions: () => [],
      subcommandTerm: cmd => {
        return cmd.name() + ' ' + cmd.args;
      },
    });

  // 注册全局选项
  program
    .option('-j, --json-output', '以 JSON 格式输出结果')
    .option('-q, --quiet', '静默模式，不显示额外信息')
    .hook('preAction', thisCommand => {
      const opts = thisCommand.opts();
      globalOptions.jsonOutput = opts.jsonOutput || false;
      globalOptions.quiet = opts.quiet || false;
    });

  return program;
}

/**
 * 获取全局选项
 */
export function getGlobalOptions(): GlobalOptions {
  return { ...globalOptions };
}

/**
 * 设置全局选项
 */
export function setGlobalOptions(options: Partial<GlobalOptions>): void {
  Object.assign(globalOptions, options);
}

// 主程序入口
function main(): void {
  // 配置 chalk 主题
  configureChalkTheme();

  // 注册全局错误处理器
  registerGlobalErrorHandlers();

  // 创建程序实例
  const program = createProgram();

  // 注册子命令
  program.addCommand(createClauseCommand());
  program.addCommand(createRecordCommand());
  program.addCommand(createAnalysisCommand());
  program.addCommand(createStudyCommand());
  program.addCommand(createReportCommand());
  program.addCommand(createBackupCommand());
  program.addCommand(createDashboardCommand());
  program.addCommand(createRemindCommand());
  program.addCommand(createConfigCommand());
  program.addCommand(createAuditCommand());

  // 解析命令行参数（仅解析选项，不执行动作）
  program.parseOptions(process.argv);

  // 从解析结果中提取全局选项
  const parsedOpts = program.opts();
  if (parsedOpts) {
    globalOptions.jsonOutput = parsedOpts.jsonOutput || false;
    globalOptions.quiet = parsedOpts.quiet || false;
  }

  // 打印欢迎横幅
  printBanner();

  // 解析完整参数并执行
  program.parse(process.argv);

  // 如果没有提供任何命令，显示帮助信息
  if (process.argv.length === 2) {
    program.help();
  }
}

// 导出主要组件供其他模块使用
export { chalk, figlet };

// 运行主程序
main();
