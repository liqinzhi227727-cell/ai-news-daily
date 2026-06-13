#!/usr/bin/env node
/**
 * 定时抓取脚本 — 独立运行版
 *
 * 使用方法:
 *   node scripts/crawl.js              # 立即执行一次
 *   node scripts/crawl.js --schedule   # 按 cron 表达式运行（默认每天 7:00 AM）
 *
 * 部署方式:
 *   1. Crontab:  0 7 * * * cd /path/to/ai-news-daily && node scripts/crawl.js
 *   2. PM2:      pm2 start scripts/crawl.js --schedule
 *   3. Vercel:   使用 vercel cron（在 vercel.json 中配置）
 */

const { fetchAllNews } = require('../src/lib/crawler.ts');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const NEWS_FILE = path.join(DATA_DIR, 'news.json');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

async function run() {
  console.log('🚀 开始抓取 AI 资讯...');
  const startTime = Date.now();

  try {
    // 使用动态 import 加载 TS 模块
    const articles = await fetchAllNews();
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    // 按日期分组保存
    const dateStr = new Date().toISOString().split('T')[0];
    const dateFile = path.join(DATA_DIR, `news-${dateStr}.json`);

    // 加载历史数据
    let history = [];
    if (fs.existsSync(dateFile)) {
      history = JSON.parse(fs.readFileSync(dateFile, 'utf-8'));
    }

    // 合并去重
    const merged = { ...history, [dateStr]: articles };
    const combined = Object.values(merged).flat();
    const deduped = combined.filter(
      (v, i, a) => a.findIndex((t) => t.id === v.id) === i
    );

    // 保存最新数据
    fs.writeFileSync(NEWS_FILE, JSON.stringify({
      lastCrawled: new Date().toISOString(),
      count: deduped.length,
      articles: deduped.slice(0, 100), // 只保留最近100条
    }, null, 2));

    // 按日期保存
    fs.writeFileSync(dateFile, JSON.stringify(articles, null, 2));

    console.log(`✅ 完成！抓取了 ${articles.length} 条新闻（耗时 ${duration}s）`);
    console.log(`📁 已保存到 ${dateFile}`);

    // 输出今天的前5条
    console.log('\n📋 今日最新5条:');
    deduped.slice(0, 5).forEach((a, i) => {
      console.log(`  ${i + 1}. [${a.source}] ${a.title}`);
    });

  } catch (error) {
    console.error('❌ 抓取失败:', error.message);
    process.exit(1);
  }
}

// 支持 --schedule 模式（每天 7:00 AM 执行）
if (process.argv.includes('--schedule')) {
  const schedule = '0 7 * * *';
  console.log(`📅 定时任务已启动: ${schedule}`);
  console.log('按 Ctrl+C 退出\n');

  // 简单的 cron 调度器
  function scheduleNext() {
    const now = new Date();
    const next = new Date(now);
    // 设置到下一个 7:00 AM
    next.setHours(7, 0, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    const ms = next.getTime() - now.getTime();
    console.log(`⏰ 下次执行: ${next.toLocaleString('zh-CN')} (还有 ${Math.floor(ms / 3600000)}小时)`);

    setTimeout(async () => {
      await run();
      scheduleNext();
    }, ms);
  }

  scheduleNext();
} else {
  run();
}
