'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';

interface Article {
  id: string;
  title: string;
  titleZh?: string;
  summary: string;
  summaryZh?: string;
  url: string;
  source: string;
  sourceColor?: string;
  publishedAt: string;
  crawledAt: string;
  tags: string[];
  rating?: number; // 0-5
}

interface ApiResponse {
  success: boolean;
  articles: Article[];
  count: number;
  cached: boolean;
  lastUpdated: string;
}

const SOURCE_COLORS: Record<string, string> = {
  'Hacker News': 'from-orange-500 to-amber-500',
  'TechCrunch': 'from-green-500 to-emerald-500',
  'The Verge': 'from-blue-500 to-indigo-500',
  'VentureBeat': 'from-purple-500 to-violet-500',
  'Ars Technica': 'from-cyan-500 to-teal-500',
  'MIT Technology Review': 'from-rose-500 to-pink-500',
};

const SOURCE_BG: Record<string, string> = {
  'Hacker News': 'bg-orange-50 text-orange-700',
  'TechCrunch': 'bg-green-50 text-green-700',
  'The Verge': 'bg-blue-50 text-blue-700',
  'VentureBeat': 'bg-purple-50 text-purple-700',
  'Ars Technica': 'bg-cyan-50 text-cyan-700',
  'MIT Technology Review': 'bg-rose-50 text-rose-700',
};

type SortMode = 'latest' | 'rating' | 'source';

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          className={`w-3 h-3 ${i <= rating ? 'text-amber-400' : 'text-gray-200'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
}

export default function NewsList() {
  const router = useRouter();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cached, setCached] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showZh, setShowZh] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('latest');
  const [sourceFilter, setSourceFilter] = useState<string>('');

  const fetchNews = useCallback(async (refresh = false) => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/news${refresh ? '?refresh=true' : ''}`);
      const data: ApiResponse = await res.json();

      if (data.success) {
        setArticles(data.articles);
        setCached(data.cached);
        setLastUpdated(data.lastUpdated);
      } else {
        setError('获取新闻失败');
      }
    } catch {
      setError('网络错误，请检查连接');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  // 去重来源
  const sources = useMemo(() => [...new Set(articles.map((a) => a.source))], [articles]);

  // 排序 + 筛选
  const sortedArticles = useMemo(() => {
    let result = sourceFilter
      ? articles.filter((a) => a.source === sourceFilter)
      : [...articles];

    switch (sortMode) {
      case 'latest':
        result.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
        break;
      case 'rating':
        result.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        break;
      case 'source':
        result.sort((a, b) => a.source.localeCompare(b.source));
        break;
    }
    return result;
  }, [articles, sourceFilter, sortMode]);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return '刚刚';
    if (mins < 60) return `${mins} 分钟前`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} 小时前`;
    return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  const getSourceStyle = (source: string) => {
    const colorKey = source || '';
    return {
      badge: SOURCE_BG[colorKey] || 'bg-gray-100 text-gray-600',
      gradient: SOURCE_COLORS[colorKey] || 'from-gray-400 to-gray-500',
    };
  };

  return (
    <div className="min-h-screen bg-gray-50/80">
      {/* 顶部渐变背景 */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-20 w-72 h-72 bg-blue-400 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-20 w-96 h-96 bg-purple-400 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
          {/* Logo & Title */}
          <div className="flex items-start justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-white tracking-tight">
                <span className="inline-block mr-2">⚡</span>
                AI 每日资讯
              </h1>
              <p className="text-sm text-slate-300 mt-2">
                每天自动聚合全网 AI 领域最新动态
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowZh((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200 ${
                  showZh
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                    : 'bg-white/10 text-slate-300 border border-white/10 hover:bg-white/20'
                }`}
              >
                {showZh ? '🇨🇳 中文视图' : '🌐 Original'}
              </button>
              <button
                onClick={() => setRefreshing(true)}
                disabled={refreshing}
                className="px-4 py-2 bg-white/10 text-white rounded-xl text-xs font-medium border border-white/10 hover:bg-white/20 transition-all duration-200 disabled:opacity-50 flex items-center gap-1.5"
              >
                <svg className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {refreshing ? '刷新中...' : '刷新'}
              </button>
            </div>
          </div>

          {/* 状态行 */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${cached ? 'bg-amber-400' : 'bg-emerald-400'}`} />
              {cached ? '缓存更新' : '实时抓取'}
            </span>
            <span>·</span>
            <span>最近更新 {lastUpdated ? new Date(lastUpdated).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
            <span>·</span>
            <span>{articles.length} 条资讯</span>
          </div>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-xl border-b border-gray-200/60">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* 排序按钮 */}
          <div className="flex items-center gap-1 py-3">
            {[
              { key: 'latest' as SortMode, label: '🕐 最新', icon: '🕐' },
              { key: 'rating' as SortMode, label: '⭐ 高评', icon: '⭐' },
              { key: 'source' as SortMode, label: '📁 来源', icon: '📁' },
            ].map((btn) => (
              <button
                key={btn.key}
                onClick={() => setSortMode(btn.key)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                  sortMode === btn.key
                    ? 'bg-indigo-50 text-indigo-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* 来源筛选 */}
          {sources.length > 1 && (
            <div className="flex gap-1.5 pb-3 overflow-x-auto scrollbar-thin">
              <button
                onClick={() => setSourceFilter('')}
                className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition-all duration-200 ${
                  sourceFilter === ''
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                全部
              </button>
              {sources.map((s) => {
                const colors = getSourceStyle(s);
                return (
                  <button
                    key={s}
                    onClick={() => setSourceFilter(s)}
                    className={`px-3 py-1 rounded-full text-xs whitespace-nowrap transition-all duration-200 ${
                      sourceFilter === s
                        ? `${colors.badge} shadow-sm ring-1 ring-current/20`
                        : `${colors.badge} bg-opacity-50 hover:bg-opacity-100`
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 内容区 */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <div className="relative w-10 h-10 mb-4">
              <div className="absolute inset-0 rounded-full border-2 border-gray-200" />
              <div className="absolute inset-0 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            </div>
            <p className="text-sm font-medium">正在聚合最新资讯...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center">
            <svg className="w-8 h-8 mx-auto text-red-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {!loading && !error && sortedArticles.length === 0 && (
          <div className="text-center py-24 text-gray-400">
            <p className="text-lg mb-2">暂无资讯</p>
            <p className="text-sm">点击顶部刷新按钮获取最新内容</p>
          </div>
        )}

        {/* 新闻卡片列表 */}
        <div className="space-y-2">
          {sortedArticles.map((article, idx) => {
            const displayTitle = showZh && article.titleZh ? article.titleZh : article.title;
            const displaySummary = showZh && article.summaryZh ? article.summaryZh : article.summary;
            const colors = getSourceStyle(article.source);
            const hasZh = article.titleZh || article.summaryZh;

            return (
              <div
                key={article.id}
                onClick={() => router.push(`/news/${encodeURIComponent(article.url)}`)}
                className="group relative bg-white rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-lg hover:shadow-gray-100/50 transition-all duration-300 cursor-pointer overflow-hidden"
                style={{ animationDelay: `${idx * 30}ms` }}
              >
                {/* 左侧色条 */}
                <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${colors.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

                <div className="pl-4 pr-4 sm:pr-6 py-4 sm:py-5">
                  <div className="flex items-start gap-3">
                    {/* 序号 */}
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-50 text-gray-400 text-xs font-medium flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors duration-300 mt-0.5">
                      {idx + 1}
                    </span>

                    <div className="flex-1 min-w-0">
                      {/* 标题行 */}
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[15px] font-medium text-gray-900 group-hover:text-indigo-700 leading-relaxed transition-colors duration-200 line-clamp-2">
                          {displayTitle}
                        </h3>
                        <span className="flex-shrink-0 text-gray-300 group-hover:text-indigo-500 transition-colors duration-200 mt-1">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      </div>

                      {/* 摘要 */}
                      {displaySummary && (
                        <p className="text-sm text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">
                          {displaySummary}
                        </p>
                      )}

                      {/* 元信息 */}
                      <div className="flex items-center gap-2.5 mt-2.5 flex-wrap">
                        {/* 来源徽标 */}
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${colors.badge}`}>
                          {article.source}
                        </span>

                        {/* 翻译标记 */}
                        {hasZh && (
                          <span className={`text-[11px] px-1.5 py-0.5 rounded ${showZh ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                            {showZh ? '已译' : '可译'}
                          </span>
                        )}

                        {/* 时间 */}
                        <span className="text-[11px] text-gray-400">
                          {formatDate(article.publishedAt)}
                        </span>

                        {/* 评分 */}
                        {article.rating && article.rating > 0 && (
                          <Stars rating={article.rating} />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 底部 */}
        <div className="mt-10 pb-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full border border-gray-200 text-xs text-gray-400">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            共 {sortedArticles.length} 条 · 每 10 分钟自动缓存 · 点击卡片查看详情
          </div>
        </div>
      </div>
    </div>
  );
}
