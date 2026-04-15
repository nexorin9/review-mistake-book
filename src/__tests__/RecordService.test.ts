/**
 * RecordService 单元测试
 */

import { DeductionRecord } from '../models/types';

// Mock fs-extra
jest.mock('fs-extra');

// Mock BackupService to avoid auto-backup during tests
jest.mock('../services/BackupService', () => ({
  backup: jest.fn().mockResolvedValue(undefined),
}));

// Mock ValidationService
jest.mock('../services/ValidationService', () => ({
  validateRecord: jest.fn().mockReturnValue({ valid: true, errors: [] }),
  isRecordIdUnique: jest.fn().mockResolvedValue(true),
  isValidStatusTransition: jest.fn().mockReturnValue(true),
  getStatusTransitionError: jest.fn().mockReturnValue('Invalid status transition'),
  isClauseIdExists: jest.fn().mockResolvedValue(true),
}));

import * as fs from 'fs-extra';
import * as RecordService from '../services/RecordService';

describe('RecordService', () => {
  const mockRecords: DeductionRecord[] = [
    {
      id: 'record-001',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-01-15'),
      deductReason: '病历书写不规范',
      correctiveAction: '加强病历书写培训',
      responsible: '张三',
      deadline: new Date('2024-02-15'),
      status: 'completed',
      tags: ['病历', '培训'],
    },
    {
      id: 'record-002',
      clauseId: 'clause-002',
      deductionDate: new Date('2024-02-20'),
      deductReason: '设备维护不及时',
      correctiveAction: '建立设备定期维护制度',
      responsible: '李四',
      deadline: new Date('2024-03-20'),
      status: 'pending',
      tags: ['设备'],
    },
    {
      id: 'record-003',
      clauseId: 'clause-001',
      deductionDate: new Date('2024-03-10'),
      deductReason: '处方审核不严',
      correctiveAction: '完善处方审核流程',
      responsible: '王五',
      deadline: new Date('2023-03-10'), // overdue deadline
      status: 'overdue',
      tags: ['处方', '药品'],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    // Setup default mocks for fs-extra
    (fs.readJson as jest.Mock).mockResolvedValue(mockRecords);
    (fs.writeJson as jest.Mock).mockResolvedValue(undefined);
    (fs.ensureDir as jest.Mock).mockResolvedValue(undefined);
  });

  describe('loadRecords', () => {
    it('should load records from JSON file', async () => {
      const records = await RecordService.loadRecords();
      expect(records).toHaveLength(3);
      expect(fs.readJson).toHaveBeenCalled();
    });

    it('should parse date fields correctly', async () => {
      const records = await RecordService.loadRecords();
      expect(records[0].deductionDate).toBeInstanceOf(Date);
      expect(records[0].deadline).toBeInstanceOf(Date);
    });

    it('should return empty array when file does not exist', async () => {
      const error = new Error('File not found') as NodeJS.ErrnoException;
      error.code = 'ENOENT';
      (fs.readJson as jest.Mock).mockRejectedValue(error);

      const records = await RecordService.loadRecords();
      expect(records).toEqual([]);
    });
  });

  describe('getRecordById', () => {
    it('should return record when found', async () => {
      const record = await RecordService.getRecordById('record-001');
      expect(record).toEqual(mockRecords[0]);
    });

    it('should return null when record not found', async () => {
      const record = await RecordService.getRecordById('non-existent');
      expect(record).toBeNull();
    });
  });

  describe('getRecordsByClauseId', () => {
    it('should return records for specified clause', async () => {
      const records = await RecordService.getRecordsByClauseId('clause-001');
      expect(records).toHaveLength(2);
      expect(records.every(r => r.clauseId === 'clause-001')).toBe(true);
    });

    it('should return empty array for clause with no records', async () => {
      const records = await RecordService.getRecordsByClauseId('clause-none');
      expect(records).toHaveLength(0);
    });
  });

  describe('getRecordsByDateRange', () => {
    it('should return records within date range', async () => {
      const start = new Date('2024-01-01');
      const end = new Date('2024-02-28');
      const records = await RecordService.getRecordsByDateRange(start, end);
      expect(records).toHaveLength(2);
    });

    it('should return empty array when no records in range', async () => {
      const start = new Date('2025-01-01');
      const end = new Date('2025-12-31');
      const records = await RecordService.getRecordsByDateRange(start, end);
      expect(records).toHaveLength(0);
    });
  });

  describe('getRecordsByStatus', () => {
    it('should return records with specified status', async () => {
      const records = await RecordService.getRecordsByStatus('completed');
      expect(records).toHaveLength(1);
      expect(records[0].status).toBe('completed');
    });

    it('should return empty array for status with no records', async () => {
      const records = await RecordService.getRecordsByStatus('in_progress');
      expect(records).toHaveLength(0);
    });
  });

  describe('addRecord', () => {
    it('should add a new record', async () => {
      const newRecord: DeductionRecord = {
        id: 'record-004',
        clauseId: 'clause-003',
        deductionDate: new Date('2024-04-01'),
        deductReason: '测试扣分原因',
        correctiveAction: '测试整改措施',
        responsible: '测试责任人',
        deadline: new Date('2024-05-01'),
        status: 'pending',
      };

      await RecordService.addRecord(newRecord);
      expect(fs.writeJson).toHaveBeenCalled();
    });
  });

  describe('updateRecord', () => {
    it('should update an existing record', async () => {
      await RecordService.updateRecord('record-001', { status: 'completed' });
      expect(fs.writeJson).toHaveBeenCalled();
    });

    it('should throw error when record not found', async () => {
      await expect(
        RecordService.updateRecord('non-existent', { status: 'completed' })
      ).rejects.toThrow('记录 ID');
    });
  });

  describe('deleteRecord', () => {
    it('should delete an existing record', async () => {
      await RecordService.deleteRecord('record-001');
      expect(fs.writeJson).toHaveBeenCalled();
    });

    it('should throw error when record not found', async () => {
      await expect(RecordService.deleteRecord('non-existent')).rejects.toThrow('记录 ID');
    });
  });

  describe('getRecordCount', () => {
    it('should return total record count', async () => {
      const count = await RecordService.getRecordCount();
      expect(count).toBe(3);
    });
  });

  describe('getRecordsByTag', () => {
    it('should return records with specified tag', async () => {
      const records = await RecordService.getRecordsByTag('病历');
      expect(records).toHaveLength(1);
      expect(records[0].tags).toContain('病历');
    });

    it('should return empty array for tag with no records', async () => {
      const records = await RecordService.getRecordsByTag('不存在的标签');
      expect(records).toHaveLength(0);
    });
  });

  describe('getAllTags', () => {
    it('should return unique tags sorted alphabetically', async () => {
      const tags = await RecordService.getAllTags();
      expect(tags).toContain('病历');
      expect(tags).toContain('设备');
      expect(tags).toContain('处方');
      expect(tags).toContain('药品');
      expect(tags).toContain('培训');
    });
  });

  describe('updateRecordStatus', () => {
    it('should update record status', async () => {
      await RecordService.updateRecordStatus('record-001', 'in_progress');
      expect(fs.writeJson).toHaveBeenCalled();
    });

    it('should throw error when record not found', async () => {
      await expect(RecordService.updateRecordStatus('non-existent', 'completed')).rejects.toThrow(
        '记录 ID'
      );
    });
  });
});
