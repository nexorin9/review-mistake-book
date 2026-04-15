/**
 * ClauseService 单元测试
 */

import { Clause } from '../models/types';

// Mock fs-extra
jest.mock('fs-extra');

// Mock BackupService to avoid auto-backup during tests
jest.mock('../services/BackupService', () => ({
  backup: jest.fn().mockResolvedValue(undefined),
}));

// Mock ValidationService
jest.mock('../services/ValidationService', () => ({
  validateClause: jest.fn().mockReturnValue({ valid: true, errors: [] }),
  isClauseCodeUnique: jest.fn().mockResolvedValue(true),
  handleFileError: jest.fn(),
}));

import * as fs from 'fs-extra';
import * as ClauseService from '../services/ClauseService';

describe('ClauseService', () => {
  const mockClauses: Clause[] = [
    {
      id: 'clause-001',
      chapter: '医院资质管理',
      section: '4.1',
      code: '4.1.1',
      title: '医疗机构执业许可证管理',
      content: '医疗机构应持有有效的执业许可证，并在规定时间内进行校验。',
      category: '资质管理',
    },
    {
      id: 'clause-002',
      chapter: '医院资质管理',
      section: '4.2',
      code: '4.2.1',
      title: '人员资质管理',
      content: '医务人员应持有相应的执业资格证书，并在注册有效期内。',
      category: '人员管理',
    },
    {
      id: 'clause-003',
      chapter: '医疗质量管理',
      section: '5.1',
      code: '5.1.1',
      title: '病历书写规范',
      content: '病历书写应当客观、真实、准确、及时、完整、规范。',
      category: '病历管理',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup default mocks for fs-extra - use a fresh copy to avoid mutation issues
    (fs.readJson as jest.Mock).mockResolvedValue([...mockClauses]);
    (fs.writeJson as jest.Mock).mockResolvedValue(undefined);
    (fs.ensureDir as jest.Mock).mockResolvedValue(undefined);
  });

  describe('loadClauses', () => {
    it('should load clauses from JSON file', async () => {
      const clauses = await ClauseService.loadClauses();
      expect(clauses).toEqual(mockClauses);
      expect(fs.readJson).toHaveBeenCalled();
    });

    it('should return empty array when file does not exist', async () => {
      const error = new Error('File not found') as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      (fs.readJson as jest.Mock).mockRejectedValue(error);

      const clauses = await ClauseService.loadClauses();
      expect(clauses).toEqual([]);
    });

    it('should throw error for invalid JSON', async () => {
      const error = new SyntaxError('Invalid JSON');
      (fs.readJson as jest.Mock).mockRejectedValue(error);

      await expect(ClauseService.loadClauses()).rejects.toThrow('条款库文件格式错误');
    });
  });

  describe('getClauseById', () => {
    it('should return clause when found', async () => {
      const clause = await ClauseService.getClauseById('clause-001');
      expect(clause).toEqual(mockClauses[0]);
    });

    it('should return null when clause not found', async () => {
      const clause = await ClauseService.getClauseById('non-existent');
      expect(clause).toBeNull();
    });
  });

  describe('getClausesByChapter', () => {
    it('should return clauses for specified chapter', async () => {
      const clauses = await ClauseService.getClausesByChapter('医院资质管理');
      expect(clauses).toHaveLength(2);
      expect(clauses.every(c => c.chapter === '医院资质管理')).toBe(true);
    });

    it('should return empty array for non-existent chapter', async () => {
      const clauses = await ClauseService.getClausesByChapter('不存在的章节');
      expect(clauses).toHaveLength(0);
    });
  });

  describe('searchClauses', () => {
    it('should search by code', async () => {
      const clauses = await ClauseService.searchClauses('4.1.1');
      expect(clauses).toHaveLength(1);
      expect(clauses[0].code).toBe('4.1.1');
    });

    it('should search by title (case insensitive)', async () => {
      const clauses = await ClauseService.searchClauses('病历');
      expect(clauses).toHaveLength(1);
      expect(clauses[0].title).toContain('病历');
    });

    it('should search by content', async () => {
      const clauses = await ClauseService.searchClauses('执业许可证');
      expect(clauses).toHaveLength(1);
      expect(clauses[0].title).toContain('执业许可证');
    });

    it('should return empty array when no matches', async () => {
      const clauses = await ClauseService.searchClauses('不存在的关键词');
      expect(clauses).toHaveLength(0);
    });
  });

  describe('getChapters', () => {
    it('should return unique chapters with counts', async () => {
      const chapters = await ClauseService.getChapters();
      expect(chapters).toHaveLength(2);
      expect(chapters.find(c => c.name === '医院资质管理')?.sectionCount).toBe(2);
      expect(chapters.find(c => c.name === '医疗质量管理')?.sectionCount).toBe(1);
    });
  });

  describe('addClause', () => {
    it('should add a new clause', async () => {
      const newClause: Clause = {
        id: 'clause-004',
        chapter: '医疗质量管理',
        section: '5.2',
        code: '5.2.1',
        title: '手术安全核查',
        content: '手术前应进行安全核查，确保患者身份和手术部位正确。',
        category: '手术管理',
      };

      await ClauseService.addClause(newClause);
      expect(fs.writeJson).toHaveBeenCalled();
    });
  });

  describe('updateClause', () => {
    it('should update an existing clause', async () => {
      await ClauseService.updateClause('clause-001', { title: 'Updated Title' });
      expect(fs.writeJson).toHaveBeenCalled();
    });

    it('should throw error when clause not found', async () => {
      await expect(ClauseService.updateClause('non-existent', { title: 'Test' })).rejects.toThrow(
        '条款 ID'
      );
    });
  });

  describe('deleteClause', () => {
    it('should delete an existing clause', async () => {
      await ClauseService.deleteClause('clause-001');
      expect(fs.writeJson).toHaveBeenCalled();
    });

    it('should throw error when clause not found', async () => {
      await expect(ClauseService.deleteClause('non-existent')).rejects.toThrow('条款 ID');
    });
  });

  describe('getClauseCount', () => {
    it('should return total clause count', async () => {
      const count = await ClauseService.getClauseCount();
      expect(count).toBe(3);
    });
  });

  describe('getCategories', () => {
    it('should return unique categories', async () => {
      const categories = await ClauseService.getCategories();
      expect(categories).toContain('资质管理');
      expect(categories).toContain('人员管理');
      expect(categories).toContain('病历管理');
    });
  });

  describe('getClausesByCategory', () => {
    it('should return clauses for specified category', async () => {
      const clauses = await ClauseService.getClausesByCategory('资质管理');
      expect(clauses).toHaveLength(1);
      expect(clauses[0].category).toBe('资质管理');
    });
  });
});
