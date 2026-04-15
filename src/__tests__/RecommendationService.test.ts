/**
 * RecommendationService 单元测试
 */

import {
  generateStudyRecommendations,
  prioritizeByFrequency,
  prioritizeByRecency,
  prioritizeByOverdue,
  generatePriorityScore,
  formatRecommendation,
  formatRecommendationSummary,
} from '../services/RecommendationService';
import { DeductionRecord, StudyRecommendation } from '../models/types';

// Mock dependencies
jest.mock('../services/RecordService', () => ({
  loadRecords: jest.fn(),
}));

jest.mock('../services/ClauseService', () => ({
  loadClauses: jest.fn(),
  getClauseById: jest.fn(),
}));

jest.mock('../services/AnalysisService', () => ({
  getOverdueRecords: jest.fn(),
}));

import { loadRecords } from '../services/RecordService';
import { loadClauses, getClauseById } from '../services/ClauseService';
import { getOverdueRecords } from '../services/AnalysisService';

describe('RecommendationService', () => {
  const mockRecords: DeductionRecord[] = [
    {
      id: 'record-001',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-01-15'),
      deductReason: '病历不规范',
      correctiveAction: '培训',
      responsible: '张三',
      deadline: new Date('2024-02-15'),
      status: 'completed',
    },
    {
      id: 'record-002',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-02-20'),
      deductReason: '病历缺失',
      correctiveAction: '补充',
      responsible: '张三',
      deadline: new Date('2024-03-20'),
      status: 'completed',
    },
    {
      id: 'record-003',
      clauseId: 'clause-002',
      deductionDate: new Date('2024-03-10'),
      deductReason: '设备故障',
      correctiveAction: '维修',
      responsible: '李四',
      deadline: new Date('2023-03-10'),
      status: 'overdue',
    },
  ];

  const mockClauses = [
    {
      id: 'clause-001',
      chapter: '医疗质量管理',
      section: '5.1',
      code: '5.1.1',
      title: '病历管理规范',
      content: '病历书写应当规范',
      category: '病历管理',
    },
    {
      id: 'clause-002',
      chapter: '设备管理',
      section: '6.1',
      code: '6.1.1',
      title: '设备维护制度',
      content: '设备应定期维护',
      category: '设备管理',
    },
  ];

  const mockOverdueRecords: DeductionRecord[] = [
    {
      id: 'record-003',
      clauseId: 'clause-002',
      deductionDate: new Date('2024-03-10'),
      deductReason: '设备故障',
      correctiveAction: '维修',
      responsible: '李四',
      deadline: new Date('2023-03-10'),
      status: 'overdue',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    (loadRecords as jest.Mock).mockResolvedValue(mockRecords);
    (loadClauses as jest.Mock).mockResolvedValue(mockClauses);
    (getClauseById as jest.Mock).mockImplementation((id: string) => {
      const clause = mockClauses.find(c => c.id === id);
      return Promise.resolve(clause || null);
    });
    (getOverdueRecords as jest.Mock).mockResolvedValue(mockOverdueRecords);
  });

  describe('generatePriorityScore', () => {
    it('should calculate priority score correctly', () => {
      const record = mockRecords[0];
      const score = generatePriorityScore(record, 3, false);
      expect(typeof score).toBe('number');
      expect(score).toBeGreaterThan(0);
    });

    it('should add overdue bonus', () => {
      const record = mockRecords[2]; // overdue record
      const scoreWithoutOverdue = generatePriorityScore(record, 1, false);
      const scoreWithOverdue = generatePriorityScore(record, 1, true);
      expect(scoreWithOverdue).toBeGreaterThan(scoreWithoutOverdue);
    });

    it('should weight deduction count', () => {
      const record = mockRecords[0];
      const score2 = generatePriorityScore(record, 2, false);
      const score5 = generatePriorityScore(record, 5, false);
      expect(score5).toBeGreaterThan(score2);
    });
  });

  describe('prioritizeByFrequency', () => {
    it('should sort by deduction count descending', () => {
      const recommendations: StudyRecommendation[] = [
        {
          clauseId: 'clause-001',
          clauseCode: '5.1.1',
          clauseTitle: '病历管理',
          deductionCount: 2,
          lastDeductionDate: new Date('2024-01-15'),
          priority: 50,
          reasons: [],
        },
        {
          clauseId: 'clause-002',
          clauseCode: '6.1.1',
          clauseTitle: '设备管理',
          deductionCount: 5,
          lastDeductionDate: new Date('2024-02-20'),
          priority: 70,
          reasons: [],
        },
      ];

      const sorted = prioritizeByFrequency(recommendations);
      expect(sorted[0].clauseId).toBe('clause-002');
      expect(sorted[1].clauseId).toBe('clause-001');
    });
  });

  describe('prioritizeByRecency', () => {
    it('should sort by last deduction date descending', () => {
      const recommendations: StudyRecommendation[] = [
        {
          clauseId: 'clause-001',
          clauseCode: '5.1.1',
          clauseTitle: '病历管理',
          deductionCount: 2,
          lastDeductionDate: new Date('2024-01-15'),
          priority: 50,
          reasons: [],
        },
        {
          clauseId: 'clause-002',
          clauseCode: '6.1.1',
          clauseTitle: '设备管理',
          deductionCount: 5,
          lastDeductionDate: new Date('2024-02-20'),
          priority: 70,
          reasons: [],
        },
      ];

      const sorted = prioritizeByRecency(recommendations);
      expect(sorted[0].clauseId).toBe('clause-002'); // More recent
    });
  });

  describe('prioritizeByOverdue', () => {
    it('should sort by priority score descending', () => {
      const recommendations: StudyRecommendation[] = [
        {
          clauseId: 'clause-001',
          clauseCode: '5.1.1',
          clauseTitle: '病历管理',
          deductionCount: 2,
          lastDeductionDate: new Date('2024-01-15'),
          priority: 30,
          reasons: [],
        },
        {
          clauseId: 'clause-002',
          clauseCode: '6.1.1',
          clauseTitle: '设备管理',
          deductionCount: 5,
          lastDeductionDate: new Date('2024-02-20'),
          priority: 70,
          reasons: [],
        },
      ];

      const sorted = prioritizeByOverdue(recommendations);
      expect(sorted[0].clauseId).toBe('clause-002'); // Higher priority
    });
  });

  describe('formatRecommendation', () => {
    it('should format recommendation correctly', () => {
      const recommendation: StudyRecommendation = {
        clauseId: 'clause-001',
        clauseCode: '5.1.1',
        clauseTitle: '病历管理规范',
        deductionCount: 3,
        lastDeductionDate: new Date('2024-01-15'),
        priority: 50,
        reasons: ['高频失分点', '近期扣分'],
      };

      const formatted = formatRecommendation(recommendation);
      expect(formatted).toContain('5.1.1');
      expect(formatted).toContain('病历管理规范');
      expect(formatted).toContain('3');
      expect(formatted).toContain('高频失分点');
    });
  });

  describe('formatRecommendationSummary', () => {
    it('should format summary list correctly', () => {
      const recommendations: StudyRecommendation[] = [
        {
          clauseId: 'clause-001',
          clauseCode: '5.1.1',
          clauseTitle: '病历管理',
          deductionCount: 3,
          lastDeductionDate: new Date('2024-01-15'),
          priority: 50,
          reasons: [],
        },
        {
          clauseId: 'clause-002',
          clauseCode: '6.1.1',
          clauseTitle: '设备管理',
          deductionCount: 1,
          lastDeductionDate: new Date('2024-02-20'),
          priority: 80,
          reasons: [],
        },
      ];

      const summaries = formatRecommendationSummary(recommendations);
      expect(summaries).toHaveLength(2);
      expect(summaries[0]).toContain('【中】'); // priority 50 is medium
      expect(summaries[1]).toContain('【高】'); // priority 80 is high
    });

    it('should label low priority correctly', () => {
      const recommendations: StudyRecommendation[] = [
        {
          clauseId: 'clause-001',
          clauseCode: '5.1.1',
          clauseTitle: '病历管理',
          deductionCount: 1,
          lastDeductionDate: new Date('2023-01-15'),
          priority: 30,
          reasons: [],
        },
      ];

      const summaries = formatRecommendationSummary(recommendations);
      expect(summaries[0]).toContain('【低】');
    });
  });

  describe('generateStudyRecommendations', () => {
    it('should return empty array when no records', async () => {
      (loadRecords as jest.Mock).mockResolvedValue([]);
      const recommendations = await generateStudyRecommendations();
      expect(recommendations).toEqual([]);
    });

    it('should generate recommendations for all clauses with records', async () => {
      const recommendations = await generateStudyRecommendations();
      expect(recommendations.length).toBeGreaterThan(0);
    });

    it('should include reasons for recommendations', async () => {
      const recommendations = await generateStudyRecommendations();
      for (const rec of recommendations) {
        expect(rec.reasons.length).toBeGreaterThan(0);
      }
    });

    it('should sort by priority descending', async () => {
      const recommendations = await generateStudyRecommendations();
      for (let i = 1; i < recommendations.length; i++) {
        expect(recommendations[i - 1].priority).toBeGreaterThanOrEqual(recommendations[i].priority);
      }
    });
  });
});
