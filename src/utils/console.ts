/**
 * 工具函数库 - 控制台输出样式
 */

import chalk from 'chalk';

/**
 * 打印居中的标题栏
 */
export function printHeader(title: string): void {
  const width = process.stdout.columns || 80;
  const padding = Math.max(0, Math.floor((width - title.length - 4) / 2));
  const border = '═'.repeat(Math.max(0, width - 4));
  console.log(chalk.bgBlue.white.bold(`\n${border}`));
  console.log(chalk.bgBlue.white.bold(`  ${title.padStart(title.length + padding)}  `));
  console.log(chalk.bgBlue.white.bold(`${border}\n`));
}

/**
 * 打印成功消息（绿色）
 */
export function printSuccess(msg: string): void {
  console.log(chalk.green('✓ ') + msg);
}

/**
 * 打印错误消息（红色）
 */
export function printError(msg: string): void {
  console.log(chalk.red('✗ ') + msg);
}

/**
 * 打印警告消息（黄色）
 */
export function printWarning(msg: string): void {
  console.log(chalk.yellow('⚠ ') + msg);
}

/**
 * 打印信息消息（蓝色）
 */
export function printInfo(msg: string): void {
  console.log(chalk.blue('ℹ ') + msg);
}

/**
 * 打印普通文本
 */
export function printText(msg: string): void {
  console.log(msg);
}

/**
 * 打印带有强调的文本
 */
export function printHighlight(
  msg: string,
  color: 'green' | 'yellow' | 'blue' | 'red' | 'cyan' = 'cyan'
): void {
  const colorFn = chalk[color];
  console.log(colorFn(msg));
}

/**
 * 打印分隔线
 */
export function printDivider(): void {
  const width = process.stdout.columns || 80;
  console.log(chalk.gray('─'.repeat(width)));
}

/**
 * 打印空白行
 */
export function printBlank(): void {
  console.log('');
}

/**
 * 打印带标签的信息
 */
export function printLabel(label: string, value: string): void {
  console.log(`${chalk.gray(label + ':')} ${value}`);
}

/**
 * 打印带编号的列表项
 */
export function printNumberedItem(index: number, text: string): void {
  console.log(chalk.gray(`${String(index).padStart(2, '0')}. `) + text);
}

/**
 * 打印进度条
 */
export function printProgressBar(current: number, total: number, width: number = 40): void {
  const ratio = Math.min(current / total, 1);
  const filled = Math.floor(ratio * width);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const percentage = Math.round(ratio * 100);
  console.log(chalk.cyan(`[${bar}] ${percentage}%`));
}

/**
 * 打印表格头部
 */
export function printTableHeader(headers: string[]): void {
  const row = headers.map(h => chalk.yellow.bold(h)).join(chalk.gray(' | '));
  console.log(chalk.gray('─'.repeat(row.length)));
  console.log(row);
  console.log(chalk.gray('─'.repeat(row.length)));
}

/**
 * 打印数据表格
 */
export function printTable(data: Record<string, any>[], headers: string[]): void {
  if (data.length === 0) {
    printWarning('没有数据');
    return;
  }

  // 计算每列的最大宽度
  const colWidths: number[] = headers.map((h, i) => {
    const headerLen = h.length;
    const dataLen = Math.max(
      ...data.map(row => {
        const val = row[headers[i]];
        return val ? String(val).length : 0;
      })
    );
    return Math.max(headerLen, dataLen);
  });

  // 打印表头
  const headerRow = headers.map((h, i) => chalk.yellow.bold(h.padEnd(colWidths[i]))).join(' | ');
  console.log(chalk.gray('─'.repeat(headerRow.length)));
  console.log(headerRow);
  console.log(chalk.gray('─'.repeat(headerRow.length)));

  // 打印数据行
  data.forEach((row, rowIndex) => {
    const dataRow = headers
      .map((h, i) => {
        const val = row[h] !== undefined ? String(row[h]) : '';
        return val.padEnd(colWidths[i]);
      })
      .join(' | ');
    console.log(dataRow);
  });

  // 打印底部边框
  console.log(chalk.gray('─'.repeat(headerRow.length)));
}

/**
 * 打印键值对列表
 */
export function printKeyValueList(items: Record<string, string>): void {
  const maxKeyLen = Math.max(...Object.keys(items).map(k => k.length));
  Object.entries(items).forEach(([key, value]) => {
    const padding = ' '.repeat(maxKeyLen - key.length);
    console.log(`${chalk.gray(key + ':')} ${padding}${value}`);
  });
}

/**
 * 打印带颜色的状态标签
 */
export function printStatus(status: string): void {
  switch (status.toLowerCase()) {
    case 'pending':
    case '待整改':
      console.log(chalk.yellow('● 待整改'));
      break;
    case 'in_progress':
    case '整改中':
      console.log(chalk.blue('◐ 整改中'));
      break;
    case 'completed':
    case '已完成':
      console.log(chalk.green('✓ 已完成'));
      break;
    case 'overdue':
    case '已超时':
      console.log(chalk.red('✗ 已超时'));
      break;
    default:
      console.log(chalk.gray(status));
  }
}

/**
 * 打印文件操作结果
 */
export function printFileOperation(
  operation: 'create' | 'update' | 'delete' | 'export' | 'import',
  filename: string
): void {
  const messages: Record<
    string,
    { symbol: string; color: 'green' | 'red' | 'blue' | 'cyan'; text: string }
  > = {
    create: { symbol: '✓', color: 'green', text: '已创建' },
    update: { symbol: '↻', color: 'blue', text: '已更新' },
    delete: { symbol: '✗', color: 'red', text: '已删除' },
    export: { symbol: '↑', color: 'cyan', text: '已导出' },
    import: { symbol: '↓', color: 'cyan', text: '已导入' },
  };

  const msg = messages[operation] || { symbol: '•', color: 'gray', text: '已完成' };
  const colorFn = chalk[msg.color];
  console.log(colorFn(`${msg.symbol} ${msg.text}: ${filename}`));
}
