import type { NewsArticle } from './types';
import { generateId } from './types';

// 翻译服务 — mock 模式直接返回原文（零耗时）
export async function translateText(text: string, _targetLang: string): Promise<string> {
  if (!text || text.trim().length === 0) return text;

  const provider = process.env.TRANSLATION_PROVIDER ?? 'mock';
  if (provider === 'mock') return text;

  try {
    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: `Translate to ${_targetLang}. ONLY output translation.` },
            { role: 'user', content: text },
          ],
          max_tokens: 500,
          temperature: 0.3,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return text;
      const json = await res.json();
      return json.choices?.[0]?.message?.content?.trim() ?? text;
    }
    if (provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-5-20250514',
          max_tokens: 500,
          messages: [{ role: 'user', content: `Translate to ${_targetLang}:\n${text}` }],
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return text;
      const json = await res.json();
      return json.content?.[0]?.text?.trim() ?? text;
    }
  } catch {
    // 翻译失败降级
  }
  return text;
}

function cleanHtml(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 500);
}

function safeGetText(html: string, pattern: RegExp, captureIndex: number = 1): string {
  const match = html.match(pattern);
  return match?.[captureIndex]?.trim() ?? '';
}

function extractTitleAndUrl(html: string, start: number): { title: string; url: string } | null {
  // 从某个位置提取 <a href="..." class="titleline...">Title</a>
  const linkMatch = html.slice(start).match(/<a\s+href="(https?:\/\/[^"]+)"[^>]*>[^<]+<\/a>/i);
  if (!linkMatch) return null;

  const url = linkMatch[1];
  const afterUrl = html.slice(start + linkMatch.index! + linkMatch[0].indexOf('">') + 2);
  const titleMatch = afterUrl.match(/^([^<]+)/);
  if (!titleMatch) return null;

  const title = titleMatch[1].replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&#x2F;/g, '/');
  if (title.length < 8) return null;

  return { title, url };
}

function extractLinksFromHTML(html: string, baseUrl: string): { href: string; title: string }[] {
  const results: { href: string; title: string }[] = [];
  const seen = new Set<string>();

  // 匹配 <a href="..." ...>Title</a> 模式
  const linkRegex = /<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    const href = match[1];
    const title = match[2].replace(/&amp;/g, '&').trim();

    if (title.length < 8) continue;
    if (href.startsWith('mailto:') || href.startsWith('tel:')) continue;
    if (href.match(/\.(pdf|zip|docx?|xlsx?)$/i)) continue;
    if (href.match(/\/(about|contact|privacy|terms|feed|rss|login|signup)/i)) continue;
    if (href.match(/\/category\//i)) continue;

    const fullUrl = href.startsWith('http') ? href : new URL(href, baseUrl).href;
    if (seen.has(fullUrl)) continue;

    seen.add(fullUrl);
    results.push({ href: fullUrl, title });
  }

  return results;
}

const FETCH_TIMEOUT_MS = 5000;

async function fetchPage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!res.ok) {
      console.warn(`[Crawler] HTTP ${res.status} ${url}`);
      return null;
    }
    return await res.text();
  } catch {
    console.warn(`[Crawler] Timeout ${url}`);
    return null;
  }
}

/**
 * 解析 Hacker News — 纯正则，无需 jsdom
 */
async function parseHackerNews(html: string): Promise<NewsArticle[]> {
  const results: NewsArticle[] = [];

  // 找到所有 titleline 链接
  const titlelineRegex = /class="titleline"><a\s+href="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = titlelineRegex.exec(html)) !== null) {
    const url = match[1];
    const title = match[2].replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&#x2F;/g, '/').trim();

    if (title.length >= 8) {
      results.push({
        id: generateId(),
        title,
        summary: '',
        content: '',
        url,
        source: 'Hacker News',
        sourceUrl: url,
        publishedAt: new Date().toISOString(),
        crawledAt: new Date().toISOString(),
        tags: ['hacker-news'],
      });
    }
  }

  return results;
}

/**
 * 解析通用新闻页面
 */
async function parseGeneric(html: string, baseUrl: string): Promise<NewsArticle[]> {
  const links = extractLinksFromHTML(html, baseUrl);

  return links.map((l) => ({
    id: generateId(),
    title: l.title,
    summary: cleanHtml(l.title),
    content: '',
    url: l.href,
    source: new URL(baseUrl).hostname.replace('www.', ''),
    sourceUrl: l.href,
    publishedAt: new Date().toISOString(),
    crawledAt: new Date().toISOString(),
    tags: [new URL(baseUrl).hostname],
  }));
}

/**
 * 从单个源抓取新闻
 */
export async function fetchFromSource(sourceUrl: string): Promise<NewsArticle[]> {
  const html = await fetchPage(sourceUrl);
  if (!html) return [];

  if (sourceUrl.includes('news.ycombinator')) return parseHackerNews(html);
  if (sourceUrl.includes('techcrunch')) {
    // TechCrunch: 只取 /article/ 链接
    const results: NewsArticle[] = [];
    const seen = new Set<string>();
    const linkRegex = /<a\s+href="(\/article\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
    let match;

    while ((match = linkRegex.exec(html)) !== null) {
      const url = `https://techcrunch.com${match[1]}`;
      const title = match[2].trim();
      if (title.length >= 8 && !seen.has(url)) {
        seen.add(url);
        results.push({
          id: generateId(),
          title,
          summary: cleanHtml(title),
          content: '',
          url,
          source: 'TechCrunch',
          sourceUrl: url,
          publishedAt: new Date().toISOString(),
          crawledAt: new Date().toISOString(),
          tags: ['techcrunch', 'ai'],
        });
      }
    }
    return results;
  }

  return parseGeneric(html, sourceUrl);
}

/**
 * 从所有源批量抓取 + 翻译
 */
export async function fetchAllNews(): Promise<NewsArticle[]> {
  const urls = [
    'https://news.ycombinator.com/',
    'https://techcrunch.com/category/artificial-intelligence/',
    'https://www.theverge.com/ai-artificial-intelligence',
    'https://venturebeat.com/category/ai/',
    'https://arstechnica.com/ai/',
    'https://www.technologyreview.com/topic/artificial-intelligence/',
  ];

  console.log('[Crawler] 开始抓取...');
  const start = Date.now();

  const results = await Promise.all(urls.map(fetchFromSource));
  let allArticles = results.flat();

  const seen = new Map<string, NewsArticle>();
  for (const a of allArticles) {
    if (!seen.has(a.url)) seen.set(a.url, a);
  }
  let articles = [...seen.values()];

  articles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  // 只翻译前 10 条
  const TRANSLATE_LIMIT = 10;
  const translated = await Promise.all(
    articles.slice(0, TRANSLATE_LIMIT).map(async (article) => {
      try {
        const titleZh = await translateText(article.title, '中文');
        let summaryZh: string | undefined;
        if (article.summary && article.summary.length > 5) {
          summaryZh = await translateText(article.summary, '中文');
        }
        return { ...article, titleZh, summaryZh };
      } catch {
        return article;
      }
    })
  );

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[Crawler] 完成 ${articles.length} 条，耗时 ${elapsed}s`);
  return [...translated, ...articles.slice(TRANSLATE_LIMIT)];
}
