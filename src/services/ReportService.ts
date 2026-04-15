/**
 * 报表生成服务
 * 生成 HTML 格式的错题本报表，包含分析摘要、图表和备考建议
 * 支持两种模式：内联生成和模板渲染
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { AnalysisSummary, StudyRecommendation } from '../models/types';
import { formatDate } from '../utils/formatters';

/**
 * 加载 HTML 模板文件
 */
export async function loadReportTemplate(): Promise<string> {
  const templatePath = path.join(__dirname, '..', 'templates', 'report.html');
  return await fs.readFile(templatePath, 'utf-8');
}

/**
 * 简单的模板渲染函数
 * 支持 {{variable}} 和 {{#if condition}}...{{/if}} 以及 {{#each items}}...{{/each}}
 */
export function renderTemplate(
  template: string,
  data: {
    generatedDate?: string;
    totalClauses?: number;
    totalRecords?: number;
    completionRate?: number;
    pendingCount?: number;
    overdueCount?: number;
    topClauses?: { clauseId: string; clauseCode: string; clauseTitle: string; count: number }[];
    chapterDistribution?: {
      chapterId: string;
      chapterName: string;
      count: number;
      percentage: number;
    }[];
    monthlyTrend?: { month: string; count: number; height: number }[];
    monthCount?: number;
    recommendations?: {
      clauseCode: string;
      clauseTitle: string;
      priority: number;
      priorityClass: string;
      priorityLabel: string;
      reasons: string[];
    }[];
  }
): string {
  let result = template;

  // 替换简单变量
  const variables: Record<string, string | number> = {
    '{{generatedDate}}': data.generatedDate || '',
    '{{totalClauses}}': data.totalClauses || 0,
    '{{totalRecords}}': data.totalRecords || 0,
    '{{completionRate}}': data.completionRate || 0,
    '{{pendingCount}}': data.pendingCount || 0,
    '{{overdueCount}}': data.overdueCount || 0,
    '{{monthCount}}': data.monthCount || 0,
  };

  for (const [key, value] of Object.entries(variables)) {
    result = result.split(key).join(String(value));
  }

  // 处理条件块 {{#if topClauses}}...{{else}}...{{/if}}
  result = result.replace(
    /\{\{#if (\w+)\}\}([\s\S]*?)\{\{else\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, condition, ifBlock, elseBlock) => {
      const conditionValue = (data as any)[condition];
      if (conditionValue && (Array.isArray(conditionValue) ? conditionValue.length > 0 : true)) {
        return ifBlock;
      }
      return elseBlock;
    }
  );

  result = result.replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, condition, ifBlock) => {
    const conditionValue = (data as any)[condition];
    if (conditionValue && (Array.isArray(conditionValue) ? conditionValue.length > 0 : true)) {
      return ifBlock;
    }
    return '';
  });

  // 处理 each 循环 {{#each topClauses}}...{{/each}}
  result = result.replace(
    /\{\{#each (\w+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_, arrayName, itemTemplate) => {
      const array = (data as any)[arrayName];
      if (!Array.isArray(array) || array.length === 0) {
        return '';
      }
      return array
        .map((item: any, index: number) => {
          let itemResult = itemTemplate;
          // 替换 {{clauseCode}}, {{clauseTitle}}, {{count}} 等
          for (const [key, value] of Object.entries(item)) {
            itemResult = itemResult.split(`{{${key}}}`).join(String(value));
          }
          // 处理 {{add @index 1}} 辅助函数
          itemResult = itemResult.replace(/\{\{add @index 1\}\}/g, String(index + 1));
          // 处理 {{truncate chapterName 15}} 辅助函数
          itemResult = itemResult.replace(
            /\{\{truncate (\w+) (\d+)\}\}/g,
            (_match: string, prop: string, len: string) => {
              const val = String((item as any)[prop] || '');
              return val.length > parseInt(len) ? val.substring(0, parseInt(len)) + '...' : val;
            }
          );
          return itemResult;
        })
        .join('');
    }
  );

  // 清理任何剩余的未处理占位符
  result = result.replace(/\{\{[^}]+\}\}/g, '');

  return result;
}

import { DeductionRecord } from '../models/types';

/**
 * 带备注的扣分记录（用于报表展示）
 */
interface RecordWithNotes {
  id: string;
  clauseCode: string;
  clauseTitle: string;
  deductReason: string;
  responsible: string;
  status: string;
  notes?: string;
  deadline: string;
}

/**
 * 生成完整的 HTML 报表
 */
export function generateHTMLReport(
  analysis: AnalysisSummary,
  recommendations: StudyRecommendation[],
  topClauses: { clauseId: string; count: number; clauseCode?: string; clauseTitle?: string }[],
  chapterDistribution: { chapterId: string; chapterName: string; count: number }[],
  monthlyTrend: { month: string; count: number }[],
  recordsWithNotes?: RecordWithNotes[]
): string {
  const generatedDate = formatDate(new Date());

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>等级评审「错题本」分析报告</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background: #fff;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%);
      color: white;
      padding: 40px;
      text-align: center;
    }
    .header h1 {
      font-size: 2.5em;
      margin-bottom: 10px;
      text-shadow: 2px 2px 4px rgba(0,0,0,0.2);
    }
    .header p {
      font-size: 1.2em;
      opacity: 0.9;
    }
    .header .date {
      margin-top: 15px;
      font-size: 0.95em;
      opacity: 0.8;
    }
    .content {
      padding: 40px;
    }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 40px;
    }
    .card {
      background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
      border-radius: 12px;
      padding: 25px;
      text-align: center;
      transition: transform 0.3s;
    }
    .card:hover {
      transform: translateY(-5px);
    }
    .card.blue { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; }
    .card.green { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: white; }
    .card.orange { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; }
    .card.red { background: linear-gradient(135deg, #ff416c 0%, #ff4b2b 100%); color: white; }
    .card-number {
      font-size: 3em;
      font-weight: bold;
      margin-bottom: 5px;
    }
    .card-label {
      font-size: 1.1em;
      opacity: 0.9;
    }
    .section {
      margin-bottom: 40px;
    }
    .section-title {
      font-size: 1.5em;
      color: #1e3c72;
      border-left: 4px solid #2a5298;
      padding-left: 15px;
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    th {
      background: #1e3c72;
      color: white;
      padding: 15px;
      text-align: left;
      font-weight: 600;
    }
    td {
      padding: 12px 15px;
      border-bottom: 1px solid #eee;
    }
    tr:nth-child(even) {
      background: #f8f9fa;
    }
    tr:hover {
      background: #e9ecef;
    }
    .priority-high { color: #dc3545; font-weight: bold; }
    .priority-medium { color: #fd7e14; font-weight: bold; }
    .priority-low { color: #28a745; font-weight: bold; }
    .status-pending { color: #667eea; }
    .status-in_progress { color: #fd7e14; }
    .status-completed { color: #28a745; }
    .status-overdue { color: #dc3545; }
    .notes-cell {
      max-width: 200px;
      font-size: 0.9em;
      color: #495057;
    }
    .chart-container {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 30px;
      margin-top: 20px;
    }
    .chart-box {
      background: #f8f9fa;
      border-radius: 12px;
      padding: 20px;
    }
    .chart-title {
      font-size: 1.1em;
      color: #1e3c72;
      margin-bottom: 15px;
      text-align: center;
      font-weight: 600;
    }
    .bar-chart {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .bar-item {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .bar-label {
      width: 120px;
      font-size: 0.9em;
      color: #495057;
      text-align: right;
      flex-shrink: 0;
    }
    .bar-container {
      flex: 1;
      height: 24px;
      background: #e9ecef;
      border-radius: 12px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
      border-radius: 12px;
      transition: width 0.5s ease;
      display: flex;
      align-items: center;
      padding-left: 10px;
      color: white;
      font-size: 0.85em;
      font-weight: 600;
    }
    .line-chart {
      height: 200px;
      display: flex;
      align-items: flex-end;
      gap: 8px;
      padding: 20px 0;
    }
    .line-bar {
      flex: 1;
      background: linear-gradient(180deg, #667eea 0%, #764ba2 100%);
      border-radius: 8px 8px 0 0;
      position: relative;
      min-height: 20px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      align-items: center;
    }
    .line-bar-label {
      position: absolute;
      bottom: -25px;
      font-size: 0.75em;
      color: #6c757d;
    }
    .line-bar-value {
      position: absolute;
      top: -20px;
      font-size: 0.75em;
      font-weight: 600;
      color: #1e3c72;
    }
    .recommendation-item {
      background: #f8f9fa;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 15px;
      border-left: 4px solid #667eea;
    }
    .recommendation-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .recommendation-code {
      font-size: 1.2em;
      font-weight: bold;
      color: #1e3c72;
    }
    .recommendation-title {
      color: #495057;
      margin-bottom: 10px;
    }
    .recommendation-reasons {
      margin-top: 10px;
    }
    .reason-tag {
      display: inline-block;
      background: #e9ecef;
      color: #495057;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 0.85em;
      margin-right: 8px;
      margin-bottom: 5px;
    }
    .footer {
      background: #f8f9fa;
      padding: 25px;
      text-align: center;
      color: #6c757d;
      font-size: 0.9em;
    }
    .empty-state {
      text-align: center;
      padding: 40px;
      color: #6c757d;
    }
    .empty-state-icon {
      font-size: 4em;
      margin-bottom: 15px;
    }
    @media (max-width: 768px) {
      .content { padding: 20px; }
      .header { padding: 25px; }
      .header h1 { font-size: 1.8em; }
      .chart-container { grid-template-columns: 1fr; }
      .summary-cards { grid-template-columns: repeat(2, 1fr); }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📚 等级评审「错题本」分析报告</h1>
      <p>记录扣分条款 · 分析薄弱环节 · 助力评审备考</p>
      <div class="date">生成日期：${generatedDate}</div>
    </div>

    <div class="content">
      <!-- 摘要卡片 -->
      <div class="summary-cards">
        <div class="card blue">
          <div class="card-number">${analysis.totalClauses}</div>
          <div class="card-label">涉及条款数</div>
        </div>
        <div class="card">
          <div class="card-number">${analysis.totalRecords}</div>
          <div class="card-label">扣分记录总数</div>
        </div>
        <div class="card green">
          <div class="card-number">${analysis.completionRate}%</div>
          <div class="card-label">整改完成率</div>
        </div>
        <div class="card orange">
          <div class="card-number">${analysis.pendingCount}</div>
          <div class="card-label">待整改</div>
        </div>
        <div class="card red">
          <div class="card-number">${analysis.overdueCount}</div>
          <div class="card-label">已超时</div>
        </div>
      </div>

      <!-- TOP 高频扣分条款 -->
      <div class="section">
        <h2 class="section-title">🔥 TOP 10 高频扣分条款</h2>
        ${
          topClauses.length > 0
            ? `
        <table>
          <thead>
            <tr>
              <th>排名</th>
              <th>条款编号</th>
              <th>条款标题</th>
              <th>扣分次数</th>
            </tr>
          </thead>
          <tbody>
            ${topClauses
              .map(
                (item, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>${item.clauseCode || item.clauseId}</td>
              <td>${item.clauseTitle || '-'}</td>
              <td><strong style="color: #dc3545;">${item.count} 次</strong></td>
            </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
        `
            : `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <p>暂无扣分记录</p>
        </div>
        `
        }
      </div>

      <!-- 章节分布 -->
      <div class="section">
        <h2 class="section-title">📚 章节分布统计</h2>
        ${
          chapterDistribution.length > 0
            ? `
        <div class="chart-box">
          <div class="chart-title">各章节扣分占比</div>
          <div class="bar-chart">
            ${chapterDistribution
              .map(item => {
                const maxCount = Math.max(...chapterDistribution.map(d => d.count));
                const percentage = (item.count / maxCount) * 100;
                return `
              <div class="bar-item">
                <div class="bar-label">${item.chapterName.substring(0, 15)}</div>
                <div class="bar-container">
                  <div class="bar-fill" style="width: ${percentage}%">${item.count}次</div>
                </div>
              </div>
              `;
              })
              .join('')}
          </div>
        </div>
        `
            : `
        <div class="empty-state">
          <div class="empty-state-icon">📊</div>
          <p>暂无章节分布数据</p>
        </div>
        `
        }
      </div>

      <!-- 月度趋势 -->
      <div class="section">
        <h2 class="section-title">📈 月度扣分趋势</h2>
        ${
          monthlyTrend.length > 0
            ? `
        <div class="chart-box">
          <div class="chart-title">近${monthlyTrend.length}个月扣分趋势</div>
          <div class="line-chart">
            ${monthlyTrend
              .map(item => {
                const maxCount = Math.max(...monthlyTrend.map(d => d.count));
                const height = maxCount > 0 ? (item.count / maxCount) * 150 + 20 : 20;
                return `
              <div class="line-bar" style="height: ${height}px;">
                <div class="line-bar-value">${item.count}</div>
                <div class="line-bar-label">${item.month}</div>
              </div>
              `;
              })
              .join('')}
          </div>
        </div>
        `
            : `
        <div class="empty-state">
          <div class="empty-state-icon">📉</div>
          <p>暂无趋势数据</p>
        </div>
        `
        }
      </div>

      <!-- 备考建议 -->
      <div class="section">
        <h2 class="section-title">📝 备考建议清单</h2>
        ${
          recommendations.length > 0
            ? `
        ${recommendations
          .map(rec => {
            const priorityClass =
              rec.priority >= 60
                ? 'priority-high'
                : rec.priority >= 40
                  ? 'priority-medium'
                  : 'priority-low';
            const priorityLabel =
              rec.priority >= 60 ? '高优先级' : rec.priority >= 40 ? '中优先级' : '低优先级';
            return `
          <div class="recommendation-item">
            <div class="recommendation-header">
              <span class="recommendation-code">【${rec.clauseCode}】</span>
              <span class="${priorityClass}">${priorityLabel} (${rec.priority}分)</span>
            </div>
            <div class="recommendation-title">${rec.clauseTitle}</div>
            <div class="recommendation-reasons">
              ${rec.reasons.map(reason => `<span class="reason-tag">${reason}</span>`).join('')}
            </div>
          </div>
          `;
          })
          .join('')}
        `
            : `
        <div class="empty-state">
          <div class="empty-state-icon">💡</div>
          <p>暂无备考建议</p>
        </div>
        `
        }
      </div>

      ${
        recordsWithNotes && recordsWithNotes.length > 0
          ? `
      <!-- 备注记录 -->
      <div class="section">
        <h2 class="section-title">📋 带备注的扣分记录</h2>
        <table>
          <thead>
            <tr>
              <th>条款</th>
              <th>扣分原因</th>
              <th>责任人</th>
              <th>状态</th>
              <th>整改期限</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            ${recordsWithNotes
              .map(
                item => `
            <tr>
              <td><strong>${item.clauseCode}</strong><br><small>${item.clauseTitle}</small></td>
              <td>${truncateText(item.deductReason, 30)}</td>
              <td>${item.responsible}</td>
              <td><span class="status-${item.status}">${getStatusLabel(item.status)}</span></td>
              <td>${item.deadline}</td>
              <td class="notes-cell">${item.notes ? truncateText(item.notes, 40) : '-'}</td>
            </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
      `
          : ''
      }
    </div>

    <div class="footer">
      <p>等级评审「错题本」管理系统 v1.0.0</p>
      <p>本报告由系统自动生成 · 仅供参考</p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * 使用模板生成完整的 HTML 报表
 */
export async function generateHTMLReportFromTemplate(
  analysis: AnalysisSummary,
  recommendations: StudyRecommendation[],
  topClauses: { clauseId: string; count: number; clauseCode?: string; clauseTitle?: string }[],
  chapterDistribution: { chapterId: string; chapterName: string; count: number }[],
  monthlyTrend: { month: string; count: number }[]
): Promise<string> {
  // 加载模板
  const template = await loadReportTemplate();

  // 准备数据
  const generatedDate = formatDate(new Date());
  const maxChapterCount = Math.max(...chapterDistribution.map(d => d.count), 1);
  const maxTrendCount = Math.max(...monthlyTrend.map(d => d.count), 1);

  // 处理章节分布数据
  const processedChapterDistribution = chapterDistribution.map(item => ({
    chapterId: item.chapterId,
    chapterName: item.chapterName,
    count: item.count,
    percentage: Math.round((item.count / maxChapterCount) * 100),
  }));

  // 处理月度趋势数据
  const processedMonthlyTrend = monthlyTrend.map(item => ({
    month: item.month,
    count: item.count,
    height: Math.round((item.count / maxTrendCount) * 150) + 20,
  }));

  // 处理备考建议数据
  const processedRecommendations = recommendations.map(rec => ({
    clauseCode: rec.clauseCode,
    clauseTitle: rec.clauseTitle,
    priority: rec.priority,
    priorityClass:
      rec.priority >= 60
        ? 'priority-high'
        : rec.priority >= 40
          ? 'priority-medium'
          : 'priority-low',
    priorityLabel: rec.priority >= 60 ? '高优先级' : rec.priority >= 40 ? '中优先级' : '低优先级',
    reasons: rec.reasons,
  }));

  // 使用模板渲染数据
  return renderTemplate(template, {
    generatedDate,
    totalClauses: analysis.totalClauses,
    totalRecords: analysis.totalRecords,
    completionRate: analysis.completionRate,
    pendingCount: analysis.pendingCount,
    overdueCount: analysis.overdueCount,
    topClauses: topClauses.map(item => ({
      clauseId: item.clauseId,
      clauseCode: item.clauseCode || item.clauseId,
      clauseTitle: item.clauseTitle || '-',
      count: item.count,
    })),
    chapterDistribution: processedChapterDistribution,
    monthlyTrend: processedMonthlyTrend,
    monthCount: monthlyTrend.length,
    recommendations: processedRecommendations,
  });
}

/**
 * 生成简短的摘要文本报表
 */
export function generateSummaryText(
  analysis: AnalysisSummary,
  recommendations: StudyRecommendation[]
): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('  等级评审「错题本」分析报告摘要');
  lines.push('='.repeat(60));
  lines.push('');

  lines.push('【整体情况】');
  lines.push(`  涉及条款数：${analysis.totalClauses}`);
  lines.push(`  扣分记录总数：${analysis.totalRecords}`);
  lines.push(`  整改完成率：${analysis.completionRate}%`);
  lines.push('');

  lines.push('【整改状态】');
  lines.push(`  已完成：${analysis.completedCount}`);
  lines.push(`  待整改：${analysis.pendingCount}`);
  lines.push(`  已超时：${analysis.overdueCount}`);
  lines.push('');

  if (recommendations.length > 0) {
    lines.push('【TOP 5 备考建议】');
    for (let i = 0; i < Math.min(5, recommendations.length); i++) {
      const rec = recommendations[i];
      const priorityLabel = rec.priority >= 60 ? '[高]' : rec.priority >= 40 ? '[中]' : '[低]';
      lines.push(`  ${i + 1}. ${priorityLabel} ${rec.clauseCode} - ${rec.clauseTitle}`);
      lines.push(`     扣分次数：${rec.deductionCount} | 优先级：${rec.priority}`);
    }
  }

  lines.push('');
  lines.push('='.repeat(60));
  lines.push(`生成时间：${formatDate(new Date())}`);
  lines.push('='.repeat(60));

  return lines.join('\n');
}

/**
 * 生成章节分布柱状图（SVG）
 */
export function generateChapterBarChart(
  data: { chapterId: string; chapterName: string; count: number }[],
  width: number = 500,
  height: number = 300
): string {
  if (data.length === 0) {
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6c757d" font-size="14">暂无数据</text>
    </svg>`;
  }

  const padding = { top: 30, right: 20, bottom: 60, left: 100 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxCount = Math.max(...data.map(d => d.count), 1);
  const barWidth = Math.min(40, chartWidth / data.length - 10);
  const barGap = (chartWidth - barWidth * data.length) / (data.length + 1);

  // 生成柱状条
  const bars = data
    .map((item, index) => {
      const barHeight = (item.count / maxCount) * chartHeight;
      const x = padding.left + barGap + index * (barWidth + barGap);
      const y = padding.top + chartHeight - barHeight;

      // 渐变色ID
      const gradientId = `barGradient${index}`;

      return `
    <defs>
      <linearGradient id="${gradientId}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
      </linearGradient>
    </defs>
    <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="url(#${gradientId})" rx="4" ry="4">
      <animate attributeName="height" from="0" to="${barHeight}" dur="0.5s" fill="freeze" />
      <animate attributeName="y" from="${padding.top + chartHeight}" to="${y}" dur="0.5s" fill="freeze" />
    </rect>
    <text x="${x + barWidth / 2}" y="${y - 8}" text-anchor="middle" fill="#1e3c72" font-size="12" font-weight="bold">${item.count}</text>
    <text x="${x + barWidth / 2}" y="${height - 25}" text-anchor="middle" fill="#495057" font-size="11" transform="rotate(-35, ${x + barWidth / 2}, ${height - 25})">${truncateLabel(item.chapterName, 8)}</text>
  `;
    })
    .join('');

  // Y轴网格线
  const gridLines = [];
  const gridCount = 5;
  for (let i = 0; i <= gridCount; i++) {
    const y = padding.top + (chartHeight / gridCount) * i;
    const value = Math.round(maxCount - (maxCount / gridCount) * i);
    gridLines.push(
      `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="#e9ecef" stroke-width="1" />`
    );
    gridLines.push(
      `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" fill="#6c757d" font-size="10">${value}</text>`
    );
  }

  return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
  ${gridLines.join('')}
  ${bars}
  <text x="${width / 2}" y="20" text-anchor="middle" fill="#1e3c72" font-size="14" font-weight="bold">章节扣分分布</text>
</svg>`;
}

/**
 * 生成月度趋势折线图（SVG）
 */
export function generateTrendLineChart(
  data: { month: string; count: number }[],
  width: number = 500,
  height: number = 280
): string {
  if (data.length === 0) {
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6c757d" font-size="14">暂无数据</text>
    </svg>`;
  }

  const padding = { top: 40, right: 30, bottom: 50, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxCount = Math.max(...data.map(d => d.count), 1);
  const minCount = 0;

  // 计算点位置
  const points = data.map((item, index) => {
    const x = padding.left + (index / Math.max(data.length - 1, 1)) * chartWidth;
    const y =
      padding.top +
      chartHeight -
      ((item.count - minCount) / (maxCount - minCount || 1)) * chartHeight;
    return { x, y, ...item };
  });

  // 生成折线
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  // 生成面积填充
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${padding.left} ${padding.top + chartHeight} Z`;

  // 生成点和标签
  const dots = points
    .map(
      p => `
    <circle cx="${p.x}" cy="${p.y}" r="5" fill="#667eea" stroke="#fff" stroke-width="2">
      <animate attributeName="r" from="0" to="5" dur="0.3s" fill="freeze" />
    </circle>
    <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" fill="#1e3c72" font-size="11" font-weight="bold">${p.count}</text>
    <text x="${p.x}" y="${height - 15}" text-anchor="middle" fill="#495057" font-size="10">${p.month}</text>
  `
    )
    .join('');

  // Y轴网格线
  const gridLines = [];
  const gridCount = 5;
  for (let i = 0; i <= gridCount; i++) {
    const y = padding.top + (chartHeight / gridCount) * i;
    const value = Math.round(maxCount - (maxCount / gridCount) * i);
    gridLines.push(
      `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="#e9ecef" stroke-width="1" stroke-dasharray="4,2" />`
    );
    gridLines.push(
      `<text x="${padding.left - 10}" y="${y + 4}" text-anchor="end" fill="#6c757d" font-size="10">${value}</text>`
    );
  }

  return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:#667eea;stop-opacity:0.4" />
      <stop offset="100%" style="stop-color:#667eea;stop-opacity:0.05" />
    </linearGradient>
  </defs>
  ${gridLines.join('')}
  <path d="${areaPath}" fill="url(#areaGradient)" />
  <path d="${linePath}" fill="none" stroke="#667eea" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <animate attributeName="stroke-dashoffset" from="1000" to="0" dur="1s" fill="freeze" />
  </path>
  ${dots}
  <text x="${width / 2}" y="25" text-anchor="middle" fill="#1e3c72" font-size="14" font-weight="bold">月度扣分趋势</text>
</svg>`;
}

/**
 * 生成状态分布饼图（SVG）
 */
export function generateStatusPieChart(
  data: { status: string; count: number; label: string }[],
  width: number = 300,
  height: number = 280
): string {
  if (data.length === 0 || data.every(d => d.count === 0)) {
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#6c757d" font-size="14">暂无数据</text>
    </svg>`;
  }

  const total = data.reduce((sum, d) => sum + d.count, 0);
  const centerX = width / 2;
  const centerY = height / 2 - 10;
  const radius = Math.min(centerX, centerY) - 10;

  // 颜色映射
  const colors: Record<string, string> = {
    completed: '#28a745',
    in_progress: '#fd7e14',
    pending: '#667eea',
    overdue: '#dc3545',
  };
  const defaultColors = ['#667eea', '#764ba2', '#11998e', '#38ef7d', '#f093fb', '#f5576c'];

  // 生成饼图扇区
  let currentAngle = -90; // 从顶部开始
  const slices = data
    .filter(d => d.count > 0)
    .map((item, index) => {
      const percentage = item.count / total;
      const angle = percentage * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;

      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;

      const x1 = centerX + radius * Math.cos(startRad);
      const y1 = centerY + radius * Math.sin(startRad);
      const x2 = centerX + radius * Math.cos(endRad);
      const y2 = centerY + radius * Math.sin(endRad);

      const largeArcFlag = angle > 180 ? 1 : 0;

      const color = colors[item.status] || defaultColors[index % defaultColors.length];

      currentAngle = endAngle;

      const path = `
    <path d="M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z"
          fill="${color}" stroke="#fff" stroke-width="2">
      <animate attributeName="opacity" from="0" to="1" dur="0.5s" fill="freeze" />
    </path>
  `;

      // 标签
      const midAngle = (startAngle + endAngle) / 2;
      const midRad = (midAngle * Math.PI) / 180;
      const labelRadius = radius * 0.65;
      const labelX = centerX + labelRadius * Math.cos(midRad);
      const labelY = centerY + labelRadius * Math.sin(midRad);
      const percentText = `${Math.round(percentage * 100)}%`;

      return `
    ${path}
    <text x="${labelX}" y="${labelY}" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="11" font-weight="bold">${percentText}</text>
  `;
    })
    .join('');

  // 图例
  const legendY = height - 30;
  const legendItems = data
    .filter(d => d.count > 0)
    .map((item, index) => {
      const color = colors[item.status] || defaultColors[index % defaultColors.length];
      const legendX = 20 + index * 80;
      return `
    <rect x="${legendX}" y="${legendY}" width="12" height="12" fill="${color}" rx="2" />
    <text x="${legendX + 16}" y="${legendY + 10}" fill="#495057" font-size="10">${item.label}</text>
  `;
    })
    .join('');

  return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
  ${slices}
  ${legendItems}
  <text x="${centerX}" y="${height - 45}" text-anchor="middle" fill="#6c757d" font-size="11">总计: ${total} 条记录</text>
</svg>`;
}

/**
 * 辅助函数：截断标签文本
 */
function truncateLabel(label: string, maxLength: number): string {
  return label.length > maxLength ? label.substring(0, maxLength) + '...' : label;
}

/**
 * 辅助函数：截断文本
 */
function truncateText(text: string, maxLength: number): string {
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

/**
 * 辅助函数：获取状态中文标签
 */
function getStatusLabel(status: string): string {
  const statusMap: Record<string, string> = {
    pending: '待整改',
    in_progress: '整改中',
    completed: '已完成',
    overdue: '已超时',
  };
  return statusMap[status] || status;
}

// 导出所有函数
export default {
  generateHTMLReport,
  generateHTMLReportFromTemplate,
  generateSummaryText,
  loadReportTemplate,
  renderTemplate,
  generateChapterBarChart,
  generateTrendLineChart,
  generateStatusPieChart,
};
