/**
 * 扣分记录管理命令
 * 提供扣分记录的查看、添加、修改、删除、导入导出功能
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import path from 'path';
import chalk from 'chalk';
import {
  loadRecords,
  getRecordById,
  getRecordsByClauseId,
  getRecordsByStatus,
  addRecord,
  updateRecord,
  deleteRecord,
  getRecordCount,
  getRecordsByTag,
  getAllTags,
} from '../services/RecordService';
import { getClauseById, loadClauses, searchClauses } from '../services/ClauseService';
import {
  exportRecordsToJSON,
  exportRecordsToCSV,
  exportRecordsToExcel,
  exportAllToExcel,
  importRecordsFromJSON,
  importRecordsFromCSV,
  importRecordsFromExcel,
  mergeRecords,
} from '../services/ImportExportService';
import {
  checkOverdueRecords,
  checkUpcomingDeadlines,
  getReminderLevel,
  getDaysUntilDeadline,
} from '../services/NotificationService';
import { generateId, formatDate, formatDateTime } from '../utils/formatters';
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
import { DeductionRecord } from '../models/types';

/**
 * 创建 record 命令
 */
export function createRecordCommand(): Command {
  const record = new Command('record');

  record.description('扣分记录管理：查看、添加、修改、删除扣分记录');

  // record list - 显示记录列表
  record
    .command('list')
    .alias('rl')
    .description('显示扣分记录列表（支持筛选）')
    .option('-p, --page <number>', '页码', '1')
    .option('-s, --page-size <number>', '每页数量', '20')
    .option('-c, --clause-id <id>', '按条款ID筛选')
    .option('-t, --status <status>', '按状态筛选 (pending/in_progress/completed/overdue)')
    .option('-g, --tag <tag>', '按标签筛选')
    .option('-r, --remind', '显示到期提醒')
    .action(async options => {
      try {
        const page = parseInt(options.page) || 1;
        const pageSize = parseInt(options.pageSize) || 20;

        let records: DeductionRecord[];

        // 如果启用了提醒选项，显示提醒信息
        if (options.remind) {
          const overdueRecords = await checkOverdueRecords();
          const upcomingRecords = await checkUpcomingDeadlines(7);

          printBlank();
          printDivider();
          console.log(chalk.bold.cyan('🔔 整改提醒'));

          if (overdueRecords.length > 0) {
            printDivider();
            console.log(chalk.red(`🚨 已超期: ${overdueRecords.length} 条`));
            for (const r of overdueRecords.slice(0, 5)) {
              const days = Math.ceil(
                (new Date().getTime() - new Date(r.deadline).getTime()) / (1000 * 60 * 60 * 24)
              );
              console.log(
                chalk.red(`   • ${r.id.substring(0, 8)} - ${r.responsible} (超期 ${days} 天)`)
              );
            }
            if (overdueRecords.length > 5) {
              console.log(chalk.gray(`   ... 还有 ${overdueRecords.length - 5} 条`));
            }
          }

          if (upcomingRecords.length > 0) {
            printDivider();
            console.log(chalk.yellow(`⏰ 即将到期: ${upcomingRecords.length} 条`));
            for (const r of upcomingRecords.slice(0, 5)) {
              const days = getDaysUntilDeadline(r);
              console.log(
                chalk.yellow(
                  `   • ${r.id.substring(0, 8)} - ${r.responsible} (${days === 0 ? '今天到期' : `${days} 天后到期`})`
                )
              );
            }
            if (upcomingRecords.length > 5) {
              console.log(chalk.gray(`   ... 还有 ${upcomingRecords.length - 5} 条`));
            }
          }

          if (overdueRecords.length === 0 && upcomingRecords.length === 0) {
            printDivider();
            printSuccess('暂无到期提醒，状态良好！');
          }
          printDivider();
          printBlank();
        }

        // 按条件筛选
        if (options.clauseId) {
          records = await getRecordsByClauseId(options.clauseId);
        } else if (options.status) {
          records = await getRecordsByStatus(options.status);
        } else if (options.tag) {
          records = await getRecordsByTag(options.tag);
        } else {
          records = await loadRecords();
        }

        // 获取条款信息用于显示
        const clauses = await loadClauses();
        const clauseMap = new Map(clauses.map(c => [c.id, c]));

        const total = records.length;
        const totalPages = Math.ceil(total / pageSize);
        const startIndex = (page - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        const paginatedRecords = records.slice(startIndex, endIndex);

        printBlank();
        printInfo(`扣分记录共有 ${total} 条`);
        if (totalPages > 1) {
          printInfo(`第 ${page}/${totalPages} 页，每页 ${pageSize} 条`);
        }
        printDivider();

        if (paginatedRecords.length === 0) {
          printWarning('没有找到匹配的记录');
        } else {
          // 显示表头
          console.log(
            `${'ID'.substring(0, 8).padEnd(10)}${'日期'.padEnd(12)}${'条款'.padEnd(10)}${'状态'.padEnd(10)}${'责任人'.padEnd(10)}`
          );
          console.log(chalk.gray('─'.repeat(80)));

          for (const r of paginatedRecords) {
            const clause = clauseMap.get(r.clauseId);
            const clauseCode = clause ? clause.code.substring(0, 8) : r.clauseId.substring(0, 8);
            const id = r.id.substring(0, 8);
            const date = formatDate(new Date(r.deductionDate)).substring(0, 10);
            const statusText = getStatusText(r.status);
            const responsible = r.responsible.substring(0, 8);
            console.log(
              `${id.padEnd(10)}${date.padEnd(12)}${clauseCode.padEnd(10)}${statusText.padEnd(10)}${responsible}`
            );
          }

          console.log(chalk.gray('─'.repeat(80)));
        }
        printBlank();
      } catch (error) {
        printError(`查询扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record view - 查看记录详情
  record
    .command('view <id>')
    .description('查看扣分记录详情')
    .action(async id => {
      try {
        const recordData = await getRecordById(id);

        if (!recordData) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        // 获取关联的条款信息
        const clause = await getClauseById(recordData.clauseId);

        printBlank();
        printDivider();
        printKeyValueList({
          ID: recordData.id,
          关联条款: clause ? `[${clause.code}] ${clause.title}` : recordData.clauseId,
          扣分日期: formatDateTime(new Date(recordData.deductionDate)),
          责任人: recordData.responsible,
          整改期限: formatDateTime(new Date(recordData.deadline)),
          状态: getStatusText(recordData.status),
        });
        printDivider();
        printText('扣分原因：');
        console.log(recordData.deductReason);
        printDivider();
        printText('整改措施：');
        console.log(recordData.correctiveAction);

        if (recordData.notes) {
          printDivider();
          printText('备注：');
          console.log(recordData.notes);
        }

        if (recordData.tags && recordData.tags.length > 0) {
          printDivider();
          printLabel('标签', recordData.tags.join(', '));
        }

        printDivider();
        printBlank();
      } catch (error) {
        printError(`查看扣分记录详情失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // 常见扣分原因模板
  const COMMON_DEDUCTION_REASONS = [
    '制度流程不健全或未更新',
    '培训记录不完整',
    '执行落实不到位',
    '标识标签不规范',
    '设施设备维护不及时',
    '院感防控措施落实不力',
    '病历书写不规范',
    '药品管理存在漏洞',
    '应急演练未按要求开展',
    '台账记录不完整',
    '人员资质或配置不符合要求',
    '未按要求定期自查',
    '问题整改未形成闭环',
    '其他（请手动输入）',
  ];

  // record add - 添加扣分记录
  record
    .command('add')
    .alias('ra')
    .description('交互式添加新扣分记录')
    .action(async () => {
      try {
        printInfo('添加新扣分记录（取消请按 Ctrl+C）');
        printBlank();

        // 加载条款库供选择
        const clauses = await loadClauses();

        if (clauses.length === 0) {
          printWarning('条款库为空，请先添加条款（使用 clause add）');
          process.exit(1);
        }

        // 状态选项
        const statusChoices = [
          { name: '待整改', value: 'pending' },
          { name: '整改中', value: 'in_progress' },
          { name: '已完成', value: 'completed' },
        ];

        // 第一步：询问是否需要搜索条款
        const searchAnswer = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'useSearch',
            message: '是否需要搜索条款？',
            default: false,
          },
        ]);

        let selectedClauseId: string;

        if (searchAnswer.useSearch) {
          // 搜索模式：先搜索再选择
          const keywordAnswer = await inquirer.prompt([
            {
              type: 'input',
              name: 'keyword',
              message: '输入搜索关键词（条款编号、标题或内容）:',
              validate: (input: string) => {
                if (!input.trim()) return '搜索关键词不能为空';
                return true;
              },
            },
          ]);

          // 执行搜索
          const searchResults = await searchClauses(keywordAnswer.keyword);

          if (searchResults.length === 0) {
            printWarning(`未找到包含"${keywordAnswer.keyword}"的条款，将显示全部条款`);
            // 显示全部条款让用户选择
            const clauseChoices = clauses.map((c, idx) => ({
              name: `[${c.code}] ${c.title} (${c.chapter})`,
              value: c.id,
              short: `${idx + 1}`,
            }));

            const selectAnswer = await inquirer.prompt([
              {
                type: 'rawlist',
                name: 'clauseId',
                message: `选择关联条款 (共 ${clauses.length} 条):`,
                choices: clauseChoices,
              },
            ]);
            selectedClauseId = selectAnswer.clauseId;
          } else {
            printInfo(`找到 ${searchResults.length} 条匹配的条款`);
            const clauseChoices = searchResults.map((c, idx) => ({
              name: `[${c.code}] ${c.title} (${c.chapter})`,
              value: c.id,
              short: `${idx + 1}`,
            }));

            const selectAnswer = await inquirer.prompt([
              {
                type: 'rawlist',
                name: 'clauseId',
                message: `选择关联条款 (找到 ${searchResults.length} 条):`,
                choices: clauseChoices,
              },
            ]);
            selectedClauseId = selectAnswer.clauseId;
          }
        } else {
          // 直接选择模式：显示全部条款
          const clauseChoices = clauses.map((c, idx) => ({
            name: `[${c.code}] ${c.title} (${c.chapter})`,
            value: c.id,
            short: `${idx + 1}`,
          }));

          const selectAnswer = await inquirer.prompt([
            {
              type: 'rawlist',
              name: 'clauseId',
              message: `选择关联条款 (共 ${clauses.length} 条):`,
              choices: clauseChoices,
            },
          ]);
          selectedClauseId = selectAnswer.clauseId;
        }

        // 第二步：选择或输入扣分原因
        const reasonChoiceAnswer = await inquirer.prompt([
          {
            type: 'rawlist',
            name: 'reasonChoice',
            message: '选择扣分原因模板:',
            choices: COMMON_DEDUCTION_REASONS,
          },
        ]);

        let deductReason: string;
        if (reasonChoiceAnswer.reasonChoice === '其他（请手动输入）') {
          const customReason = await inquirer.prompt([
            {
              type: 'input',
              name: 'reason',
              message: '请输入扣分原因:',
              validate: (input: string) => {
                if (!input.trim()) return '扣分原因不能为空';
                return true;
              },
            },
          ]);
          deductReason = customReason.reason;
        } else {
          deductReason = reasonChoiceAnswer.reasonChoice;
          // 询问是否需要补充说明
          const supplementAnswer = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'needsSupplement',
              message: '是否需要补充说明？',
              default: false,
            },
          ]);
          if (supplementAnswer.needsSupplement) {
            const supplement = await inquirer.prompt([
              {
                type: 'input',
                name: 'detail',
                message: '补充说明:',
              },
            ]);
            if (supplement.detail.trim()) {
              deductReason = `${deductReason}：${supplement.detail}`;
            }
          }
        }

        // 第三步：输入整改措施
        const correctiveAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'correctiveAction',
            message: '整改措施:',
            validate: (input: string) => {
              if (!input.trim()) return '整改措施不能为空';
              return true;
            },
          },
        ]);

        // 第四步：输入责任人
        const responsibleAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'responsible',
            message: '责任人:',
            validate: (input: string) => {
              if (!input.trim()) return '责任人不能为空';
              return true;
            },
          },
        ]);

        // 第五步：设置整改期限
        const deadlineAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'deadline',
            message: '整改期限 (YYYY-MM-DD):',
            default: () => {
              const d = new Date();
              d.setDate(d.getDate() + 30);
              return d.toISOString().split('T')[0];
            },
            validate: (input: string) => {
              const date = new Date(input);
              if (isNaN(date.getTime())) return '请输入有效日期 (YYYY-MM-DD)';
              return true;
            },
          },
        ]);

        // 第六步：选择状态
        const statusAnswer = await inquirer.prompt([
          {
            type: 'rawlist',
            name: 'status',
            message: '状态:',
            choices: statusChoices,
            default: 'pending',
          },
        ]);

        // 第七步：可选信息
        const optionalAnswer = await inquirer.prompt([
          {
            type: 'input',
            name: 'notes',
            message: '备注 (可选，直接回车跳过):',
          },
          {
            type: 'input',
            name: 'tags',
            message: '标签 (用逗号分隔，可选，直接回车跳过):',
          },
        ]);

        // 构建新记录
        const newRecord: DeductionRecord = {
          id: generateId(),
          clauseId: selectedClauseId,
          deductionDate: new Date(),
          deductReason: deductReason,
          correctiveAction: correctiveAnswer.correctiveAction,
          responsible: responsibleAnswer.responsible,
          deadline: new Date(deadlineAnswer.deadline),
          status: statusAnswer.status,
          notes: optionalAnswer.notes || undefined,
          tags: optionalAnswer.tags
            ? optionalAnswer.tags
                .split(',')
                .map((t: string) => t.trim())
                .filter((t: string) => t)
            : undefined,
        };

        await addRecord(newRecord);
        printSuccess(`扣分记录 (ID: ${newRecord.id}) 已添加`);

        // 显示关联的条款信息
        const selectedClause = await getClauseById(selectedClauseId);
        if (selectedClause) {
          printInfo(`关联条款: [${selectedClause.code}] ${selectedClause.title}`);
        }
        printBlank();
      } catch (error) {
        printError(`添加扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record update - 更新扣分记录
  record
    .command('update <id>')
    .description('交互式更新扣分记录')
    .action(async id => {
      try {
        const recordData = await getRecordById(id);

        if (!recordData) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        printInfo(`更新扣分记录: ${id}`);
        printBlank();

        // 状态选项
        const statusChoices = [
          { name: '待整改', value: 'pending' },
          { name: '整改中', value: 'in_progress' },
          { name: '已完成', value: 'completed' },
        ];

        const answers = await inquirer.prompt([
          {
            type: 'input',
            name: 'deductReason',
            message: `扣分原因 [${recordData.deductReason.substring(0, 30)}...]:`,
            default: recordData.deductReason,
          },
          {
            type: 'input',
            name: 'correctiveAction',
            message: `整改措施 [${recordData.correctiveAction.substring(0, 30)}...]:`,
            default: recordData.correctiveAction,
          },
          {
            type: 'input',
            name: 'responsible',
            message: `责任人 [${recordData.responsible}]:`,
            default: recordData.responsible,
          },
          {
            type: 'input',
            name: 'deadline',
            message: `整改期限 (YYYY-MM-DD) [${formatDate(new Date(recordData.deadline))}]:`,
            default: formatDate(new Date(recordData.deadline)),
          },
          {
            type: 'list',
            name: 'status',
            message: `状态 [${getStatusText(recordData.status)}]:`,
            choices: statusChoices,
            default: recordData.status,
          },
          {
            type: 'input',
            name: 'notes',
            message: `备注 [${recordData.notes || ''}]:`,
            default: recordData.notes || '',
          },
        ]);

        const updates: Partial<DeductionRecord> = {};

        if (answers.deductReason !== recordData.deductReason) {
          updates.deductReason = answers.deductReason;
        }
        if (answers.correctiveAction !== recordData.correctiveAction) {
          updates.correctiveAction = answers.correctiveAction;
        }
        if (answers.responsible !== recordData.responsible) {
          updates.responsible = answers.responsible;
        }
        if (answers.deadline !== formatDate(new Date(recordData.deadline))) {
          updates.deadline = new Date(answers.deadline);
        }
        if (answers.status !== recordData.status) {
          updates.status = answers.status;
        }
        if (answers.notes !== (recordData.notes || '')) {
          updates.notes = answers.notes || undefined;
        }

        if (Object.keys(updates).length === 0) {
          printWarning('没有修改任何内容');
        } else {
          await updateRecord(id, updates);
          printSuccess('扣分记录已更新');
        }
        printBlank();
      } catch (error) {
        printError(`更新扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record delete - 删除扣分记录
  record
    .command('delete <id>')
    .description('删除扣分记录')
    .option('-f, --force', '跳过确认直接删除')
    .action(async (id, options) => {
      try {
        const recordData = await getRecordById(id);

        if (!recordData) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        if (!options.force) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要删除这条扣分记录吗？此操作不可恢复！`,
              default: false,
            },
          ]);

          if (!answers.confirm) {
            printWarning('已取消删除');
            return;
          }
        }

        await deleteRecord(id);
        printSuccess(`扣分记录已删除`);
        printBlank();
      } catch (error) {
        printError(`删除扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record import - 导入扣分记录
  record
    .command('import <file>')
    .description('从文件导入扣分记录')
    .option('-m, --mode <mode>', '导入模式: merge(合并) 或 replace(替换)', 'merge')
    .action(async (file, options) => {
      try {
        const ext = path.extname(file).toLowerCase();
        let importedRecords: DeductionRecord[];

        printInfo(`正在从 ${file} 导入扣分记录...`);

        if (ext === '.json') {
          importedRecords = await importRecordsFromJSON(file);
        } else if (ext === '.csv') {
          importedRecords = await importRecordsFromCSV(file);
        } else if (ext === '.xlsx' || ext === '.xls') {
          importedRecords = await importRecordsFromExcel(file);
        } else {
          printError('不支持的文件格式，请使用 .json、.csv 或 .xlsx 文件');
          process.exit(1);
        }

        const mode = options.mode === 'replace' ? 'replace' : 'merge';
        await mergeRecords(importedRecords, mode);

        const total = await getRecordCount();
        printSuccess(`成功导入 ${importedRecords.length} 条记录（当前共 ${total} 条）`);
        printBlank();
      } catch (error) {
        printError(`导入扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record export - 导出扣分记录
  record
    .command('export <file>')
    .description('导出扣分记录到文件')
    .option('-f, --format <type>', '导出格式: json, csv, xlsx, all (综合报表)', 'xlsx')
    .action(async (file, options) => {
      try {
        const format = options.format || path.extname(file).toLowerCase().replace('.', '');
        const ext = path.extname(file).toLowerCase();

        printInfo(`正在导出扣分记录到 ${file}...`);

        // 如果文件扩展名与格式不符，自动添加扩展名
        let actualFile = file;
        if (format === 'json' && ext !== '.json') {
          actualFile = file + '.json';
        } else if (format === 'csv' && ext !== '.csv') {
          actualFile = file + '.csv';
        } else if ((format === 'xlsx' || format === 'all') && ext !== '.xlsx' && ext !== '.xls') {
          actualFile = file + '.xlsx';
        }

        if (format === 'all') {
          // 综合报表：导出条款库、扣分记录、统计分析到一个Excel文件
          printInfo('正在生成综合报表（条款库 + 扣分记录 + 统计分析）...');
          await exportAllToExcel(actualFile);
          printSuccess(`综合报表已导出到 ${actualFile}`);
        } else if (format === 'json') {
          await exportRecordsToJSON(actualFile);
          printSuccess(`扣分记录已导出到 ${actualFile}`);
        } else if (format === 'csv') {
          await exportRecordsToCSV(actualFile);
          printSuccess(`扣分记录已导出到 ${actualFile}`);
        } else if (format === 'xlsx') {
          await exportRecordsToExcel(actualFile);
          printSuccess(`扣分记录已导出到 ${actualFile}`);
        } else {
          printError('不支持的格式，请使用 json, csv, xlsx 或 all');
          process.exit(1);
        }

        printBlank();
      } catch (error) {
        printError(`导出扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record batch-status - 批量更新状态
  record
    .command('batch-status')
    .description('批量更新扣分记录状态')
    .option('-i, --ids <ids>', '记录ID列表（逗号分隔）', val => val.split(','))
    .option('-s, --status <status>', '新状态 (pending/in_progress/completed/overdue)')
    .option('-b, --batch', '跳过确认直接执行')
    .action(async options => {
      try {
        const ids = options.ids || [];
        const newStatus = options.status;

        if (ids.length === 0) {
          printError('请提供要更新的记录ID列表，使用 -i 或 --ids 选项');
          process.exit(1);
        }

        if (!newStatus) {
          printError('请提供新状态，使用 -s 或 --status 选项');
          process.exit(1);
        }

        const validStatuses = ['pending', 'in_progress', 'completed', 'overdue'];
        if (!validStatuses.includes(newStatus)) {
          printError(`无效的状态值 "${newStatus}"，有效值为: ${validStatuses.join(', ')}`);
          process.exit(1);
        }

        // 获取所有记录
        const records = await loadRecords();
        const idSet = new Set(ids.map((id: string) => id.trim()));
        const toUpdate = records.filter(r => idSet.has(r.id));

        if (toUpdate.length === 0) {
          printWarning('没有找到匹配的记录');
          return;
        }

        printInfo(`将更新 ${toUpdate.length} 条记录的状态为 "${getStatusText(newStatus)}"`);

        if (!options.batch) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要批量更新这 ${toUpdate.length} 条记录的状态吗？`,
              default: false,
            },
          ]);
          if (!answers.confirm) {
            printWarning('已取消批量更新');
            return;
          }
        }

        // 执行批量更新
        let successCount = 0;
        let failCount = 0;
        for (const id of ids.map((id: string) => id.trim())) {
          try {
            await updateRecord(id, { status: newStatus as DeductionRecord['status'] });
            successCount++;
          } catch {
            failCount++;
          }
        }

        printSuccess(`批量更新完成：成功 ${successCount} 条，失败 ${failCount} 条`);
        printBlank();
      } catch (error) {
        printError(`批量更新状态失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record batch-responsible - 批量设置责任人
  record
    .command('batch-responsible')
    .description('批量设置扣分记录的责任人')
    .option('-i, --ids <ids>', '记录ID列表（逗号分隔）', val => val.split(','))
    .option('-r, --responsible <name>', '责任人名称')
    .option('-b, --batch', '跳过确认直接执行')
    .action(async options => {
      try {
        const ids = options.ids || [];
        const responsible = options.responsible;

        if (ids.length === 0) {
          printError('请提供要更新的记录ID列表，使用 -i 或 --ids 选项');
          process.exit(1);
        }

        if (!responsible) {
          printError('请提供责任人名称，使用 -r 或 --responsible 选项');
          process.exit(1);
        }

        // 获取所有记录
        const records = await loadRecords();
        const idSet = new Set(ids.map((id: string) => id.trim()));
        const toUpdate = records.filter(r => idSet.has(r.id));

        if (toUpdate.length === 0) {
          printWarning('没有找到匹配的记录');
          return;
        }

        printInfo(`将更新 ${toUpdate.length} 条记录的责任人为 "${responsible}"`);

        if (!options.batch) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要批量更新这 ${toUpdate.length} 条记录的责任人吗？`,
              default: false,
            },
          ]);
          if (!answers.confirm) {
            printWarning('已取消批量更新');
            return;
          }
        }

        // 执行批量更新
        let successCount = 0;
        let failCount = 0;
        for (const id of ids.map((id: string) => id.trim())) {
          try {
            await updateRecord(id, { responsible });
            successCount++;
          } catch {
            failCount++;
          }
        }

        printSuccess(`批量更新完成：成功 ${successCount} 条，失败 ${failCount} 条`);
        printBlank();
      } catch (error) {
        printError(`批量更新责任人失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record batch-deadline - 批量设置截止日期
  record
    .command('batch-deadline')
    .description('批量设置扣分记录的整改期限')
    .option('-i, --ids <ids>', '记录ID列表（逗号分隔）', val => val.split(','))
    .option('-d, --deadline <date>', '整改期限 (YYYY-MM-DD)')
    .option('-b, --batch', '跳过确认直接执行')
    .action(async options => {
      try {
        const ids = options.ids || [];
        const deadlineStr = options.deadline;

        if (ids.length === 0) {
          printError('请提供要更新的记录ID列表，使用 -i 或 --ids 选项');
          process.exit(1);
        }

        if (!deadlineStr) {
          printError('请提供整改期限，使用 -d 或 --deadline 选项');
          process.exit(1);
        }

        // 验证日期格式
        const deadlineDate = new Date(deadlineStr);
        if (isNaN(deadlineDate.getTime())) {
          printError('无效的日期格式，请使用 YYYY-MM-DD 格式');
          process.exit(1);
        }

        // 获取所有记录
        const records = await loadRecords();
        const idSet = new Set(ids.map((id: string) => id.trim()));
        const toUpdate = records.filter(r => idSet.has(r.id));

        if (toUpdate.length === 0) {
          printWarning('没有找到匹配的记录');
          return;
        }

        printInfo(`将更新 ${toUpdate.length} 条记录的整改期限为 "${deadlineStr}"`);

        if (!options.batch) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要批量更新这 ${toUpdate.length} 条记录的整改期限吗？`,
              default: false,
            },
          ]);
          if (!answers.confirm) {
            printWarning('已取消批量更新');
            return;
          }
        }

        // 执行批量更新
        let successCount = 0;
        let failCount = 0;
        for (const id of ids.map((id: string) => id.trim())) {
          try {
            await updateRecord(id, { deadline: deadlineDate });
            successCount++;
          } catch {
            failCount++;
          }
        }

        printSuccess(`批量更新完成：成功 ${successCount} 条，失败 ${failCount} 条`);
        printBlank();
      } catch (error) {
        printError(`批量更新整改期限失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record batch-import - 批量导入（支持 --batch 模式）
  record
    .command('batch-import <file>')
    .description('批量导入扣分记录（支持 --batch 跳过确认）')
    .option('-m, --mode <mode>', '导入模式: merge(合并) 或 replace(替换)', 'merge')
    .option('-b, --batch', '跳过确认直接执行')
    .action(async (file, options) => {
      try {
        const ext = path.extname(file).toLowerCase();
        let importedRecords: DeductionRecord[];

        printInfo(`正在从 ${file} 导入扣分记录...`);

        if (ext === '.json') {
          importedRecords = await importRecordsFromJSON(file);
        } else if (ext === '.csv') {
          importedRecords = await importRecordsFromCSV(file);
        } else if (ext === '.xlsx' || ext === '.xls') {
          importedRecords = await importRecordsFromExcel(file);
        } else {
          printError('不支持的文件格式，请使用 .json、.csv 或 .xlsx 文件');
          process.exit(1);
        }

        printInfo(`将从文件导入 ${importedRecords.length} 条扣分记录`);

        if (!options.batch) {
          const answers = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要导入这 ${importedRecords.length} 条扣分记录吗？`,
              default: false,
            },
          ]);
          if (!answers.confirm) {
            printWarning('已取消导入');
            return;
          }
        }

        const mode = options.mode === 'replace' ? 'replace' : 'merge';
        await mergeRecords(importedRecords, mode);

        const total = await getRecordCount();
        printSuccess(`成功导入 ${importedRecords.length} 条记录（当前共 ${total} 条）`);
        printBlank();
      } catch (error) {
        printError(`导入扣分记录失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record tag - 标签管理
  record
    .command('tag <id>')
    .description('管理扣分记录标签（添加/移除/设置标签）')
    .option('-a, --add <tag>', '添加标签')
    .option('-r, --remove <tag>', '移除标签')
    .option('-s, --set <tags>', '设置标签（逗号分隔，替换现有标签）')
    .action(async (id: string, options: any) => {
      try {
        const recordData = await getRecordById(id);

        if (!recordData) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        const records = await loadRecords();
        const index = records.findIndex(r => r.id === id);

        if (index === -1) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        // 初始化标签数组
        if (!records[index].tags) {
          records[index].tags = [];
        }

        let changed = false;

        // 添加标签
        if (options.add) {
          const tagToAdd = options.add.trim();
          if (tagToAdd && !records[index].tags!.includes(tagToAdd)) {
            records[index].tags!.push(tagToAdd);
            changed = true;
            printSuccess(`已添加标签: ${tagToAdd}`);
          } else if (!tagToAdd) {
            printWarning('标签不能为空');
          } else {
            printWarning(`标签 "${tagToAdd}" 已存在`);
          }
        }

        // 移除标签
        if (options.remove) {
          const tagToRemove = options.remove.trim();
          const tagIndex = records[index].tags!.indexOf(tagToRemove);
          if (tagIndex > -1) {
            records[index].tags!.splice(tagIndex, 1);
            changed = true;
            printSuccess(`已移除标签: ${tagToRemove}`);
          } else {
            printWarning(`标签 "${tagToRemove}" 不存在`);
          }
        }

        // 设置标签（替换）
        if (options.set) {
          const newTags = options.set
            .split(',')
            .map((t: string) => t.trim())
            .filter((t: string) => t);
          records[index].tags = newTags;
          changed = true;
          printSuccess(`已设置标签: ${newTags.join(', ')}`);
        }

        if (changed) {
          await updateRecord(id, { tags: records[index].tags });
        }

        // 显示当前标签
        if (records[index].tags && records[index].tags.length > 0) {
          printInfo(`当前标签: ${records[index].tags.join(', ')}`);
        } else {
          printInfo('当前无标签');
        }
        printBlank();
      } catch (error) {
        printError(`标签管理失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record tags - 列出所有标签
  record
    .command('tags')
    .description('列出所有已使用的标签')
    .action(async () => {
      try {
        const allTags = await getAllTags();

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('🏷️ 所有标签'));
        printDivider();

        if (allTags.length === 0) {
          printWarning('暂无标签，请先为记录添加标签');
        } else {
          printInfo(`共 ${allTags.length} 个标签`);
          printDivider();

          // 按字母顺序显示标签
          for (let i = 0; i < allTags.length; i++) {
            const tag = allTags[i];
            const tagRecords = await getRecordsByTag(tag);
            console.log(
              `${chalk.cyan(String(i + 1).padStart(3))}. ${chalk.yellow(tag)} ${chalk.gray(`(${tagRecords.length} 条记录)`)}`
            );
          }
        }

        printDivider();
        printBlank();
      } catch (error) {
        printError(`获取标签列表失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  // record notes - 备注管理
  record
    .command('notes <id>')
    .description('查看或添加扣分记录备注（支持备注历史）')
    .option('-a, --add <note>', '添加新备注')
    .option('-s, --show', '显示备注和历史')
    .option('-h, --history', '仅显示备注历史')
    .action(async (id: string, options: any) => {
      try {
        const recordData = await getRecordById(id);

        if (!recordData) {
          printError(`记录 ID "${id}" 不存在`);
          process.exit(1);
        }

        // 如果指定了添加备注
        if (options.add) {
          const newNote = options.add.trim();
          if (!newNote) {
            printWarning('备注内容不能为空');
            process.exit(1);
          }

          const records = await loadRecords();
          const index = records.findIndex(r => r.id === id);

          if (index === -1) {
            printError(`记录 ID "${id}" 不存在`);
            process.exit(1);
          }

          // 初始化备注历史
          if (!records[index].notesHistory) {
            records[index].notesHistory = [];
          }

          // 保存旧备注到历史（如果有）
          if (records[index].notes) {
            records[index].notesHistory!.unshift({
              content: records[index].notes!,
              timestamp: new Date(),
            });
          }

          // 设置新备注
          records[index].notes = newNote;
          records[index].notesHistory!.unshift({
            content: newNote,
            timestamp: new Date(),
          });

          await updateRecord(id, {
            notes: newNote,
            notesHistory: records[index].notesHistory,
          });

          printSuccess(`备注已添加`);
          printBlank();
        }

        // 显示备注信息
        const showNotes = options.show || (!options.add && !options.history);
        const showHistory = options.history || options.show;

        printBlank();
        printDivider();
        printText(chalk.bold.cyan('📝 备注信息'));
        printDivider();

        // 显示当前备注
        if (showNotes) {
          if (recordData.notes) {
            printLabel('当前备注', recordData.notes);
          } else {
            printWarning('暂无备注');
          }
        }

        // 显示备注历史
        if (showHistory && recordData.notesHistory && recordData.notesHistory.length > 0) {
          printBlank();
          printText(chalk.bold.cyan('📋 备注历史'));
          printDivider();

          for (let i = 0; i < recordData.notesHistory.length; i++) {
            const entry = recordData.notesHistory[i];
            const entryDate = formatDateTime(new Date(entry.timestamp));
            const isCurrent = i === 0 ? chalk.green('(当前)') : '';
            console.log(`${chalk.cyan(String(i + 1) + '.')} ${chalk.gray(entryDate)} ${isCurrent}`);
            console.log(`   ${entry.content}`);
            if (i < recordData.notesHistory.length - 1) {
              console.log(chalk.gray('   ─'.repeat(30)));
            }
          }
        }

        printDivider();
        printBlank();
      } catch (error) {
        printError(`备注操作失败: ${(error as Error).message}`);
        process.exit(1);
      }
    });

  return record;
}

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
