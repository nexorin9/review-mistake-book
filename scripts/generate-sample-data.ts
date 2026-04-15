/**
 * 示例数据生成器
 * 生成等级评审「错题本」的示例条款库和扣分记录
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { Clause, DeductionRecord } from '../src/models/types';

// 数据目录
const DATA_DIR = path.join(__dirname, '../data');

/**
 * 生成 ID
 */
function generateId(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(3, '0')}`;
}

/**
 * 生成示例条款库
 * 覆盖3个章节，共20条条款
 */
export function generateSampleClauses(): Clause[] {
  const clauses: Clause[] = [
    // 第一章 医院资质管理
    {
      id: 'C-01-001',
      chapter: '第一章 医院资质管理',
      section: '第一节 执业许可',
      code: '1.1.1',
      title: '医疗机构执业许可证管理',
      content: '检查医疗机构执业许可证的有效期、悬掛位置、变更记录等',
      category: '资质管理'
    },
    {
      id: 'C-01-002',
      chapter: '第一章 医院资质管理',
      section: '第一节 执业许可',
      code: '1.1.2',
      title: '诊疗科目申报与公示',
      content: '检查诊疗科目申报完整性、在醒目位置公示情况',
      category: '资质管理'
    },
    {
      id: 'C-01-003',
      chapter: '第一章 医院资质管理',
      section: '第二节 人员资质',
      code: '1.2.1',
      title: '医师执业资格',
      content: '检查医师执业证书的有效性、执业范围、处方权等',
      category: '人员资质'
    },
    {
      id: 'C-01-004',
      chapter: '第一章 医院资质管理',
      section: '第二节 人员资质',
      code: '1.2.2',
      title: '护士执业注册',
      content: '检查护士执业证书有效期内完成注册、执业地点与注册地点一致',
      category: '人员资质'
    },
    {
      id: 'C-01-005',
      chapter: '第一章 医院资质管理',
      section: '第三节 设备资质',
      code: '1.3.1',
      title: '大型设备配置许可证',
      content: '检查乙类大型设备配置许可证的申报与使用登记',
      category: '设备资质'
    },
    {
      id: 'C-01-006',
      chapter: '第一章 医院资质管理',
      section: '第三节 设备资质',
      code: '1.3.2',
      title: '辐射安全许可证',
      content: '检查辐射安全许可证有效期、年度评估报告提交情况',
      category: '设备资质'
    },

    // 第二章 医疗质量管理
    {
      id: 'C-02-001',
      chapter: '第二章 医疗质量管理',
      section: '第一节 核心制度',
      code: '2.1.1',
      title: '首诊负责制度',
      content: '检查首诊负责制度的建立与执行情况，包括首诊记录、转诊流程等',
      category: '核心制度'
    },
    {
      id: 'C-02-002',
      chapter: '第二章 医疗质量管理',
      section: '第一节 核心制度',
      code: '2.1.2',
      title: '三级查房制度',
      content: '检查三级查房制度的落实情况，查房记录完整性',
      category: '核心制度'
    },
    {
      id: 'C-02-003',
      chapter: '第二章 医疗质量管理',
      section: '第一节 核心制度',
      code: '2.1.3',
      title: '会诊制度',
      content: '检查会诊制度执行情况，会诊记录及时性',
      category: '核心制度'
    },
    {
      id: 'C-02-004',
      chapter: '第二章 医疗质量管理',
      section: '第二节 病历管理',
      code: '2.2.1',
      title: '病历书写规范',
      content: '检查病历书写的及时性、完整性、规范性',
      category: '病历管理'
    },
    {
      id: 'C-02-005',
      chapter: '第二章 医疗质量管理',
      section: '第二节 病历管理',
      code: '2.2.2',
      title: '病历归档管理',
      content: '检查病历归档及时性，72小时归档率',
      category: '病历管理'
    },
    {
      id: 'C-02-006',
      chapter: '第二章 医疗质量管理',
      section: '第三节 医疗安全',
      code: '2.3.1',
      title: '手术安全核查',
      content: '检查手术安全核查制度执行，三方核查记录完整',
      category: '医疗安全'
    },
    {
      id: 'C-02-007',
      chapter: '第二章 医疗质量管理',
      section: '第三节 医疗安全',
      code: '2.3.2',
      title: '危急值报告',
      content: '检查危急值报告制度、记录完整性和处置及时性',
      category: '医疗安全'
    },

    // 第三章 护理管理
    {
      id: 'C-03-001',
      chapter: '第三章 护理管理',
      section: '第一节 护理质量',
      code: '3.1.1',
      title: '护理分级制度',
      content: '检查护理分级制度的执行情况，护理记录完整性',
      category: '护理质量'
    },
    {
      id: 'C-03-002',
      chapter: '第三章 护理管理',
      section: '第一节 护理质量',
      code: '3.1.2',
      title: '护理文书书写',
      content: '检查护理文书书写规范性，体温单、护理记录单等',
      category: '护理质量'
    },
    {
      id: 'C-03-003',
      chapter: '第三章 护理管理',
      section: '第二节 护理安全',
      code: '3.2.1',
      title: '患者身份识别',
      content: '检查患者身份识别流程落实情况，腕带使用规范性',
      category: '护理安全'
    },
    {
      id: 'C-03-004',
      chapter: '第三章 护理管理',
      section: '第二节 护理安全',
      code: '3.2.2',
      title: '用药安全管理',
      content: '检查用药安全制度、输液安全、配药规范等',
      category: '护理安全'
    },
    {
      id: 'C-03-005',
      chapter: '第三章 护理管理',
      section: '第三节 特殊护理',
      code: '3.3.1',
      title: '输血护理管理',
      content: '检查输血查对制度、输血观察记录、输血反应处理',
      category: '特殊护理'
    },
    {
      id: 'C-03-006',
      chapter: '第三章 护理管理',
      section: '第三节 特殊护理',
      code: '3.3.2',
      title: '危重患者护理',
      content: '检查危重患者护理计划、护理措施落实情况',
      category: '特殊护理'
    }
  ];

  return clauses;
}

/**
 * 计算日期偏移
 */
function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * 生成示例扣分记录
 * 生成15条记录，分布在前几个条款上
 */
export function generateSampleRecords(clauses: Clause[]): DeductionRecord[] {
  const now = new Date();
  const records: DeductionRecord[] = [
    // C-02-001 首诊负责制度 - 3次扣分
    {
      id: generateId('R', 1),
      clauseId: 'C-02-001',
      deductionDate: addDays(now, -180),
      deductReason: '首诊记录不完整，缺少患者基本信息登记',
      correctiveAction: '修订首诊记录模板，增加必填项，加强培训',
      responsible: '门诊部主任',
      deadline: addDays(now, -120),
      status: 'completed',
      notes: '已完成整改，通过复查',
      tags: ['首诊', '记录缺陷']
    },
    {
      id: generateId('R', 2),
      clauseId: 'C-02-001',
      deductionDate: addDays(now, -90),
      deductReason: '转诊流程不规范，未填写转诊单',
      correctiveAction: '启用电子转诊系统，组织转诊流程培训',
      responsible: '医务科',
      deadline: addDays(now, -30),
      status: 'completed',
      tags: ['转诊', '流程缺陷']
    },
    {
      id: generateId('R', 3),
      clauseId: 'C-02-001',
      deductionDate: addDays(now, -15),
      deductReason: '首诊医师未及时接诊，等待时间超过30分钟',
      correctiveAction: '加强医师坐诊管理，优化叫号系统',
      responsible: '门诊部主任',
      deadline: addDays(now, 15),
      status: 'in_progress',
      tags: ['服务态度', '等待时间']
    },

    // C-02-002 三级查房制度 - 2次扣分
    {
      id: generateId('R', 4),
      clauseId: 'C-02-002',
      deductionDate: addDays(now, -150),
      deductReason: '主治医师查房记录不及时，缺少签字',
      correctiveAction: '强调查房记录时效性要求，完善电子签名系统',
      responsible: '内科主任',
      deadline: addDays(now, -90),
      status: 'completed',
      tags: ['查房', '记录缺陷']
    },
    {
      id: generateId('R', 5),
      clauseId: 'C-02-002',
      deductionDate: addDays(now, -20),
      deductReason: '主任医师查房每周次数不足，部分科室只有1次',
      correctiveAction: '重新制定科主任查房排班表，确保每周至少2次',
      responsible: '医务科',
      deadline: addDays(now, 10),
      status: 'in_progress',
      tags: ['查房频次', '制度落实']
    },

    // C-02-004 病历书写规范 - 2次扣分
    {
      id: generateId('R', 6),
      clauseId: 'C-02-004',
      deductionDate: addDays(now, -200),
      deductReason: '入院记录超过24小时完成，科室归档病历检查发现',
      correctiveAction: '加强病历时效性考核，增加环节质控频次',
      responsible: '病案室',
      deadline: addDays(now, -140),
      status: 'completed',
      tags: ['病历时效', '环节质控']
    },
    {
      id: generateId('R', 7),
      clauseId: 'C-02-004',
      deductionDate: addDays(now, -45),
      deductReason: '手术记录未在24小时内完成，缺手术医师签名',
      correctiveAction: '制定手术记录完成时限提醒机制，纳入绩效考核',
      responsible: '外科主任',
      deadline: addDays(now, 5),
      status: 'overdue',
      tags: ['手术记录', '签名缺失']
    },

    // C-03-001 护理分级制度 - 2次扣分
    {
      id: generateId('R', 8),
      clauseId: 'C-03-001',
      deductionDate: addDays(now, -100),
      deductReason: '护理级别与患者病情不相符，部分特级护理患者降级护理',
      correctiveAction: '重新评估患者护理级别，加强护理级别管理制度培训',
      responsible: '护理部',
      deadline: addDays(now, -40),
      status: 'completed',
      tags: ['护理级别', '评估不当']
    },
    {
      id: generateId('R', 9),
      clauseId: 'C-03-001',
      deductionDate: addDays(now, -10),
      deductReason: '护理记录单填写不规范，漏填生命体征',
      correctiveAction: '完善护理记录单模板，增加必填项目提示',
      responsible: '护士长',
      deadline: addDays(now, 20),
      status: 'in_progress',
      tags: ['护理记录', '填写规范']
    },

    // C-02-007 危急值报告 - 2次扣分
    {
      id: generateId('R', 10),
      clauseId: 'C-02-007',
      deductionDate: addDays(now, -60),
      deductReason: '检验科危急值报告后，临床科室未在规定时间内接收',
      correctiveAction: '优化危急值推送系统，增加短信提醒功能',
      responsible: '检验科',
      deadline: addDays(now, 0),
      status: 'completed',
      tags: ['危急值', '报告流程']
    },
    {
      id: generateId('R', 11),
      clauseId: 'C-02-007',
      deductionDate: addDays(now, -5),
      deductReason: '危急值处置记录不完整，缺少处置后复查结果',
      correctiveAction: '修订危急值处置流程，增加复查结果登记栏',
      responsible: '医务科',
      deadline: addDays(now, 25),
      status: 'pending',
      tags: ['危急值', '记录缺陷']
    },

    // C-01-003 医师执业资格 - 1次扣分
    {
      id: generateId('R', 12),
      clauseId: 'C-01-003',
      deductionDate: addDays(now, -120),
      deductReason: '部分新入职医师未完成处方权考核，擅自开具处方',
      correctiveAction: '组织处方权考核，完成前禁止独立开具处方',
      responsible: '医务科',
      deadline: addDays(now, -60),
      status: 'completed',
      tags: ['处方权', '资质管理']
    },

    // C-03-003 患者身份识别 - 1次扣分
    {
      id: generateId('R', 13),
      clauseId: 'C-03-003',
      deductionDate: addDays(now, -30),
      deductReason: '腕带佩戴率不达标，儿科病房有3名患儿未佩戴腕带',
      correctiveAction: '加强腕带佩戴宣教，增加巡查频次',
      responsible: '儿科护士长',
      deadline: addDays(now, 10),
      status: 'completed',
      tags: ['身份识别', '腕带']
    },

    // C-02-003 会诊制度 - 1次扣分
    {
      id: generateId('R', 14),
      clauseId: 'C-02-003',
      deductionDate: addDays(now, -25),
      deductReason: '急会诊响应时间超过10分钟，部分超过15分钟',
      correctiveAction: '优化会诊呼叫系统，增加GPS定位会诊医师',
      responsible: '医务科',
      deadline: addDays(now, 5),
      status: 'in_progress',
      tags: ['会诊', '响应时间']
    },

    // C-01-002 诊疗科目申报 - 1次扣分
    {
      id: generateId('R', 15),
      clauseId: 'C-01-002',
      deductionDate: addDays(now, -8),
      deductReason: '新增诊疗科目未及时申报公示，群众反映无法获取相关信息',
      correctiveAction: '立即启动申报流程，同时在官网和现场同步公示',
      responsible: '院办',
      deadline: addDays(now, 22),
      status: 'pending',
      tags: ['公示', '资质管理']
    }
  ];

  return records;
}

/**
 * 保存示例数据到文件
 */
export async function saveSampleData(): Promise<void> {
  const clauses = generateSampleClauses();
  const records = generateSampleRecords(clauses);

  // 确保数据目录存在
  await fs.ensureDir(DATA_DIR);

  // 保存条款库
  await fs.writeJson(path.join(DATA_DIR, 'clauses.json'), clauses, { spaces: 2, flag: 'w' });
  console.log(`已生成 ${clauses.length} 条示例条款到 data/clauses.json`);

  // 保存扣分记录
  await fs.writeJson(path.join(DATA_DIR, 'records.json'), records, { spaces: 2, flag: 'w' });
  console.log(`已生成 ${records.length} 条示例扣分记录到 data/records.json`);
}

// 直接运行脚本时执行
if (require.main === module) {
  saveSampleData()
    .then(() => {
      console.log('示例数据生成完成！');
      process.exit(0);
    })
    .catch((err) => {
      console.error('生成示例数据失败:', err);
      process.exit(1);
    });
}
