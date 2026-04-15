/**
 * 条款库数据服务
 * 提供条款库的 CRUD 操作、查询、统计等功能
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { Clause, ClauseChapter, SearchResultItem } from '../models/types';
import { validateClause, isClauseCodeUnique, handleFileError } from './ValidationService';

// 数据文件路径
const DATA_DIR = path.join(__dirname, '../../data');
const CLAUSES_FILE = path.join(DATA_DIR, 'clauses.json');

/**
 * 加载所有条款
 */
export async function loadClauses(): Promise<Clause[]> {
  try {
    const data = await fs.readJson(CLAUSES_FILE);
    return data as Clause[];
  } catch (error) {
    // 如果文件不存在，返回空数组
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    // JSON 解析错误或其他错误
    const err = error as Error;
    if (err.name === 'SyntaxError' || err.message.includes('JSON')) {
      throw new Error(
        `条款库文件格式错误：${err.message}。请检查 data/clauses.json 文件是否为有效的 JSON 格式。`
      );
    }
    throw error;
  }
}

/**
 * 保存条款到文件
 */
export async function saveClauses(clauses: Clause[]): Promise<void> {
  // 自动备份当前数据
  try {
    const { backup } = await import('./BackupService');
    await backup();
  } catch {
    // 备份失败不影响保存操作
  }
  await fs.ensureDir(DATA_DIR);
  await fs.writeJson(CLAUSES_FILE, clauses, { spaces: 2 });
}

/**
 * 根据ID获取条款
 */
export async function getClauseById(id: string): Promise<Clause | null> {
  const clauses = await loadClauses();
  return clauses.find(c => c.id === id) || null;
}

/**
 * 根据章节获取条款
 */
export async function getClausesByChapter(chapter: string): Promise<Clause[]> {
  const clauses = await loadClauses();
  return clauses.filter(c => c.chapter === chapter);
}

/**
 * 搜索条款
 */
export async function searchClauses(keyword: string): Promise<Clause[]> {
  const clauses = await loadClauses();
  const lowerKeyword = keyword.toLowerCase();
  return clauses.filter(
    c =>
      c.code.toLowerCase().includes(lowerKeyword) ||
      c.title.toLowerCase().includes(lowerKeyword) ||
      c.content.toLowerCase().includes(lowerKeyword) ||
      c.category.toLowerCase().includes(lowerKeyword)
  );
}

/**
 * 计算两个字符串的编辑距离（Levenshtein距离）
 */
function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]) + 1;
      }
    }
  }
  return dp[m][n];
}

/**
 * 计算字符串相似度分数（0-1之间，1表示完全匹配）
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = str1.toLowerCase();
  const s2 = str2.toLowerCase();

  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) return 0.8;

  const distance = levenshteinDistance(s1, s2);
  const maxLen = Math.max(s1.length, s2.length);
  return 1 - distance / maxLen;
}

/**
 * 检查关键词是否模糊匹配文本
 * @param keyword 搜索关键词
 * @param text 要搜索的文本
 * @param threshold 相似度阈值（默认0.4）
 */
function fuzzyMatch(keyword: string, text: string, threshold: number = 0.4): boolean {
  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();

  // 精确包含检查
  if (lowerText.includes(lowerKeyword)) return true;

  // 分词后模糊匹配
  const textWords = lowerText.split(/[\s\-\_\.\/\(\)\[\]]+/).filter(w => w.length >= 2);
  const keywordWords = lowerKeyword.split(/[\s\-\_\.\/\(\)\[\]]+/).filter(w => w.length >= 2);

  for (const kw of keywordWords) {
    let matched = false;
    for (const tw of textWords) {
      // 首字母匹配（适合中文首字母）
      if (tw.startsWith(kw.substring(0, Math.min(2, kw.length)))) {
        matched = true;
        break;
      }
      // 相似度匹配
      if (calculateSimilarity(tw, kw) >= threshold) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

/**
 * 提取匹配内容的片段（用于高亮显示）
 */
function extractMatchContext(text: string, keyword: string, contextLength: number = 30): string {
  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();
  const index = lowerText.indexOf(lowerKeyword);

  if (index === -1) {
    // 模糊匹配时，找到最相似的部分
    const words = text.split(/[\s\-\_\.\/\(\)\[\]]+/);
    for (const word of words) {
      if (calculateSimilarity(word, keyword) >= 0.5) {
        const wordIndex = text.indexOf(word);
        const start = Math.max(0, wordIndex - contextLength);
        const end = Math.min(text.length, wordIndex + word.length + contextLength);
        return (start > 0 ? '...' : '') + text.substring(start, end) + (end < text.length ? '...' : '');
      }
    }
    return text.substring(0, contextLength * 2) + (text.length > contextLength * 2 ? '...' : '');
  }

  // 精确匹配时，提取包含关键词的片段
  const start = Math.max(0, index - contextLength);
  const end = Math.min(text.length, index + keyword.length + contextLength);
  return (start > 0 ? '...' : '') + text.substring(start, end) + (end < text.length ? '...' : '');
}

/**
 * 模糊搜索条款
 * @param keyword 搜索关键词
 * @param threshold 相似度阈值（默认0.4）
 */
export async function fuzzySearch(keyword: string, threshold: number = 0.4): Promise<SearchResultItem[]> {
  const clauses = await loadClauses();
  const results: SearchResultItem[] = [];

  for (const clause of clauses) {
    let bestScore = 0;
    let matchField = '';
    let highlightContent = '';

    // 检查各字段的匹配度
    const fields: Array<{ name: string; value: string }> = [
      { name: 'code', value: clause.code },
      { name: 'title', value: clause.title },
      { name: 'content', value: clause.content },
      { name: 'category', value: clause.category },
    ];

    for (const field of fields) {
      if (fuzzyMatch(keyword, field.value, threshold)) {
        // 根据匹配类型计算分数
        let score = 0;
        const lowerValue = field.value.toLowerCase();
        const lowerKeyword = keyword.toLowerCase();

        if (lowerValue.includes(lowerKeyword)) {
          // 包含匹配
          score = 0.8 + (lowerKeyword.length / lowerValue.length) * 0.2;
        } else {
          // 模糊匹配
          score = calculateSimilarity(field.value, keyword);
        }

        if (score > bestScore) {
          bestScore = score;
          matchField = field.name;
          highlightContent = extractMatchContext(field.value, keyword);
        }
      }
    }

    if (bestScore > 0) {
      results.push({
        clause,
        matchField,
        highlightContent,
        score: bestScore,
      });
    }
  }

  // 按匹配分数降序排序
  results.sort((a, b) => b.score - a.score);
  return results;
}

/**
 * 添加搜索历史记录
 */
export async function addSearchHistory(keyword: string): Promise<void> {
  const { loadConfig, saveConfig } = await import('./ConfigService');
  const config = await loadConfig();

  const history = config.searchHistory || [];
  // 移除相同的旧记录
  const filtered = history.filter(h => h !== keyword);
  // 添加到开头
  filtered.unshift(keyword);
  // 保留最近20条
  config.searchHistory = filtered.slice(0, 20);

  await saveConfig(config);
}

/**
 * 获取搜索历史记录
 */
export async function getSearchHistory(): Promise<string[]> {
  const { loadConfig } = await import('./ConfigService');
  const config = await loadConfig();
  return config.searchHistory || [];
}

/**
 * 清除搜索历史记录
 */
export async function clearSearchHistory(): Promise<void> {
  const { loadConfig, saveConfig } = await import('./ConfigService');
  const config = await loadConfig();
  config.searchHistory = [];
  await saveConfig(config);
}

/**
 * 获取所有章节列表
 */
export async function getChapters(): Promise<ClauseChapter[]> {
  const clauses = await loadClauses();
  const chapterMap = new Map<string, { name: string; count: number }>();

  for (const clause of clauses) {
    const existing = chapterMap.get(clause.chapter);
    if (existing) {
      existing.count++;
    } else {
      chapterMap.set(clause.chapter, { name: clause.chapter, count: 1 });
    }
  }

  const chapters: ClauseChapter[] = [];
  let order = 1;
  for (const [name, data] of chapterMap) {
    chapters.push({
      id: `chapter-${order}`,
      name: data.name,
      order: order++,
      sectionCount: data.count,
    });
  }

  return chapters;
}

/**
 * 添加条款
 */
export async function addClause(clause: Clause): Promise<void> {
  const clauses = await loadClauses();

  // 使用验证服务验证条款数据
  const validation = validateClause(clause);
  if (!validation.valid) {
    throw new Error(`条款数据验证失败：${validation.errors.join('; ')}`);
  }

  // 检查ID是否已存在
  const existing = clauses.find(c => c.id === clause.id);
  if (existing) {
    throw new Error(`条款 ID "${clause.id}" 已存在`);
  }

  // 检查条款编号是否重复（全局唯一性）
  const existingCode = await isClauseCodeUnique(clause.code);
  if (!existingCode) {
    throw new Error(`条款编号 "${clause.code}" 已存在`);
  }

  clauses.push(clause);
  await saveClauses(clauses);
}

/**
 * 更新条款
 */
export async function updateClause(id: string, updates: Partial<Clause>): Promise<void> {
  const clauses = await loadClauses();
  const index = clauses.findIndex(c => c.id === id);

  if (index === -1) {
    throw new Error(`条款 ID "${id}" 不存在`);
  }

  // 如果更新条款编号，检查是否与其他条款冲突
  if (updates.code && updates.code !== clauses[index].code) {
    const existingCode = await isClauseCodeUnique(updates.code, id);
    if (!existingCode) {
      throw new Error(`条款编号 "${updates.code}" 已被其他条款使用`);
    }
  }

  // 验证更新后的完整数据
  const updatedClause = { ...clauses[index], ...updates };
  const validation = validateClause(updatedClause);
  if (!validation.valid) {
    throw new Error(`条款数据验证失败：${validation.errors.join('; ')}`);
  }

  clauses[index] = updatedClause;
  await saveClauses(clauses);
}

/**
 * 删除条款
 */
export async function deleteClause(id: string): Promise<void> {
  const clauses = await loadClauses();
  const index = clauses.findIndex(c => c.id === id);

  if (index === -1) {
    throw new Error(`条款 ID "${id}" 不存在，无法删除`);
  }

  clauses.splice(index, 1);
  await saveClauses(clauses);
}

/**
 * 获取条款总数
 */
export async function getClauseCount(): Promise<number> {
  const clauses = await loadClauses();
  return clauses.length;
}

/**
 * 获取所有分类
 */
export async function getCategories(): Promise<string[]> {
  const clauses = await loadClauses();
  const categories = new Set<string>();
  for (const clause of clauses) {
    categories.add(clause.category);
  }
  return Array.from(categories).sort();
}

/**
 * 按分类获取条款
 */
export async function getClausesByCategory(category: string): Promise<Clause[]> {
  const clauses = await loadClauses();
  return clauses.filter(c => c.category === category);
}

// 导出所有函数
export default {
  loadClauses,
  saveClauses,
  getClauseById,
  getClausesByChapter,
  searchClauses,
  fuzzySearch,
  getChapters,
  addClause,
  updateClause,
  deleteClause,
  getClauseCount,
  getCategories,
  getClausesByCategory,
  addSearchHistory,
  getSearchHistory,
  clearSearchHistory,
};
