/**
 * 等级评审「错题本」数据模型
 * 定义评审条款、扣分记录、整改措施等核心类型
 */

// 条款章节
export interface ClauseChapter {
  id: string;
  name: string;
  order: number;
  sectionCount: number;
}

// 评审条款
export interface Clause {
  id: string;
  chapter: string; // 章节ID
  section: string; // 小节编号
  code: string; // 条款编号，如 "4.5.1"
  title: string; // 条款标题
  content: string; // 条款内容
  category: string; // 分类：医疗质量/护理管理/药事管理等
}

// 整改措施
export interface CorrectiveAction {
  id: string;
  recordId: string; // 关联的扣分记录ID
  action: string; // 整改措施描述
  deadline: Date; // 整改期限
  status: 'pending' | 'in_progress' | 'completed'; // 状态
  completedDate?: Date; // 完成日期
}

// 备注历史条目
export interface NoteHistoryEntry {
  content: string; // 备注内容
  timestamp: Date; // 添加/修改时间
  author?: string; // 备注作者（可选）
}

// 扣分记录
export interface DeductionRecord {
  id: string;
  clauseId: string; // 关联的条款ID
  deductionDate: Date; // 扣分日期
  deductReason: string; // 扣分原因
  correctiveAction: string; // 已采取的整改措施
  responsible: string; // 责任人
  deadline: Date; // 整改期限
  status: 'pending' | 'in_progress' | 'completed' | 'overdue'; // 状态
  notes?: string; // 当前备注
  notesHistory?: NoteHistoryEntry[]; // 备注历史
  tags?: string[]; // 标签
}

// 分析汇总
export interface AnalysisSummary {
  totalClauses: number;
  totalRecords: number;
  completedCount: number;
  pendingCount: number;
  overdueCount: number;
  completionRate: number;
}

// 备考建议
export interface StudyRecommendation {
  clauseId: string;
  clauseCode: string;
  clauseTitle: string;
  deductionCount: number;
  lastDeductionDate: Date;
  priority: number; // 优先级分数
  reasons: string[]; // 推荐原因
}

// 审计日志条目
export interface AuditEntry {
  id: string;
  timestamp: Date;
  action: string; // 操作类型：create/update/delete
  entityType: string; // 实体类型：clause/record
  entityId: string; // 实体ID
  details: string; // 操作详情
  user?: string; // 操作人
}

// 配置文件
export interface Config {
  dataDir: string; // 数据目录
  dateFormat: string; // 日期格式
  defaultPageSize: number; // 默认分页大小
  autoBackup: boolean; // 是否自动备份
  maxBackups: number; // 最大备份数量
  searchHistory?: string[]; // 搜索历史记录
  fuzzySearchEnabled?: boolean; // 是否默认启用模糊搜索
}

// 搜索结果条目（带高亮信息）
export interface SearchResultItem {
  clause: Clause;
  matchField: string; // 匹配字段：code/title/content/category
  highlightContent: string; // 高亮后的内容片段
  score: number; // 匹配分数
}

// 导出所有类型（已在接口定义处直接导出）
