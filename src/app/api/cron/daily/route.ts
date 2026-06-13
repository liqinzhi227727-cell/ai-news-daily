import { NextResponse } from 'next/server';
import { fetchAllNews } from '@/lib/crawler';

// Vercel Cron 端点 — 每天 7:00 AM UTC+0 触发
// 如需调整时区，修改 vercel.json 中的 schedule 或使用 cron-job.org 等外部服务
export async function GET() {
  try {
    console.log('[Cron] 开始每日 AI 资讯抓取...');
    const articles = await fetchAllNews();

    // 保存到文件
    const fs = await import('fs');
    const path = await import('path');
    const DATA_DIR = path.default.join(process.cwd(), 'data');
    if (!fs.default.existsSync(DATA_DIR)) {
      fs.default.mkdirSync(DATA_DIR, { recursive: true });
    }
    const dateStr = new Date().toISOString().split('T')[0];
    const filePath = path.default.join(DATA_DIR, `news-${dateStr}.json`);
    fs.default.writeFileSync(filePath, JSON.stringify(articles, null, 2));

    return NextResponse.json({
      success: true,
      count: articles.length,
      message: `成功抓取 ${articles.length} 条 AI 资讯`,
    });
  } catch (error) {
    console.error('[Cron] 抓取失败:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
