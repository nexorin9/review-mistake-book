/**
 * 备考建议命令
 * 基于历史扣分数据生成备考建议清单，按优先级排序
 */

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs-extra';
import * as path from 'path';

const { Parser } = require('json2csv');
import {
  generateStudyRecommendations,
  formatRecommendation,
  formatRecommendationSummary,
  prioritizeByFrequency,
  prioritizeByRecency,
  prioritizeByOverdue,
} from '../services/RecommendationService';
import { StudyRecommendation } from '../models/types';
import {
  printSuccess,
  printError,
  printWarning,
  printInfo,
  printText,
  printDivider,
  printBlank,
  printLabel,
} from '../utils/console';

/**
 * 创建 study 命令
 */
export function createStudyCommand(): Command {
  const study = new Command('study');

  study.description('备考建议：基于历史扣分数据生成备考建议清单');

  // study recommend - 生成备考建议
  study
    .command('recommend')
    .alias('sr')
    .description('生成备考建议清单（基于扣分频率、最近时间、逾期状态综合排序）')
    .option('-s, --sort <type>', '排序方式: priority/frequency/recency', 'priority')
    .option('-l, --limit <number>', '限制返回数量', '0')
    .action(async options => {
      try {
        const recommendations = await generateStudyRecommendations();

        if (recommendations.length === 0) {
          printWarning('暂无扣分记录，无法生成备考建议');
          printInfo('请先使用 record add 命令添加扣分记录');
          return;
        }

        // 根据排序方式排序
        let sortedRecs = recommendations;
        switch (options.sort) {
          case 'frequency':
            sortedRecs = prioritizeByFrequency(recommendations);
            break;
          case 'recency':
            sortedRecs = prioritizeByRecency(recommendations);
            break;
          case 'priority':
          default:
            sortedRecs = prioritizeByOverdue(recommendations);
            break;
        }

        // 限制数量
        const limit = parseInt(options.limit);
        if (limit > 0) {
          sortedRecs = sortedRecs.slice(0, limit);
        }

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📚 备考建议清单'));
        printDivider();

        const sortLabels: Record<string, string> = {
          priority: '优先级',
          frequency: '扣分频率',
          recency: '最近扣分',
        };
        printInfo(
          `排序方式: ${sortLabels[options.sort] || '优先级'}，共 ${sortedRecs.length} 条建议`
        );

        printBlank();

        // 显示简要列表
        const summaryLines = formatRecommendationSummary(sortedRecs);
        for (const line of summaryLines) {
          console.log(line);
        }

        printBlank();
        printDivider();

        // 显示高优先级建议详情
        const highPriority = sortedRecs.filter(r => r.priority >= 60);
        if (highPriority.length > 0) {
          printText(chalk.bold.red('🔥 高优先级建议（需优先复习）：'));
          printBlank();
          for (const rec of highPriority.slice(0, 3)) {
            console.log(formatRecommendation(rec));
            printBlank();
          }
        }

        printLabel('提示', '使用 study export <file> 可以导出备考建议');
        printBlank();
      } catch (error) {
        printError(`生成备考建议失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // study list - 显示备考清单
  study
    .command('list')
    .description('显示备考清单（简要列表形式）')
    .option('-s, --sort <type>', '排序方式: priority/frequency/recency', 'priority')
    .option('-l, --limit <number>', '限制返回数量', '20')
    .action(async options => {
      try {
        const recommendations = await generateStudyRecommendations();

        if (recommendations.length === 0) {
          printWarning('暂无扣分记录，备考清单为空');
          return;
        }

        // 根据排序方式排序
        let sortedRecs = recommendations;
        switch (options.sort) {
          case 'frequency':
            sortedRecs = prioritizeByFrequency(recommendations);
            break;
          case 'recency':
            sortedRecs = prioritizeByRecency(recommendations);
            break;
          case 'priority':
          default:
            sortedRecs = prioritizeByOverdue(recommendations);
            break;
        }

        // 限制数量
        const limit = parseInt(options.limit);
        const displayRecs = sortedRecs.slice(0, limit);

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📋 备考清单'));
        printDivider();

        // 表头
        console.log(
          chalk.yellow.bold(
            `${'#'.padEnd(4)}${'条款'.padEnd(20)}${'扣分'.padEnd(8)}${'优先级'.padEnd(8)}${'说明'}`
          )
        );
        console.log(chalk.gray('─'.repeat(70)));

        for (let i = 0; i < displayRecs.length; i++) {
          const rec = displayRecs[i];
          const num = `#${i + 1}`.padEnd(4);
          const clause = rec.clauseCode.substring(0, 18).padEnd(20);
          const count = `${rec.deductionCount}次`.padEnd(8);
          const priority =
            rec.priority >= 60
              ? chalk.red(`${rec.priority}分`)
              : rec.priority >= 40
                ? chalk.yellow(`${rec.priority}分`)
                : chalk.green(`${rec.priority}分`);
          const reason = rec.reasons[0]?.substring(0, 25) || '';

          console.log(`${num}${clause}${count}${priority.padEnd(8)}${reason}`);
        }

        console.log(chalk.gray('─'.repeat(70)));
        printLabel(
          '总计',
          `${displayRecs.length} 条建议${recommendations.length > limit ? `（共 ${recommendations.length} 条）` : ''}`
        );
        printBlank();
      } catch (error) {
        printError(`显示备考清单失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // study export - 导出备考建议
  study
    .command('export <file>')
    .description('导出备考建议到文件（支持 JSON/CSV/TXT 格式）')
    .option('-f, --format <type>', '导出格式: json/csv/txt', 'json')
    .action(async (file: string, options) => {
      try {
        const recommendations = await generateStudyRecommendations();

        if (recommendations.length === 0) {
          printWarning('暂无扣分记录，无法导出备考建议');
          return;
        }

        const exportFormat = options.format.toLowerCase();
        const filePath = file;

        // 确保目录存在
        await fs.ensureDir(path.dirname(filePath));

        if (exportFormat === 'json') {
          // 导出为 JSON
          const exportData = recommendations.map(rec => ({
            ...rec,
            lastDeductionDate:
              rec.lastDeductionDate instanceof Date
                ? rec.lastDeductionDate.toISOString()
                : rec.lastDeductionDate,
          }));
          await fs.writeJson(filePath, exportData, { spaces: 2 });
          printSuccess(`备考建议已导出到: ${filePath}`);
        } else if (exportFormat === 'csv') {
          // 导出为 CSV
          const fields = [
            'clauseId',
            'clauseCode',
            'clauseTitle',
            'deductionCount',
            'lastDeductionDate',
            'priority',
            'reasons',
          ];
          const csvData = recommendations.map(rec => ({
            ...rec,
            lastDeductionDate:
              rec.lastDeductionDate instanceof Date
                ? rec.lastDeductionDate.toISOString()
                : rec.lastDeductionDate,
            reasons: rec.reasons.join('; '),
          }));
          const parser = new Parser({ fields });
          const csv = parser.parse(csvData);
          await fs.writeFile(filePath, '\ufeff' + csv, 'utf8');
          printSuccess(`备考建议已导出到: ${filePath}`);
        } else if (exportFormat === 'txt') {
          // 导出为纯文本
          const lines: string[] = [];
          lines.push('='.repeat(60));
          lines.push('等级评审「错题本」备考建议清单');
          lines.push(`生成时间: ${new Date().toLocaleString('zh-CN')}`);
          lines.push('='.repeat(60));
          lines.push('');

          for (let i = 0; i < recommendations.length; i++) {
            const rec = recommendations[i];
            lines.push(`${i + 1}. 【${rec.clauseCode}】${rec.clauseTitle}`);
            lines.push(`   扣分次数: ${rec.deductionCount} 次`);
            lines.push(`   优先级: ${rec.priority} 分`);
            lines.push(
              `   最近扣分: ${new Date(rec.lastDeductionDate).toLocaleDateString('zh-CN')}`
            );
            lines.push('   推荐原因:');
            for (const reason of rec.reasons) {
              lines.push(`   - ${reason}`);
            }
            lines.push('');
          }

          lines.push('='.repeat(60));
          lines.push(`共 ${recommendations.length} 条备考建议`);
          lines.push('='.repeat(60));

          await fs.writeFile(filePath, lines.join('\n'), 'utf8');
          printSuccess(`备考建议已导出到: ${filePath}`);
        } else {
          printError(`不支持的导出格式: ${exportFormat}，支持 json/csv/txt`);
          process.exit(1);
        }

        printInfo(`共导出 ${recommendations.length} 条备考建议`);
      } catch (error) {
        printError(`导出备考建议失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return study;
}
