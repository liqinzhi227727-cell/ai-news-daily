import type { NextRequest } from 'next/server';
import { fetchAllNews } from '@/lib/crawler';
import { NewsArticle } from '@/lib/types';

// 简单内存缓存（生产环境可换 Redis）
const cache = {
  articles: [] as NewsArticle[],
  timestamp: 0,
  TTL: 10 * 60 * 1000, // 10 分钟
};

// GET /api/news — 获取新闻列表
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get('refresh') === 'true';
  const source = searchParams.get('source');
  const tag = searchParams.get('tag');

  // 检查缓存
  if (!forceRefresh && Date.now() - cache.timestamp < cache.TTL) {
    let filtered = cache.articles;
    if (source) {
      filtered = filtered.filter((a) => a.source === source);
    }
    if (tag) {
      filtered = filtered.filter((a) => a.tags.includes(tag));
    }
    return Response.json({
      success: true,
      articles: filtered,
      count: filtered.length,
      cached: true,
      lastUpdated: new Date(cache.timestamp).toISOString(),
    });
  }

  try {
    const articles = await fetchAllNews();
    cache.articles = articles;
    cache.timestamp = Date.now();

    let filtered = articles;
    if (source) {
      filtered = filtered.filter((a) => a.source === source);
    }
    if (tag) {
      filtered = filtered.filter((a) => a.tags.includes(tag));
    }

    return Response.json({
      success: true,
      articles: filtered,
      count: filtered.length,
      cached: false,
      lastUpdated: new Date(cache.timestamp).toISOString(),
    });
  } catch (error) {
    console.error('获取新闻失败:', error);
    return Response.json(
      { success: false, error: '获取新闻失败', articles: cache.articles, cached: true },
      { status: 500 }
    );
  }
}

// POST /api/news — 手动刷新
export async function POST() {
  try {
    const articles = await fetchAllNews();
    cache.articles = articles;
    cache.timestamp = Date.now();

    return Response.json({
      success: true,
      articles,
      count: articles.length,
      cached: false,
      lastUpdated: new Date(cache.timestamp).toISOString(),
    });
  } catch (error) {
    console.error('刷新新闻失败:', error);
    return Response.json(
      { success: false, error: '刷新失败' },
      { status: 500 }
    );
  }
}
