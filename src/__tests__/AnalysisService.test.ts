/**
 * AnalysisService 单元测试
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { DeductionRecord } from '../models/types';

// Mock fs-extra
jest.mock('fs-extra', () => ({
  readJson: jest.fn(),
  writeJson: jest.fn(),
  ensureDir: jest.fn(),
  path: {
    join: (...args: string[]) => path.join(...args),
  },
}));

import {
  getTopDeductedClauses,
  getChapterDistribution,
  getCorrectiveActionStats,
  getDeductionTrendByMonth,
  getOverdueRecords,
  getCompletionRate,
  generateAnalysisSummary,
} from '../services/AnalysisService';
import { loadRecords } from '../services/RecordService';
import { loadClauses } from '../services/ClauseService';

describe('AnalysisService', () => {
  const mockRecords: DeductionRecord[] = [
    {
      id: 'record-001',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-01-15'),
      deductReason: '病历书写不规范',
      correctiveAction: '加强培训',
      responsible: '张三',
      deadline: new Date('2024-02-15'),
      status: 'completed',
    },
    {
      id: 'record-002',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-02-20'),
      deductReason: '病历缺失',
      correctiveAction: '补充病历',
      responsible: '张三',
      deadline: new Date('2024-03-20'),
      status: 'completed',
    },
    {
      id: 'record-003',
      clauseId: 'clause-002',
      deductionDate: new Date('2024-03-10'),
      deductReason: '设备故障',
      correctiveAction: '维修设备',
      responsible: '李四',
      deadline: new Date('2023-03-10'), // overdue
      status: 'overdue',
    },
    {
      id: 'record-004',
      clauseId: 'clause-003',
      deductionDate: new Date('2026-03-05'),
      deductReason: '药品管理不当',
      correctiveAction: '整改药品管理',
      responsible: '王五',
      deadline: new Date('2027-05-05'), // future deadline - not overdue
      status: 'pending',
    },
  ];

  const mockClauses = [
    {
      id: 'clause-001',
      chapter: '医疗质量管理',
      code: '5.1.1',
      title: '病历管理',
    },
    {
      id: 'clause-002',
      chapter: '设备管理',
      code: '6.1.1',
      title: '设备维护',
    },
    {
      id: 'clause-003',
      chapter: '药事管理',
      code: '7.1.1',
      title: '药品管理',
    },
  ];

  let loadRecordsSpy: jest.SpyInstance;
  let loadClausesSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    loadRecordsSpy = jest
      .spyOn(require('../services/RecordService'), 'loadRecords')
      .mockResolvedValue(mockRecords);
    loadClausesSpy = jest
      .spyOn(require('../services/ClauseService'), 'loadClauses')
      .mockResolvedValue(mockClauses);
  });

  afterEach(() => {
    loadRecordsSpy.mockRestore();
    loadClausesSpy.mockRestore();
  });

  describe('getTopDeductedClauses', () => {
    it('should return clauses sorted by deduction count', async () => {
      const topClauses = await getTopDeductedClauses(10);
      expect(topClauses[0].clauseId).toBe('clause-001');
      expect(topClauses[0].count).toBe(2);
    });

    it('should respect limit parameter', async () => {
      const topClauses = await getTopDeductedClauses(2);
      expect(topClauses).toHaveLength(2);
    });

    it('should return empty array when no records', async () => {
      loadRecordsSpy.mockResolvedValueOnce([]);
      const topClauses = await getTopDeductedClauses(10);
      expect(topClauses).toHaveLength(0);
    });
  });

  describe('getChapterDistribution', () => {
    it('should return chapter distribution with counts', async () => {
      const distribution = await getChapterDistribution();
      expect(distribution).toHaveLength(3);
      expect(distribution.find(d => d.chapterName === '医疗质量管理')?.count).toBe(2);
      expect(distribution.find(d => d.chapterName === '设备管理')?.count).toBe(1);
      expect(distribution.find(d => d.chapterName === '药事管理')?.count).toBe(1);
    });

    it('should return empty array when no records', async () => {
      loadRecordsSpy.mockResolvedValueOnce([]);
      const distribution = await getChapterDistribution();
      expect(distribution).toHaveLength(0);
    });
  });

  describe('getCorrectiveActionStats', () => {
    it('should return correct statistics', async () => {
      const stats = await getCorrectiveActionStats();
      expect(stats.total).toBe(4);
      expect(stats.completed).toBe(2);
      expect(stats.pending).toBe(1);
      expect(stats.overdue).toBe(1);
    });

    it('should count overdue records correctly', async () => {
      const stats = await getCorrectiveActionStats();
      // record-003 has deadline in 2023 and status overdue
      // record-004 has future deadline
      expect(stats.overdue).toBe(1);
    });
  });

  describe('getDeductionTrendByMonth', () => {
    it('should return monthly trend data', async () => {
      const trend = await getDeductionTrendByMonth();
      expect(trend).toHaveLength(4);
      expect(trend.find(t => t.month === '2024-01')?.count).toBe(1);
      expect(trend.find(t => t.month === '2024-02')?.count).toBe(1);
      expect(trend.find(t => t.month === '2024-03')?.count).toBe(1);
      expect(trend.find(t => t.month === '2026-03')?.count).toBe(1);
    });

    it('should return empty array when no records', async () => {
      loadRecordsSpy.mockResolvedValueOnce([]);
      const trend = await getDeductionTrendByMonth();
      expect(trend).toHaveLength(0);
    });
  });

  describe('getOverdueRecords', () => {
    it('should return only overdue records', async () => {
      const overdueRecords = await getOverdueRecords();
      expect(overdueRecords).toHaveLength(1);
      expect(overdueRecords[0].id).toBe('record-003');
    });

    it('should exclude completed records even if deadline passed', async () => {
      const overdueRecords = await getOverdueRecords();
      expect(overdueRecords.some(r => r.status === 'completed')).toBe(false);
    });
  });

  describe('getCompletionRate', () => {
    it('should calculate correct completion rate', async () => {
      const rate = await getCompletionRate();
      // 2 completed out of 4 total = 50%
      expect(rate).toBe(50);
    });

    it('should return 0 when no records', async () => {
      loadRecordsSpy.mockResolvedValueOnce([]);
      const rate = await getCompletionRate();
      expect(rate).toBe(0);
    });
  });

  describe('generateAnalysisSummary', () => {
    it('should return complete analysis summary', async () => {
      const summary = await generateAnalysisSummary();
      expect(summary.totalClauses).toBe(3);
      expect(summary.totalRecords).toBe(4);
      expect(summary.completedCount).toBe(2);
      expect(summary.pendingCount).toBe(1);
      expect(summary.overdueCount).toBe(1);
      expect(summary.completionRate).toBe(50);
    });
  });
});
