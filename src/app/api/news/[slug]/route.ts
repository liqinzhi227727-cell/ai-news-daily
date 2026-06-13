import type { NextRequest } from 'next/server';
import { JSDOM } from 'jsdom';
import { fetchFromSource } from '@/lib/crawler';
import { translateText } from '@/lib/translator';

// GET /api/news/[slug] — 抓取详情页内容
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const url = decodeURIComponent(slug);

  if (!url) {
    return Response.json(
      { success: false, error: '缺少 URL 参数' },
      { status: 400 }
    );
  }

  try {
    const html = await fetchFromSource(url);
    // 如果解析失败，直接获取页面内容
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      return Response.json(
        { success: false, error: `页面访问失败: ${response.status}` },
        { status: response.status }
      );
    }

    const htmlContent = await response.text();

    // 提取正文 — 使用 JSDOM（服务端没有 DOMParser）
    const dom = new JSDOM(htmlContent);
    const doc = dom.window.document;

    // 尝试多种常见正文选择器
    const bodySelectors = [
      'article',
      'main',
      '.article-body',
      '.post-content',
      '.entry-content',
      '.post-body',
      'div[class*="article"]',
      'div[class*="content"]',
      'body',
    ];

    let content = '';
    for (const selector of bodySelectors) {
      const el = doc.querySelector(selector);
      if (el && el.textContent && el.textContent.length > 200) {
        content = el.textContent.trim();
        break;
      }
    }

    // 如果没找到，用 body
    if (!content) {
      content = doc.body?.textContent ?? '无法提取页面内容';
    }

    // 提取图片
    const images = Array.from(doc.querySelectorAll('img')).map(
      (img: HTMLImageElement) => img.src
    );

    // 提取标题
    const title =
      doc.querySelector('title')?.textContent ??
      doc.querySelector('h1')?.textContent ??
      '无标题';

    // 清理内容：截断过长的文本
    const cleanContent = content
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 5000);

    // 翻译标题和正文（5秒超时，失败返回原文）
    const [titleZh, contentZh] = await Promise.all([
      translateText(title.trim(), '中文'),
      translateText(cleanContent, '中文'),
    ]);

    return Response.json({
      success: true,
      title: title.trim(),
      titleZh,
      content: cleanContent,
      contentZh,
      images: images.slice(0, 10),
      originalUrl: url,
    });
  } catch (error) {
    console.error('获取详情失败:', error);
    return Response.json(
      { success: false, error: '获取详情失败' },
      { status: 500 }
    );
  }
}
