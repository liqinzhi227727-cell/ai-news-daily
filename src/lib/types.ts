// 新闻数据源定义
export interface NewsArticle {
  id: string;
  title: string;
  titleZh?: string; // 中文翻译标题
  summary: string;
  summaryZh?: string; // 中文翻译摘要
  content: string; // 二级跳转详情页内容
  contentZh?: string; // 中文翻译正文
  url: string;
  source: string;
  sourceUrl: string;
  imageUrl?: string;
  publishedAt: string;
  crawledAt: string;
  tags: string[];
}

// 新闻源配置
export interface NewsSource {
  name: string;
  url: string;
  type: 'rss' | 'html';
  parser: (html: string, baseUrl: string) => Promise<NewsArticle[]>;
}

// 所有新闻源
export const NEWS_SOURCES = [
  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    type: 'html' as const,
  },
  {
    name: 'TechCrunch AI',
    url: 'https://techcrunch.com/category/artificial-intelligence/',
    type: 'html' as const,
  },
  {
    name: 'The Verge AI',
    url: 'https://www.theverge.com/ai-artificial-intelligence',
    type: 'html' as const,
  },
  {
    name: 'VentureBeat AI',
    url: 'https://venturebeat.com/category/ai/',
    type: 'html' as const,
  },
  {
    name: 'Ars Technica AI',
    url: 'https://arstechnica.com/ai/',
    type: 'html' as const,
  },
  {
    name: 'MIT Tech Review AI',
    url: 'https://www.technologyreview.com/topic/artificial-intelligence/',
    type: 'html' as const,
  },
] as const;

// 生成唯一 ID
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
