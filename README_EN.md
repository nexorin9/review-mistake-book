# Hospital Accreditation "Mistake Notebook" Management System

An automated system for recording deduction items, reasons, and corrective actions from past hospital accreditation reviews and inspections, creating a traceable mistake notebook to aid in preparation for future reviews.

## Features

- **Clause Library Management**: Maintain review clause database with filtering and search by chapter/clause number
- **Deduction Record Registration**: Log deduction details (clause, reason, responsible person, deadline, status)
- **Historical Trend Analysis**: High-frequency clause statistics, chapter distribution, corrective action completion rate, monthly trends
- **Study Recommendation Generation**: Generate priority-sorted study lists based on historical deduction data
- **HTML Report Export**: One-click generation of visually appealing HTML mistake notebook reports
- **Data Import/Export**: Support bulk import/export in JSON/CSV formats
- **CLI Interactive Interface**: Rich command-line interaction with alias shortcuts
- **Tag Management**: Add tags to deduction records, support filtering by tag and tag distribution statistics

## Tech Stack

- Node.js / TypeScript
- Commander.js (CLI framework)
- Chalk (terminal color output)
- Inquirer (interactive prompts)
- JSON/CSV data storage

## Installation Guide

### Method 1: Local Installation

```bash
# Clone the project
git clone <repository-url>
cd review-mistake-book

# Install dependencies
npm install

# Or use Taobao mirror (China acceleration)
npm install --registry=https://registry.npmmirror.com
```

### Method 2: Global Installation

```bash
# Clone the project
git clone <repository-url>
cd review-mistake-book

# Install dependencies
npm install

# Link as global command
npm link

# Verify installation
review-mistake-book --version
```

After installation, you can use the `review-mistake-book` command directly (global), or still use `npx review-mistake-book`.

## Quick Start (5 Steps)

**Step 1: Initialize Sample Data**

```bash
npm run generate-sample
# or npx ts-node scripts/generate-sample-data.ts
```

**Step 2: View Clause Library**

```bash
npx ts-node src/cli.ts clause list
# or (after global install) review-mistake-book clause list
```

**Step 3: Register a Deduction Record**

```bash
npx ts-node src/cli.ts record add
```

**Step 4: Generate Analysis Summary**

```bash
npx ts-node src/cli.ts analysis summary
```

**Step 5: Generate Study Recommendations**

```bash
npx ts-node src/cli.ts study recommend
```

## Command Reference

### clause Command (Clause Library Management)

```bash
# View clause list (with pagination)
npx ts-node src/cli.ts clause list
npx ts-node src/cli.ts clause list --chapter 1
npx ts-node src/cli.ts clause list --page 2 --limit 10

# Search clauses
npx ts-node src/cli.ts clause search 医疗质量
npx ts-node src/cli.ts clause search 处方

# View clause details (with deduction statistics)
npx ts-node src/cli.ts clause view <clauseId>

# Add clause
npx ts-node src/cli.ts clause add

# Update clause
npx ts-node src/cli.ts clause update <clauseId>

# Delete clause
npx ts-node src/cli.ts clause delete <clauseId>

# Import/export clauses
npx ts-node src/cli.ts clause import clauses.json
npx ts-node src/cli.ts clause export backup_clauses.csv
npx ts-node src/cli.ts clause export clauses --format xlsx

# Aliases: cl = clause list, cs = clause search
npx ts-node src/cli.ts cl
npx ts-node src/cli.ts cs 护理
```

### record Command (Deduction Record Management)

```bash
# View record list
npx ts-node src/cli.ts record list
npx ts-node src/cli.ts record list --status pending
npx ts-node src/cli.ts record list --status in_progress
npx ts-node src/cli.ts record list --clause-id <clauseId>

# Add deduction record
npx ts-node src/cli.ts record add

# Update record status
npx ts-node src/cli.ts record update <recordId>

# Batch update status
npx ts-node src/cli.ts record batch-status -i <ID1,ID2> -s completed

# Set responsible person
npx ts-node src/cli.ts record batch-responsible -i <ID1,ID2> -r 张三

# Set deadline
npx ts-node src/cli.ts record batch-deadline -i <ID1,ID2> -d 2026-05-01

# Batch import records
npx ts-node src/cli.ts record batch-import -m merge

# View record details
npx ts-node src/cli.ts record view <recordId>

# Delete record
npx ts-node src/cli.ts record delete <recordId>

# Import/export records
npx ts-node src/cli.ts record import records.json
npx ts-node src/cli.ts record export backup_records.csv

# Export deduction records (multiple formats supported)
npx ts-node src/cli.ts record export records --format xlsx   # Excel format (default)
npx ts-node src/cli.ts record export records --format csv    # CSV format
npx ts-node src/cli.ts record export records --format json   # JSON format
npx ts-node src/cli.ts record export full_report --format all # Comprehensive report (clause library + deduction records + statistics)

# Aliases: rl = record list, ra = record add
npx ts-node src/cli.ts rl
npx ts-node src/cli.ts ra
```

### analysis Command (Data Analysis)

```bash
# Analysis summary
npx ts-node src/cli.ts analysis summary
npx ts-node src/cli.ts analysis summary --json

# Top N high-frequency deduction clauses
npx ts-node src/cli.ts analysis top
npx ts-node src/cli.ts analysis top 10

# Chapter distribution statistics
npx ts-node src/cli.ts analysis chapter-dist

# Monthly trend analysis
npx ts-node src/cli.ts analysis trend

# Pending corrective records
npx ts-node src/cli.ts analysis overdue

# Detailed statistics
npx ts-node src/cli.ts analysis stats

# Tag distribution statistics
npx ts-node src/cli.ts analysis tag-dist

# Aliases: as = analysis summary, at = analysis top
npx ts-node src/cli.ts as
npx ts-node src/cli.ts at 5
```

### study Command (Study Recommendations)

```bash
# Generate study recommendations
npx ts-node src/cli.ts study recommend

# Display recommendations sorted by frequency
npx ts-node src/cli.ts study list --sort frequency

# Sort by most recent deductions
npx ts-node src/cli.ts study list --sort recency

# Sort by priority
npx ts-node src/cli.ts study list --sort priority

# Export study list
npx ts-node src/cli.ts study export recommendations.json
npx ts-node src/cli.ts study export recommendations.csv
npx ts-node src/cli.ts study export study_plan.txt

# Alias: sr = study recommend
npx ts-node src/cli.ts sr
```

### report Command (Report Generation)

```bash
# Generate HTML report
npx ts-node src/cli.ts report html review_report.html

# Generate summary text report
npx ts-node src/cli.ts report summary summary.txt

# Preview report (output to terminal)
npx ts-node src/cli.ts report preview

# Alias: rh = report html
npx ts-node src/cli.ts rh report.html
```

### dashboard Command (Interactive Dashboard)

```bash
# View dashboard
npx ts-node src/cli.ts dashboard
# Alias
npx ts-node src/cli.ts dash
```

### remind Command (Deadline Reminders)

```bash
# View all deadline reminders
npx ts-node src/cli.ts remind

# View upcoming 7 days
npx ts-node src/cli.ts remind -d 7

# View overdue records
npx ts-node src/cli.ts remind --overdue

# View upcoming records
npx ts-node src/cli.ts remind --upcoming

# Reminder statistics
npx ts-node src/cli.ts remind stats
```

### backup Command (Data Backup)

```bash
# Create backup
npx ts-node src/cli.ts backup create

# List all backups
npx ts-node src/cli.ts backup list

# View backup details
npx ts-node src/cli.ts backup info <timestamp>

# Restore backup
npx ts-node src/cli.ts backup restore <timestamp>

# Delete backup
npx ts-node src/cli.ts backup delete <timestamp>
```

### config Command (Configuration Management)

```bash
# View configuration
npx ts-node src/cli.ts config get

# Set configuration item
npx ts-node src/cli.ts config set dataDir ./data

# Reset configuration
npx ts-node src/cli.ts config reset
```

### Tag Management

```bash
# Add tag
npx ts-node src/cli.ts record tag <recordId> -a 高频

# Remove tag
npx ts-node src/cli.ts record tag <recordId> -r 高频

# Set tag (overwrite)
npx ts-node src/cli.ts record tag <recordId> -s 新标签

# List all tags
npx ts-node src/cli.ts record tags

# Filter records by tag
npx ts-node src/cli.ts record list --tag 高频
```

### Global Options

```bash
# JSON output
npx ts-node src/cli.ts <command> --json
npx ts-node src/cli.ts <command> -j

# Quiet mode
npx ts-node src/cli.ts <command> --quiet
npx ts-node src/cli.ts <command> -q

# Help information
npx ts-node src/cli.ts --help
npx ts-node src/cli.ts <command> --help
```

## Project Structure

```
review-mistake-book/
├── data/              # Data storage
│   ├── clauses.json  # Clause library
│   └── records.json  # Deduction records
├── src/
│   ├── commands/     # CLI commands
│   ├── models/       # Type definitions
│   ├── services/     # Business services
│   ├── templates/    # HTML templates
│   └── utils/        # Utility functions
├── scripts/           # Scripts
└── README.md
```

## Use Cases

1. **Accreditation Review Preparation**: Record historically deducted clauses, focus on high-frequency deduction points
2. **Inspection Rectification Tracking**: Track implementation of corrective actions, ensure timely completion
3. **Clause Library Maintenance**: Unified management of review clauses, support addition of new clauses
4. **Data Analysis**: Understand deduction trends through charts, optimize management strategies

## Practical Study Guide: Preparing for the Next Accreditation Review

The following is a typical workflow oriented toward inspection preparation:

**Step 1: Review Historical Deduction Records**

```bash
# View historically high-frequency deduction clauses
npx ts-node src/cli.ts analysis top 20

# View deduction trends to understand which months/quarters have most deductions
npx ts-node src/cli.ts analysis trend

# View chapter distribution to find high-problem chapters
npx ts-node src/cli.ts analysis chapter-dist
```

**Step 2: Check Rectification Status**

```bash
# View all pending rectification records
npx ts-node src/cli.ts analysis overdue

# View upcoming deadline records
npx ts-node src/cli.ts remind -d 14

# View rectification progress statistics
npx ts-node src/cli.ts analysis stats
```

**Step 3: Generate Personalized Study List**

```bash
# Generate priority study recommendations
npx ts-node src/cli.ts study recommend

# Sort by frequency, focus on repeatedly deducted clauses
npx ts-node src/cli.ts study list --sort frequency

# Export study list for department heads
npx ts-node src/cli.ts study export 备考清单_2026.html
```

**Step 4: Distribute Tasks and Track**

```bash
# Batch set rectification responsible persons
npx ts-node src/cli.ts record batch-responsible -i <ID列表> -r 科室负责人

# Batch set new deadlines
npx ts-node src/cli.ts record batch-deadline -i <ID列表> -d 2026-05-01

# Regular reminder checks
npx ts-node src/cli.ts remind -d 7
```

**Step 5: Generate Reporting Materials**

```bash
# Generate complete HTML report
npx ts-node src/cli.ts report html 评审备考报告.html

# Generate self-check list
npx ts-node src/cli.ts dashboard
```

## Data Backup and Recovery

The system automatically creates a backup before each data save, keeping the 10 most recent backup versions by default.

### Manual Backup

```bash
# Create new backup
npx ts-node src/cli.ts backup create
```

### List Backups

```bash
# View all backups
npx ts-node src/cli.ts backup list

# View backup details
npx ts-node src/cli.ts backup info <timestamp>
```

### Restore Data

```bash
# Restore from specified backup
npx ts-node src/cli.ts backup restore <timestamp>

# Confirm restore operation, enter y to confirm
```

### Delete Old Backups

```bash
# Delete specified backup
npx ts-node src/cli.ts backup delete <timestamp>
```

**Note**: Restore operation will overwrite current data, please ensure you have saved the latest changes.

## Troubleshooting

### Common Issues

**1. Error "command not found" or "ts-node: command not found" when executing commands**

```bash
# Use npx to run
npx ts-node src/cli.ts <command>

# Or run after global installation
npm link
review-mistake-book <command>
```

**2. Data file corrupted or missing**

```bash
# List available backups
npx ts-node src/cli.ts backup list

# Restore latest backup
npx ts-node src/cli.ts backup restore <latest timestamp>
```

**3. Chinese characters display as garbled text**

Ensure terminal encoding is set to UTF-8:

```bash
# Windows PowerShell
chcp 65001

# Windows CMD
chcp 65001
```

**4. CSV file import fails**

- Ensure CSV file encoding is UTF-8
- Check if headers match system requirements
- Refer to sample data format: `npx ts-node src/cli.ts clause export sample.csv`

**5. Excel file import fails**

- Ensure file format is .xlsx
- Check if column names match system requirements
- Ensure worksheet name is "Sheet1" or the first worksheet

**6. Generated HTML report is empty or incomplete**

```bash
# First generate sample data
npm run generate-sample

# Then generate report
npx ts-node src/cli.ts report html output.html
```

### Log Locations

- Runtime logs: `logs/` directory under project root
- Data directory: `data/` directory (clauses.json, records.json)
- Backup directory: `backup/` directory

### Getting Help

```bash
# View main help
npx ts-node src/cli.ts --help

# View specific command help
npx ts-node src/cli.ts <command> --help

# Use aliases
npx ts-node src/cli.ts cl --help   # equivalent to clause list --help
```

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
