/**
 * 工具函数库 - 格式化与通用工具
 */

/**
 * 格式化日期为 YYYY-MM-DD 格式
 */
export function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 格式化日期时间为 YYYY-MM-DD HH:mm:ss 格式
 */
export function formatDateTime(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 解析日期字符串，支持多种格式
 */
export function parseDate(dateStr: string): Date {
  // 尝试 ISO 格式
  const isoDate = new Date(dateStr);
  if (!isNaN(isoDate.getTime())) {
    return isoDate;
  }

  // 尝试 YYYY-MM-DD 格式
  const ymdMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ymdMatch) {
    return new Date(parseInt(ymdMatch[1]), parseInt(ymdMatch[2]) - 1, parseInt(ymdMatch[3]));
  }

  // 尝试 YYYY/MM/DD 格式
  const ymdSlashMatch = dateStr.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (ymdSlashMatch) {
    return new Date(
      parseInt(ymdSlashMatch[1]),
      parseInt(ymdSlashMatch[2]) - 1,
      parseInt(ymdSlashMatch[3])
    );
  }

  // 默认返回当前日期
  return new Date();
}

/**
 * 生成唯一ID
 */
export function generateId(): string {
  const timestamp = Date.now().toString(36);
  const randomPart = Math.random().toString(36).substring(2, 8);
  return `${timestamp}-${randomPart}`;
}

/**
 * 截断字符串并在末尾添加省略号
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) {
    return str;
  }
  return str.substring(0, length - 3) + '...';
}

/**
 * 格式化日期为相对时间描述
 */
export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}天前`;
  }
  if (hours > 0) {
    return `${hours}小时前`;
  }
  if (minutes > 0) {
    return `${minutes}分钟前`;
  }
  return '刚刚';
}

/**
 * 格式化数字为带千位分隔符的字符串
 */
export function formatNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 将字符串首字母大写
 */
export function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * 将字符串转换为驼峰命名
 */
export function toCamelCase(str: string): string {
  return str.replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
}

/**
 * 将字符串转换为短横线命名
 */
export function toKebabCase(str: string): string {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

/**
 * 计算两个日期之间的天数差
 */
export function daysBetween(start: Date, end: Date): number {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 检查日期是否已过期
 */
export function isOverdue(deadline: Date): boolean {
  const now = new Date();
  const deadlineDate = new Date(deadline);
  return deadlineDate < now;
}

/**
 * 检查日期是否即将到期（指定天数内）
 */
export function isUpcoming(deadline: Date, days: number = 7): boolean {
  const now = new Date();
  const deadlineDate = new Date(deadline);
  const diffTime = deadlineDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= days;
}

/**
 * 验证日期字符串格式
 */
export function isValidDateString(dateStr: string): boolean {
  const date = parseDate(dateStr);
  return !isNaN(date.getTime());
}

/**
 * 高亮文本中的关键词（返回带有标记的文本片段）
 * @param text 原始文本
 * @param keyword 关键词
 * @param prefix 高亮前缀标记
 * @param suffix 高亮后缀标记
 * @returns 高亮后的文本片段（不包含前缀后缀的部分用于显示）
 */
export function highlightText(
  text: string,
  keyword: string,
  prefix: string = '**',
  suffix: string = '**'
): { highlighted: string; cleanText: string } {
  if (!keyword) {
    return { highlighted: text, cleanText: text };
  }

  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();
  const index = lowerText.indexOf(lowerKeyword);

  if (index === -1) {
    return { highlighted: text, cleanText: text };
  }

  const before = text.substring(0, index);
  const match = text.substring(index, index + keyword.length);
  const after = text.substring(index + keyword.length);

  return {
    highlighted: `${before}${prefix}${match}${suffix}${after}`,
    cleanText: text,
  };
}

/**
 * 计算文本匹配度分数
 */
export function calculateMatchScore(text: string, keyword: string): number {
  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();

  if (lowerText === lowerKeyword) return 1.0;
  if (lowerText.includes(lowerKeyword)) return 0.8;
  if (lowerText.startsWith(lowerKeyword)) return 0.9;

  // Levenshtein-based similarity
  const levenshtein = (s1: string, s2: string): number => {
    const m = s1.length;
    const n = s2.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (s1[i - 1] === s2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]) + 1;
        }
      }
    }
    return dp[m][n];
  };

  const distance = levenshtein(lowerText, lowerKeyword);
  const maxLen = Math.max(lowerText.length, lowerKeyword.length);
  return 1 - distance / maxLen;
}
