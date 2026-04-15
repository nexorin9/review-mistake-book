/**
 * 条款库管理命令
 * 提供条款的查看、搜索、添加、修改、删除、导入导出功能
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import path from 'path';
import {
  loadClauses,
  getClauseById,
  getClausesByChapter,
  searchClauses,
  fuzzySearch,
  getChapters,
  addClause,
  updateClause,
  deleteClause,
  getCategories,
  getClauseCount,
  addSearchHistory,
  getSearchHistory,
  clearSearchHistory,
} from '../services/ClauseService';
import {
  exportClausesToJSON,
  exportClausesToCSV,
  exportClausesToExcel,
  importClausesFromJSON,
  importClausesFromCSV,
  importClausesFromExcel,
  mergeClauses,
} from '../services/ImportExportService';
import { generateId, formatDate } from '../utils/formatters';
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
  printKeyValueList,
} from '../utils/console';
import { Clause } from '../models/types';
import { getRecordsByClauseId } from '../services/RecordService';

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
 * 创建 clause 命令
 */
export function createClauseCommand(): Command {
  const clause = new Command('clause');

  clause.description('条款库管理：查看、搜索、添加、修改、删除条款');

  // clause list - 显示条款列表
  clause
    .command('list')
    .alias('cl')
    .description('显示条款列表（支持分页和筛选）')
    .option('-p, --page <number>', '页码', '1')
    .option('-s, --page-size <number>', '每页数量', '20')
    .option('-c, --chapter <name>', '按章节筛选')
    .option('-g, --category <name>', '按分类筛选')
    .action(async options => {
      try {
        const page = parseInt(options.page) || 1;
        const pageSize = parseInt(options.pageSize) || 20;

        let clauses: Clause[];
        if (options.chapter) {
          clauses = await getClausesByChapter(options.chapter);
        } else {
          clauses = await loadClauses();
        }

        // 按分类筛选
        if (options.category) {
          clauses = clauses.filter(
            c => c.category.toLowerCase() === options.category.toLowerCase()
          );
        }

        const total = clauses.length;
        const totalPages = Math.ceil(total / pageSize);
        const startIndex = (page - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        const paginatedClauses = clauses.slice(startIndex, endIndex);

        printBlank();
        printInfo(`条款库共有 ${total} 条记录`);
        if (totalPages > 1) {
          printInfo(`第 ${page}/${totalPages} 页，每页 ${pageSize} 条`);
        }
        printDivider();

        if (paginatedClauses.length === 0) {
          printWarning('没有找到匹配的条款');
        } else {
          // 显示表头
          console.log(`${'编号'.padEnd(8)}${'章节'.padEnd(12)}${'标题'.padEnd(30)}${'分类'}`);
          console.log(chalk.gray('─'.repeat(80)));

          for (const c of paginatedClauses) {
            const code = c.code.padEnd(8);
            const chapter = c.chapter.padEnd(12);
            const title = c.title.substring(0, 28).padEnd(30);
            const category = c.category;
            console.log(`${code}${chapter}${title}${category}`);
          }

          console.log(chalk.gray('─'.repeat(80)));
        }
        printBlank();
      } catch (error) {
        printError(`查询条款列表失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause search - 搜索条款
  clause
    .command('search <keyword>')
    .alias('cs')
    .description('搜索条款（按编号、标题、内容）')
    .option('-l, --limit <number>', '最大显示条数', '50')
    .option('-f, --fuzzy', '启用模糊匹配搜索')
    .option('--no-fuzzy', '禁用模糊匹配（精确匹配）')
    .action(async (keyword, options) => {
      try {
        const limit = parseInt(options.limit) || 50;
        const useFuzzy = options.fuzzy !== false; // 默认为true if --fuzzy flag is set

        // 添加到搜索历史
        await addSearchHistory(keyword);

        printBlank();

        if (useFuzzy) {
          // 模糊搜索模式
          const results = await fuzzySearch(keyword);

          printInfo(`模糊搜索 "${keyword}" 找到 ${results.length} 条结果`);

          if (results.length === 0) {
            printWarning('没有找到匹配的条款，尝试精确搜索...');
            const exactResults = await searchClauses(keyword);
            if (exactResults.length > 0) {
              printInfo(`精确搜索找到 ${exactResults.length} 条结果：`);
              printDivider();
              const displayResults = exactResults.slice(0, limit);
              for (let i = 0; i < displayResults.length; i++) {
                const c = displayResults[i];
                printNumberedItem(i + 1, `[${c.code}] ${c.title}`);
                printLabel('  章节', c.chapter);
                printLabel('  分类', c.category);
                printBlank();
              }
            }
          } else {
            printDivider();
            const displayResults = results.slice(0, limit);

            for (let i = 0; i < displayResults.length; i++) {
              const result = displayResults[i];
              const c = result.clause;
              const scorePercent = Math.round(result.score * 100);
              printNumberedItem(i + 1, `[${c.code}] ${c.title} ${chalk.gray(`(${scorePercent}%匹配)`)}`);
              printLabel('  匹配字段', result.matchField);
              printLabel('  内容片段', result.highlightContent);
              printLabel('  章节', c.chapter);
              printBlank();
            }

            if (results.length > limit) {
              printInfo(`... 还有 ${results.length - limit} 条结果未显示`);
            }
          }
        } else {
          // 精确搜索模式
          const results = await searchClauses(keyword);

          printInfo(`精确搜索 "${keyword}" 找到 ${results.length} 条结果`);

          if (results.length === 0) {
            printWarning('没有找到匹配的条款');
          } else {
            printDivider();
            const displayResults = results.slice(0, limit);

            for (let i = 0; i < displayResults.length; i++) {
              const c = displayResults[i];
              printNumberedItem(i + 1, `[${c.code}] ${c.title}`);
              printLabel('  章节', c.chapter);
              printLabel('  分类', c.category);
              printBlank();
            }

            if (results.length > limit) {
              printInfo(`... 还有 ${results.length - limit} 条结果未显示`);
            }
          }
        }
        printBlank();
      } catch (error) {
        printError(`搜索条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause history - 显示搜索历史
  clause
    .command('history')
    .description('显示搜索历史记录')
    .option('-c, --clear', '清除搜索历史')
    .action(async options => {
      try {
        if (options.clear) {
          await clearSearchHistory();
          printSuccess('搜索历史已清除');
          return;
        }

        const history = await getSearchHistory();

        printBlank();
        if (history.length === 0) {
          printInfo('暂无搜索历史');
        } else {
          printInfo(`搜索历史（共 ${history.length} 条）：`);
          printDivider();
          for (let i = 0; i < history.length; i++) {
            printNumberedItem(i + 1, history[i]);
          }
        }
        printBlank();
      } catch (error) {
        printError(`操作搜索历史失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause view - 查看条款详情
  clause
    .command('view <id>')
    .description('查看条款详情及关联扣分记录')
    .action(async id => {
      try {
        const clauseData = await getClauseById(id);

        if (!clauseData) {
          printError(`条款 ID "${id}" 不存在`);
          process.exit(1);
        }

        // 获取该条款的所有扣分记录
        const records = await getRecordsByClauseId(id);

        // 计算扣分统计
        const stats = {
          total: records.length,
          pending: records.filter(r => r.status === 'pending').length,
          inProgress: records.filter(r => r.status === 'in_progress').length,
          completed: records.filter(r => r.status === 'completed').length,
          overdue: records.filter(r => r.status === 'overdue').length,
        };

        printBlank();
        printDivider();
        printKeyValueList({
          ID: clauseData.id,
          条款编号: clauseData.code,
          章节: clauseData.chapter,
          小节: clauseData.section,
          标题: clauseData.title,
          分类: clauseData.category,
        });
        printDivider();
        printText('条款内容：');
        console.log(clauseData.content);
        printDivider();

        // 显示扣分统计
        printBlank();
        printInfo(`📊 扣分统计：共 ${stats.total} 次扣分`);
        console.log(
          `  待整改: ${stats.pending}  | ` +
            `整改中: ${stats.inProgress}  | ` +
            `已完成: ${stats.completed}  | ` +
            `已超时: ${stats.overdue}`
        );

        // 显示关联的扣分记录列表
        if (records.length > 0) {
          printBlank();
          printDivider();
          printInfo(`📋 关联扣分记录（${records.length} 条）：`);

          // 显示表头
          console.log(
            `${'日期'.padEnd(12)}${'状态'.padEnd(8)}${'扣分原因'.padEnd(20)}${'整改措施'.padEnd(15)}${'责任人'.padEnd(10)}`
          );
          console.log(chalk.gray('─'.repeat(80)));

          for (const record of records) {
            const dateStr = formatDate(record.deductionDate).padEnd(12);
            const statusStr = getStatusText(record.status).padEnd(8);
            const reasonStr = record.deductReason.substring(0, 18).padEnd(20);
            const actionStr = record.correctiveAction.substring(0, 13).padEnd(15);
            const responsibleStr = record.responsible.substring(0, 8).padEnd(10);
            console.log(`${dateStr}${statusStr}${reasonStr}${actionStr}${responsibleStr}`);
          }
          console.log(chalk.gray('─'.repeat(80)));

          // 显示历史整改措施汇总
          printBlank();
          printDivider();
          printInfo('📝 历史整改措施汇总：');
          const uniqueActions = [...new Set(records.map(r => r.correctiveAction))];
          for (let i = 0; i < uniqueActions.length; i++) {
            printNumberedItem(i + 1, uniqueActions[i]);
          }
        } else {
          printBlank();
          printInfo('暂无关联扣分记录');
        }

        printBlank();
      } catch (error) {
        printError(`查看条款详情失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause add - 添加条款
  clause
    .command('add')
    .description('交互式添加新条款')
    .action(async () => {
      try {
        printInfo('添加新条款（取消请按 Ctrl+C）');
        printBlank();

        const chapters = await getChapters();
        const categories = await getCategories();

        const answers = await inquirer.prompt([
          {
            type: 'input',
            name: 'code',
            message: '条款编号 (如 4.5.1):',
            validate: (input: string) => {
              if (!input.trim()) return '条款编号不能为空';
              return true;
            },
          },
          {
            type: 'list',
            name: 'chapter',
            message: '所属章节:',
            choices: chapters.length > 0 ? chapters.map(c => c.name) : ['新建章节'],
            default: chapters.length > 0 ? chapters[0].name : undefined,
          },
          {
            type: 'input',
            name: 'newChapter',
            message: '如果选择"新建章节"，请输入章节名称:',
            when: (answers: any) => answers.chapter === '新建章节',
          },
          {
            type: 'input',
            name: 'section',
            message: '小节编号:',
            default: '1',
          },
          {
            type: 'input',
            name: 'title',
            message: '条款标题:',
            validate: (input: string) => {
              if (!input.trim()) return '标题不能为空';
              return true;
            },
          },
          {
            type: 'input',
            name: 'content',
            message: '条款内容:',
            validate: (input: string) => {
              if (!input.trim()) return '内容不能为空';
              return true;
            },
          },
          {
            type: 'list',
            name: 'category',
            message: '分类:',
            choices:
              categories.length > 0
                ? [...categories, '新建分类']
                : ['医疗质量', '护理管理', '药事管理', '后勤管理', '新建分类'],
            default: categories.length > 0 ? categories[0] : '医疗质量',
          },
          {
            type: 'input',
            name: 'newCategory',
            message: '如果选择"新建分类"，请输入分类名称:',
            when: (answers: any) => answers.category === '新建分类',
          },
        ]);

        // 构建章节名
        let chapterName = answers.chapter;
        if (answers.chapter === '新建章节' && answers.newChapter) {
          chapterName = answers.newChapter;
        }

        // 构建分类名
        let categoryName = answers.category;
        if (answers.category === '新建分类' && answers.newCategory) {
          categoryName = answers.newCategory;
        }

        const newClause: Clause = {
          id: generateId(),
          code: answers.code,
          chapter: chapterName,
          section: answers.section || '1',
          title: answers.title,
          content: answers.content,
          category: categoryName,
        };

        await addClause(newClause);
        printSuccess(`条款 "${newClause.title}" (ID: ${newClause.id}) 已添加`);
        printBlank();
      } catch (error) {
        printError(`添加条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause update - 更新条款
  clause
    .command('update <id>')
    .description('交互式更新条款信息')
    .action(async id => {
      try {
        const clauseData = await getClauseById(id);

        if (!clauseData) {
          printError(`条款 ID "${id}" 不存在`);
          process.exit(1);
        }

        printInfo(`更新条款: [${clauseData.code}] ${clauseData.title}`);
        printBlank();

        const chapters = await getChapters();
        const categories = await getCategories();

        const answers = await inquirer.prompt([
          {
            type: 'input',
            name: 'code',
            message: `条款编号 [${clauseData.code}]:`,
            default: clauseData.code,
          },
          {
            type: 'list',
            name: 'chapter',
            message: `所属章节 [${clauseData.chapter}]:`,
            choices:
              chapters.length > 0
                ? [...new Set([clauseData.chapter, ...chapters.map(c => c.name)])]
                : [clauseData.chapter],
            default: clauseData.chapter,
          },
          {
            type: 'input',
            name: 'section',
            message: `小节编号 [${clauseData.section}]:`,
            default: clauseData.section,
          },
          {
            type: 'input',
            name: 'title',
            message: `条款标题 [${clauseData.title}]:`,
            default: clauseData.title,
          },
          {
            type: 'input',
            name: 'content',
            message: `条款内容:`,
            default: clauseData.content,
          },
          {
            type: 'list',
            name: 'category',
            message: `分类 [${clauseData.category}]:`,
            choices:
              categories.length > 0
                ? [...new Set([clauseData.category, ...categories])]
                : [clauseData.category],
            default: clauseData.category,
          },
        ]);

        const updates: Partial<Clause> = {};
        if (answers.code !== clauseData.code) updates.code = answers.code;
        if (answers.chapter !== clauseData.chapter) updates.chapter = answers.chapter;
        if (answers.section !== clauseData.section) updates.section = answers.section;
        if (answers.title !== clauseData.title) updates.title = answers.title;
        if (answers.content !== clauseData.content) updates.content = answers.content;
        if (answers.category !== clauseData.category) updates.category = answers.category;

        if (Object.keys(updates).length === 0) {
          printWarning('没有修改任何内容');
        } else {
          await updateClause(id, updates);
          printSuccess('条款信息已更新');
        }
        printBlank();
      } catch (error) {
        printError(`更新条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause delete - 删除条款
  clause
    .command('delete <id>')
    .description('删除条款')
    .option('-f, --force', '跳过确认直接删除')
    .action(async (id, options) => {
      try {
        const clauseData = await getClauseById(id);

        if (!clauseData) {
          printError(`条款 ID "${id}" 不存在`);
          process.exit(1);
        }

        if (!options.force) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要删除条款 [${clauseData.code}] ${clauseData.title} 吗？此操作不可恢复！`,
              default: false,
            },
          ]);

          if (!answers.confirm) {
            printWarning('已取消删除');
            return;
          }
        }

        await deleteClause(id);
        printSuccess(`条款 "${clauseData.title}" 已删除`);
        printBlank();
      } catch (error) {
        printError(`删除条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause import - 导入条款
  clause
    .command('import <file>')
    .description('从文件导入条款')
    .option('-m, --mode <mode>', '导入模式: merge(合并) 或 replace(替换)', 'merge')
    .action(async (file, options) => {
      try {
        const ext = path.extname(file).toLowerCase();
        let importedClauses: Clause[];

        printInfo(`正在从 ${file} 导入条款...`);

        if (ext === '.json') {
          importedClauses = await importClausesFromJSON(file);
        } else if (ext === '.csv') {
          importedClauses = await importClausesFromCSV(file);
        } else if (ext === '.xlsx' || ext === '.xls') {
          importedClauses = await importClausesFromExcel(file);
        } else {
          printError('不支持的文件格式，请使用 .json、.csv 或 .xlsx 文件');
          process.exit(1);
        }

        const mode = options.mode === 'replace' ? 'replace' : 'merge';
        await mergeClauses(importedClauses, mode);

        const total = await getClauseCount();
        printSuccess(`成功导入 ${importedClauses.length} 条条款（当前共 ${total} 条）`);
        printBlank();
      } catch (error) {
        printError(`导入条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause export - 导出条款
  clause
    .command('export <file>')
    .description('导出条款到文件')
    .option('-f, --format <type>', '导出格式: json, csv, xlsx', 'xlsx')
    .action(async (file, options) => {
      try {
        const format = options.format || path.extname(file).toLowerCase().replace('.', '');
        const ext = path.extname(file).toLowerCase();

        printInfo(`正在导出条款到 ${file}...`);

        // 如果文件扩展名与格式不符，自动添加扩展名
        let actualFile = file;
        if (format === 'json' && ext !== '.json') {
          actualFile = file + '.json';
        } else if (format === 'csv' && ext !== '.csv') {
          actualFile = file + '.csv';
        } else if (format === 'xlsx' && ext !== '.xlsx' && ext !== '.xls') {
          actualFile = file + '.xlsx';
        }

        if (format === 'json') {
          await exportClausesToJSON(actualFile);
        } else if (format === 'csv') {
          await exportClausesToCSV(actualFile);
        } else if (format === 'xlsx') {
          await exportClausesToExcel(actualFile);
        } else {
          printError('不支持的格式，请使用 json, csv 或 xlsx');
          process.exit(1);
        }

        printSuccess(`条款已导出到 ${actualFile}`);
        printBlank();
      } catch (error) {
        printError(`导出条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // clause batch-delete - 批量删除条款
  clause
    .command('batch-delete')
    .description('批量删除条款')
    .option('-i, --ids <ids>', '条款ID列表（逗号分隔）', val => val.split(','))
    .option('-b, --batch', '跳过确认直接删除')
    .action(async options => {
      try {
        const ids = options.ids || [];

        if (ids.length === 0) {
          printError('请提供要删除的条款ID列表，使用 -i 或 --ids 选项');
          process.exit(1);
        }

        // 获取所有条款
        const clauses = await loadClauses();
        const idSet = new Set(ids.map((id: string) => id.trim()));
        const toDelete = clauses.filter(c => idSet.has(c.id));

        if (toDelete.length === 0) {
          printWarning('没有找到匹配的条款');
          return;
        }

        printInfo(`将删除 ${toDelete.length} 条条款:`);
        for (const c of toDelete) {
          printText(`  - [${c.code}] ${c.title}`);
        }

        if (!options.batch) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要批量删除这 ${toDelete.length} 条条款吗？此操作不可恢复！`,
              default: false,
            },
          ]);
          if (!answers.confirm) {
            printWarning('已取消批量删除');
            return;
          }
        }

        // 执行批量删除
        let successCount = 0;
        let failCount = 0;
        for (const id of ids.map((id: string) => id.trim())) {
          try {
            await deleteClause(id);
            successCount++;
          } catch {
            failCount++;
          }
        }

        printSuccess(`批量删除完成：成功 ${successCount} 条，失败 ${failCount} 条`);
        printBlank();
      } catch (error) {
        printError(`批量删除条款失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return clause;
}

// 导入 chalk 以在命令中使用
import chalk from 'chalk';
