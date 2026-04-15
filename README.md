# 等级评审「错题本」管理系统

等级评审「错题本」管理系统：自动记录历次等级评审/飞检被扣分条款、扣分原因、整改措施，形成可追溯的错题本，辅助下次评审备考。

## 功能特性

- **条款库管理**：维护评审条款库，支持按章节/条款号筛选搜索
- **扣分记录登记**：记录每次扣分详情（条款、原因、责任人、整改期限、状态）
- **历史趋势分析**：高频条款统计、章节分布、整改完成率、月度趋势
- **备考建议生成**：基于历史扣分数据生成优先级排序的备考清单
- **HTML报表导出**：一键生成美观的HTML错题本报表
- **数据导入导出**：支持JSON/CSV格式批量导入导出
- **CLI交互界面**：丰富的命令行交互，支持别名快捷命令
- **标签管理**：为扣分记录添加标签，支持按标签筛选和标签分布统计

## 技术栈

- Node.js / TypeScript
- Commander.js（CLI框架）
- Chalk（终端彩色输出）
- Inquirer（交互式表单）
- JSON/CSV数据存储

## 安装指南

###方式一：本地安装

```bash
# 克隆项目
git clone <repository-url>
cd review-mistake-book

# 安装依赖
npm install

# 或使用淘宝镜像（国内加速）
npm install --registry=https://registry.npmmirror.com
```

### 方式二：全局安装

```bash
# 克隆项目
git clone <repository-url>
cd review-mistake-book

# 安装依赖
npm install

# 链接为全局命令
npm link

# 验证安装
review-mistake-book --version
```

安装后，即可直接使用 `review-mistake-book` 命令（全局），或仍使用 `npx review-mistake-book`。

## 快速开始（5步上手）

**第1步：初始化示例数据**

```bash
npm run generate-sample
# 或 npx ts-node scripts/generate-sample-data.ts
```

**第2步：查看条款库**

```bash
npx ts-node src/cli.ts clause list
# 或 (全局安装后) review-mistake-book clause list
```

**第3步：登记一次扣分记录**

```bash
npx ts-node src/cli.ts record add
```

**第4步：生成分析摘要**

```bash
npx ts-node src/cli.ts analysis summary
```

**第5步：生成备考建议**

```bash
npx ts-node src/cli.ts study recommend
```

## 命令参考

### clause 命令（条款库管理）

```bash
# 查看条款列表（支持分页）
npx ts-node src/cli.ts clause list
npx ts-node src/cli.ts clause list --chapter 1
npx ts-node src/cli.ts clause list --page 2 --limit 10

# 搜索条款
npx ts-node src/cli.ts clause search 医疗质量
npx ts-node src/cli.ts clause search 处方

# 查看条款详情（含扣分统计）
npx ts-node src/cli.ts clause view <条款ID>

# 添加条款
npx ts-node src/cli.ts clause add

# 更新条款
npx ts-node src/cli.ts clause update <条款ID>

# 删除条款
npx ts-node src/cli.ts clause delete <条款ID>

# 导入导出条款
npx ts-node src/cli.ts clause import clauses.json
npx ts-node src/cli.ts clause export backup_clauses.csv
npx ts-node src/cli.ts clause export clauses --format xlsx

# 别名: cl = clause list, cs = clause search
npx ts-node src/cli.ts cl
npx ts-node src/cli.ts cs 护理
```

### record 命令（扣分记录管理）

```bash
# 查看记录列表
npx ts-node src/cli.ts record list
npx ts-node src/cli.ts record list --status pending
npx ts-node src/cli.ts record list --status in_progress
npx ts-node src/cli.ts record list --clause-id <条款ID>

# 添加扣分记录
npx ts-node src/cli.ts record add

# 更新记录状态
npx ts-node src/cli.ts record update <记录ID>

# 批量更新状态
npx ts-node src/cli.ts record batch-status -i <ID1,ID2> -s completed

# 设置责任人
npx ts-node src/cli.ts record batch-responsible -i <ID1,ID2> -r 张三

# 设置截止日期
npx ts-node src/cli.ts record batch-deadline -i <ID1,ID2> -d 2026-05-01

# 批量导入记录
npx ts-node src/cli.ts record batch-import -m merge

# 查看记录详情
npx ts-node src/cli.ts record view <记录ID>

# 删除记录
npx ts-node src/cli.ts record delete <记录ID>

# 导入导出记录
npx ts-node src/cli.ts record import records.json
npx ts-node src/cli.ts record export backup_records.csv

# 导出扣分记录（支持多种格式）
npx ts-node src/cli.ts record export records --format xlsx   # Excel格式（默认）
npx ts-node src/cli.ts record export records --format csv    # CSV格式
npx ts-node src/cli.ts record export records --format json   # JSON格式
npx ts-node src/cli.ts record export full_report --format all # 综合报表（条款库+扣分记录+统计分析）

# 别名: rl = record list, ra = record add
npx ts-node src/cli.ts rl
npx ts-node src/cli.ts ra
```

### analysis 命令（数据分析）

```bash
# 分析摘要
npx ts-node src/cli.ts analysis summary
npx ts-node src/cli.ts analysis summary --json

# TOP N 高频扣分条款
npx ts-node src/cli.ts analysis top
npx ts-node src/cli.ts analysis top 10

# 章节分布统计
npx ts-node src/cli.ts analysis chapter-dist

# 月度趋势分析
npx ts-node src/cli.ts analysis trend

# 待整改记录
npx ts-node src/cli.ts analysis overdue

# 详细统计
npx ts-node src/cli.ts analysis stats

# 标签分布统计
npx ts-node src/cli.ts analysis tag-dist

# 别名: as = analysis summary, at = analysis top
npx ts-node src/cli.ts as
npx ts-node src/cli.ts at 5
```

### study 命令（备考建议）

```bash
# 生成备考建议
npx ts-node src/cli.ts study recommend

# 按频率排序显示建议
npx ts-node src/cli.ts study list --sort frequency

# 按最近扣分排序
npx ts-node src/cli.ts study list --sort recency

# 按优先级排序
npx ts-node src/cli.ts study list --sort priority

# 导出备考清单
npx ts-node src/cli.ts study export recommendations.json
npx ts-node src/cli.ts study export recommendations.csv
npx ts-node src/cli.ts study export study_plan.txt

# 别名: sr = study recommend
npx ts-node src/cli.ts sr
```

### report 命令（报表生成）

```bash
# 生成 HTML 报表
npx ts-node src/cli.ts report html review_report.html

# 生成摘要文本报表
npx ts-node src/cli.ts report summary summary.txt

# 预览报表（输出到终端）
npx ts-node src/cli.ts report preview

# 别名: rh = report html
npx ts-node src/cli.ts rh report.html
```

### dashboard 命令（交互式仪表盘）

```bash
# 查看仪表盘
npx ts-node src/cli.ts dashboard
# 别名
npx ts-node src/cli.ts dash
```

### remind 命令（到期提醒）

```bash
# 查看所有到期提醒
npx ts-node src/cli.ts remind

# 查看近7天到期
npx ts-node src/cli.ts remind -d 7

# 查看已超期记录
npx ts-node src/cli.ts remind --overdue

# 查看即将到期记录
npx ts-node src/cli.ts remind --upcoming

# 提醒统计
npx ts-node src/cli.ts remind stats
```

### backup 命令（数据备份）

```bash
# 创建备份
npx ts-node src/cli.ts backup create

# 列出所有备份
npx ts-node src/cli.ts backup list

# 查看备份详情
npx ts-node src/cli.ts backup info <时间戳>

# 恢复备份
npx ts-node src/cli.ts backup restore <时间戳>

# 删除备份
npx ts-node src/cli.ts backup delete <时间戳>
```

### config 命令（配置管理）

```bash
# 查看配置
npx ts-node src/cli.ts config get

# 设置配置项
npx ts-node src/cli.ts config set dataDir ./data

# 重置配置
npx ts-node src/cli.ts config reset
```

### 标签管理

```bash
# 添加标签
npx ts-node src/cli.ts record tag <记录ID> -a 高频

# 移除标签
npx ts-node src/cli.ts record tag <记录ID> -r 高频

# 设置标签（覆盖）
npx ts-node src/cli.ts record tag <记录ID> -s 新标签

# 列出所有标签
npx ts-node src/cli.ts record tags

# 按标签筛选记录
npx ts-node src/cli.ts record list --tag 高频
```

### 全局选项

```bash
# JSON 输出
npx ts-node src/cli.ts <命令> --json
npx ts-node src/cli.ts <命令> -j

# 静默模式
npx ts-node src/cli.ts <命令> --quiet
npx ts-node src/cli.ts <命令> -q

# 帮助信息
npx ts-node src/cli.ts --help
npx ts-node src/cli.ts <命令> --help
```

## 项目结构

```
review-mistake-book/
├── data/              # 数据存储
│   ├── clauses.json  # 条款库
│   └── records.json  # 扣分记录
├── src/
│   ├── commands/     # CLI命令
│   ├── models/       # 类型定义
│   ├── services/     # 业务服务
│   ├── templates/   # HTML模板
│   └── utils/        # 工具函数
├── scripts/          # 脚本
└── README.md
```

## 使用场景

1. **等级评审备考**：记录历次被扣分条款，重点复习高频扣分点
2. **飞检整改跟踪**：跟踪整改措施落实情况，确保按时完成
3. **条款库维护**：统一管理评审条款，支持新条款追加
4. **数据分析**：通过图表了解扣分趋势，优化管理策略

## 备考实战：准备下次等级评审

以下是以迎检为导向的典型工作流：

**第1步：梳理历史扣分记录**

```bash
# 查看历年扣分高频条款
npx ts-node src/cli.ts analysis top 20

# 查看扣分趋势，了解哪些月份/季度扣分最多
npx ts-node src/cli.ts analysis trend

# 查看章节分布，找出问题高发章节
npx ts-node src/cli.ts analysis chapter-dist
```

**第2步：检查整改情况**

```bash
# 查看所有待整改记录
npx ts-node src/cli.ts analysis overdue

# 查看即将到期记录
npx ts-node src/cli.ts remind -d 14

# 查看整改进度统计
npx ts-node src/cli.ts analysis stats
```

**第3步：生成个性化备考清单**

```bash
# 生成优先级备考建议
npx ts-node src/cli.ts study recommend

# 按高频排序，重点关注反复扣分条款
npx ts-node src/cli.ts study list --sort frequency

# 导出备考清单给科室负责人
npx ts-node src/cli.ts study export 备考清单_2026.html
```

**第4步：分发任务并跟踪**

```bash
# 批量设置整改责任人
npx ts-node src/cli.ts record batch-responsible -i <ID列表> -r 科室负责人

# 批量设置新截止日期
npx ts-node src/cli.ts record batch-deadline -i <ID列表> -d 2026-05-01

# 定期检查提醒
npx ts-node src/cli.ts remind -d 7
```

**第5步：生成汇报材料**

```bash
# 生成完整HTML报表
npx ts-node src/cli.ts report html 评审备考报告.html

# 生成自查清单
npx ts-node src/cli.ts dashboard
```

## 数据备份与恢复

系统会在每次保存数据前自动创建备份，默认保留最近10个备份版本。

### 手动备份

```bash
# 创建新备份
npx ts-node src/cli.ts backup create
```

### 列出备份

```bash
# 查看所有备份
npx ts-node src/cli.ts backup list

# 查看备份详情
npx ts-node src/cli.ts backup info <时间戳>
```

### 恢复数据

```bash
# 从指定备份恢复
npx ts-node src/cli.ts backup restore <时间戳>

# 确认恢复操作，输入 y 确认
```

### 删除旧备份

```bash
# 删除指定备份
npx ts-node src/cli.ts backup delete <时间戳>
```

**注意**：恢复操作会覆盖当前数据，请确认已保存最新更改。

## 故障排除

### 常见问题

**1. 执行命令报错 "command not found" 或 "ts-node: command not found"**

```bash
# 使用 npx 运行
npx ts-node src/cli.ts <命令>

# 或全局安装后运行
npm link
review-mistake-book <命令>
```

**2. 数据文件损坏或丢失**

```bash
# 列出可用备份
npx ts-node src/cli.ts backup list

# 恢复最近备份
npx ts-node src/cli.ts backup restore <最新时间戳>
```

**3. 中文显示乱码**

确保终端编码设置为 UTF-8：

```bash
# Windows PowerShell
chcp 65001

# Windows CMD
chcp 65001
```

**4. 导入 CSV 文件失败**

- 确保 CSV 文件编码为 UTF-8
- 检查表头是否与系统要求一致
- 参考示例数据格式：`npx ts-node src/cli.ts clause export sample.csv`

**5. 导入 Excel 文件失败**

- 确保文件格式为 .xlsx
- 检查列名是否与系统要求一致
- 确保工作表名称为"Sheet1"或第一个工作表

**6. 生成 HTML 报表为空或不完整**

```bash
# 先生成示例数据
npm run generate-sample

# 再生成报表
npx ts-node src/cli.ts report html output.html
```

### 日志位置

- 运行时日志：项目根目录下的 `logs/` 目录
- 数据目录：`data/` 目录（clauses.json, records.json）
- 备份目录：`backup/` 目录

### 获取帮助

```bash
# 查看主帮助
npx ts-node src/cli.ts --help

# 查看具体命令帮助
npx ts-node src/cli.ts <命令> --help

# 使用别名
npx ts-node src/cli.ts cl --help   # 等同于 clause list --help
```

## License

MIT

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
