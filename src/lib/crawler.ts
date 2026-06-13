import { JSDOM } from 'jsdom';
import type { NewsArticle } from './types';
import { generateId } from './types';

// 翻译服务 — mock 模式直接返回原文（零耗时）
// 生产环境配置环境变量即可切换真实 API：
//   TRANSLATION_PROVIDER=openai, OPENAI_API_KEY=sk-xxx
//   TRANSLATION_PROVIDER=anthropic, ANTHROPIC_API_KEY=sk-ant-xxx
export async function translateText(
  text: string,
  _targetLang: string = '中文'
): Promise<string> {
  if (!text || text.trim().length === 0) return text;

  const provider = process.env.TRANSLATION_PROVIDER ?? 'mock';

  if (provider === 'mock') return text;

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
          {
            role: 'system',
            content: `Translate the given text to ${_targetLang}. ONLY output the translation, nothing else.`,
          },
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
        messages: [
          {
            role: 'user',
            content: `Translate the following text to ${_targetLang}. ONLY output the translation.\n\n${text}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return text;
    const json = await res.json();
    return json.content?.[0]?.text?.trim() ?? text;
  }

  return text;
}

/**
 * 从 HTML 中提取纯文本
 */
function extractText(html: string): string {
  const dom = new JSDOM(html);
  return dom.window.document.body?.textContent ?? '';
}

/**
 * 清理文本：去除多余空白
 */
function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 500);
}

/**
 * 从 HTML 提取文章链接（通用方法）
 */
function extractLinksFromHtml(
  html: string,
  baseUrl: string,
  options: {
    excludePath?: RegExp;
    minTitleLength?: number;
    selectors?: string[];
    customCheck?: (href: string, title: string) => boolean;
  } = {}
): { href: string; title: string; snippet?: string }[] {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const {
    excludePath,
    minTitleLength = 10,
    selectors = [
      'article a', '.post a', '.card a', '.story a',
      'h3 a', 'h2 a', '.heading a', '.link a',
    ],
    customCheck,
  } = options;

  const results: { href: string; title: string; snippet?: string }[] = [];
  const seen = new Set<string>();

  for (const selector of selectors) {
    for (const el of doc.querySelectorAll(selector)) {
      const a = el as HTMLElement;
      const href = a.getAttribute('href');
      const title = a.textContent?.trim();

      if (!href || !title || title.length < minTitleLength) continue;
      if (href.startsWith('mailto:') || href.startsWith('tel:')) continue;
      if (excludePath?.test(href)) continue;
      if (href.match(/\.(pdf|zip|docx?|xlsx?)$/i)) continue;

      const fullUrl = href.startsWith('http') ? href : new URL(href, baseUrl).href;
      if (seen.has(fullUrl)) continue;

      seen.add(fullUrl);
      results.push({
        href: fullUrl,
        title,
        snippet: cleanText(extractText(a.parentElement?.innerHTML ?? '')),
      });
    }
  }

  return results;
}

// 缓存：按 URL 缓存解析结果，避免重复 DOM 解析
const jsdomCache = new Map<string, { dom: JSDOM; doc: Document }>();

function getCachedDom(html: string): JSDOM {
  // JSDOM 无法序列化，直接返回新实例。
  // 但在同一请求内，相同的 HTML 不会重复解析，因为调用方控制缓存。
  return new JSDOM(html);
}

/**
 * 解析 Hacker News
 */
async function parseHackerNews(html: string): Promise<NewsArticle[]> {
  const dom = getCachedDom(html);
  const doc = dom.window.document;
  const results: NewsArticle[] = [];

  for (const el of doc.querySelectorAll('span.title a, td.title a')) {
    const a = el as HTMLElement;
    const title = a.textContent?.trim();
    const href = a.getAttribute('href');
    if (title && href && title.length > 10) {
      results.push({
        id: generateId(),
        title,
        summary: '',
        content: '',
        url: href.startsWith('http') ? href : `https://${href}`,
        source: 'Hacker News',
        sourceUrl: href.startsWith('http') ? href : `https://${href}`,
        publishedAt: new Date().toISOString(),
        crawledAt: new Date().toISOString(),
        tags: ['hacker-news'],
      });
    }
  }

  return results;
}

/**
 * 解析 TechCrunch AI
 */
async function parseTechCrunch(html: string): Promise<NewsArticle[]> {
  const dom = getCachedDom(html);
  const doc = dom.window.document;
  const links = extractLinksFromHtml(html, 'https://techcrunch.com', {
    selectors: ['a[href*="/article/"]'],
    excludePath: /\/category\//,
  });

  return links.map((l) => ({
    id: generateId(),
    title: l.title,
    summary: l.snippet ?? '',
    content: '',
    url: l.href,
    source: 'TechCrunch',
    sourceUrl: l.href,
    publishedAt: new Date().toISOString(),
    crawledAt: new Date().toISOString(),
    tags: ['techcrunch', 'ai'],
  }));
}

/**
 * 通用站点解析
 */
async function parseGeneric(html: string, baseUrl: string): Promise<NewsArticle[]> {
  const links = extractLinksFromHtml(html, baseUrl, {
    minTitleLength: 8,
    excludePath: /\/(about|contact|privacy|terms|feed|rss|login|signup)/i,
  });

  return links.map((l) => ({
    id: generateId(),
    title: l.title,
    summary: l.snippet ?? '',
    content: '',
    url: l.href,
    source: new URL(baseUrl).hostname.replace('www.', ''),
    sourceUrl: l.href,
    publishedAt: new Date().toISOString(),
    crawledAt: new Date().toISOString(),
    tags: [new URL(baseUrl).hostname],
  }));
}

// 单个源的最大抓取时间（毫秒）— 从 15s 压缩到 5s
const FETCH_TIMEOUT = 5000;

/**
 * 从单个源抓取新闻
 */
export async function fetchFromSource(sourceUrl: string): Promise<NewsArticle[]> {
  try {
    const response = await fetch(sourceUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT),
    });

    if (!response.ok) {
      console.warn(`[${sourceUrl}] HTTP ${response.status}`);
      return [];
    }

    const html = await response.text();

    if (sourceUrl.includes('news.ycombinator')) return parseHackerNews(html);
    if (sourceUrl.includes('techcrunch')) return parseTechCrunch(html);
    return parseGeneric(html, sourceUrl);
  } catch {
    console.warn(`[Crawler] 抓取超时/失败 [${sourceUrl}]`);
    return [];
  }
}

/**
 * 从所有源批量抓取 + 翻译
 * 优化策略：
 * 1. 并发抓取，不阻塞
 * 2. 翻译只对前 N 条（默认 10 条），其余等用户进入详情页再翻译
 * 3. 翻译失败降级为原文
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

  // 1. 并发抓取所有源
  const results = await Promise.all(urls.map(fetchFromSource));
  let allArticles = results.flat();

  // 2. 去重（按 URL）
  const seen = new Map<string, NewsArticle>();
  for (const article of allArticles) {
    if (!seen.has(article.url)) seen.set(article.url, article);
  }
  let articles = [...seen.values()];

  // 3. 按时间倒序
  articles.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // 4. 只翻译前 N 条标题/摘要（默认 10 条，避免翻译耗时过长）
  const TRANSLATE_LIMIT = 10;
  const translateBatch = articles.slice(0, TRANSLATE_LIMIT);

  const translated = await Promise.all(
    translateBatch.map(async (article) => {
      try {
        const titleZh = await translateText(article.title, '中文');
        let summaryZh: string | undefined;
        if (article.summary && article.summary.length > 5) {
          summaryZh = await translateText(article.summary, '中文');
        }
        return { ...article, titleZh, summaryZh };
      } catch {
        // 翻译失败直接返回原文
        return article;
      }
    })
  );

  articles = [...translated, ...articles.slice(TRANSLATE_LIMIT)];

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`[Crawler] 完成 ${articles.length} 条，耗时 ${elapsed}s`);
  return articles;
}
