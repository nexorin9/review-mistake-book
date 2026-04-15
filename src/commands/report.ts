/**
 * 报表生成命令
 * 提供 HTML 报表和摘要报表的生成功能
 */

import { Command } from 'commander';
import * as fs from 'fs-extra';
import * as path from 'path';
import chalk from 'chalk';
import {
  generateAnalysisSummary,
  getTopDeductedClauses,
  getChapterDistribution,
  getDeductionTrendByMonth,
} from '../services/AnalysisService';
import { generateStudyRecommendations } from '../services/RecommendationService';
import { getClauseById, loadClauses } from '../services/ClauseService';
import { loadRecords } from '../services/RecordService';
import { generateHTMLReport, generateSummaryText } from '../services/ReportService';
import { formatDate } from '../utils/formatters';
import {
  printSuccess,
  printError,
  printWarning,
  printInfo,
  printDivider,
  printBlank,
} from '../utils/console';

/**
 * 创建 report 命令
 */
export function createReportCommand(): Command {
  const report = new Command('report');

  report.description('报表生成：生成 HTML 格式的错题本报表或摘要报表');

  // report html <file> - 生成 HTML 报表
  report
    .command('html <file>')
    .alias('rh')
    .description('生成 HTML 格式的完整分析报表')
    .action(async (file: string) => {
      try {
        printBlank();
        printInfo('正在生成 HTML 报表...');
        printDivider();

        // 获取分析数据
        const analysis = await generateAnalysisSummary();
        const recommendations = await generateStudyRecommendations();
        const topClausesRaw = await getTopDeductedClauses(10);
        const chapterDistribution = await getChapterDistribution();
        const monthlyTrend = await getDeductionTrendByMonth();

        // 获取条款详细信息
        const topClauses = await Promise.all(
          topClausesRaw.map(async item => {
            const clause = await getClauseById(item.clauseId);
            return {
              clauseId: item.clauseId,
              clauseCode: clause?.code || '',
              clauseTitle: clause?.title || '',
              count: item.count,
            };
          })
        );

        // 获取带备注的扣分记录
        const allRecords = await loadRecords();
        const clauses = await loadClauses();
        const clauseMap = new Map(clauses.map(c => [c.id, c]));
        const recordsWithNotes = allRecords
          .filter(r => r.notes && r.notes.trim().length > 0)
          .map(r => {
            const clause = clauseMap.get(r.clauseId);
            return {
              id: r.id,
              clauseCode: clause?.code || r.clauseId,
              clauseTitle: clause?.title || '-',
              deductReason: r.deductReason,
              responsible: r.responsible,
              status: r.status,
              notes: r.notes,
              deadline: formatDate(new Date(r.deadline)),
            };
          })
          .slice(0, 20); // 最多显示20条

        // 生成 HTML 报表
        const htmlContent = generateHTMLReport(
          analysis,
          recommendations,
          topClauses,
          chapterDistribution,
          monthlyTrend,
          recordsWithNotes
        );

        // 确保输出目录存在
        const outputPath = path.resolve(file);
        const outputDir = path.dirname(outputPath);
        await fs.ensureDir(outputDir);

        // 写入文件
        await fs.writeFile(outputPath, htmlContent, 'utf-8');

        printBlank();
        printSuccess(`HTML 报表已生成：${outputPath}`);
        printInfo(`报表包含 ${analysis.totalRecords} 条扣分记录的分析`);
        printBlank();
      } catch (error) {
        printError(`生成 HTML 报表失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // report summary <file> - 生成摘要报表
  report
    .command('summary <file>')
    .description('生成文本格式的分析摘要报表')
    .action(async (file: string) => {
      try {
        printBlank();
        printInfo('正在生成摘要报表...');
        printDivider();

        // 获取分析数据
        const analysis = await generateAnalysisSummary();
        const recommendations = await generateStudyRecommendations();

        // 生成摘要文本
        const summaryText = generateSummaryText(analysis, recommendations);

        // 确保输出目录存在
        const outputPath = path.resolve(file);
        const outputDir = path.dirname(outputPath);
        await fs.ensureDir(outputDir);

        // 写入文件
        await fs.writeFile(outputPath, summaryText, 'utf-8');

        printBlank();
        printSuccess(`摘要报表已生成：${outputPath}`);
        printBlank();
        // 同时在控制台显示
        console.log(summaryText);
      } catch (error) {
        printError(`生成摘要报表失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // report preview - 预览摘要（不保存文件）
  report
    .command('preview')
    .description('在终端预览分析摘要（不保存文件）')
    .action(async () => {
      try {
        printBlank();
        printInfo('正在生成分析摘要预览...');
        printDivider();

        // 获取分析数据
        const analysis = await generateAnalysisSummary();
        const recommendations = await generateStudyRecommendations();

        // 生成摘要文本
        const summaryText = generateSummaryText(analysis, recommendations);

        printBlank();
        console.log(summaryText);
      } catch (error) {
        printError(`预览失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return report;
}
