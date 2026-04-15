#!/usr/bin/env node
/**
 * 等级评审「错题本」CLI 全局入口
 * 此脚本由 npm link 本地调试或 npm install -g 全局安装后使用
 */

'use strict';

const path = require('path');

// 获取当前脚本所在目录的父目录（即项目根目录）
const projectRoot = path.resolve(__dirname, '..');

// 将 dist 目录添加到模块搜索路径
const distPath = path.join(projectRoot, 'dist');

// 检查 dist/cli.js 是否存在
const cliPath = path.join(distPath, 'cli.js');
const fs = require('fs');

if (!fs.existsSync(cliPath)) {
  console.error('错误：未找到编译后的 CLI 文件。');
  console.error('请先运行 npm run build 或 npx ts-node src/cli.ts');
  console.error('预期位置：' + cliPath);
  process.exit(1);
}

// 使用 node --require 注册 ts-node 来支持直接运行 TypeScript
// 但由于我们已经编译，只需要直接运行编译后的 JS
require(cliPath);
