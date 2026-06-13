'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

interface DetailData {
  success: boolean;
  title: string;
  titleZh?: string;
  content: string;
  contentZh?: string;
  images: string[];
  originalUrl: string;
}

export default function NewsDetail() {
  const params = useParams();
  const router = useRouter();
  const url = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showZh, setShowZh] = useState(false);
  const [showFull, setShowFull] = useState(false);

  useEffect(() => {
    if (!url) return;

    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/news/${url}`);
        const result: DetailData = await res.json();

        if (result.success) {
          setData(result);
        } else {
          setError('无法加载详情内容');
        }
      } catch {
        setError('加载失败');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [url]);

  const handleOriginalLink = () => {
    if (data?.originalUrl) {
      window.open(data.originalUrl, '_blank');
    }
  };

  const displayTitle = showZh && data?.titleZh ? data.titleZh : data?.title;
  const displayContent = showZh && data?.contentZh ? data.contentZh : data?.content;

  return (
    <div className="min-h-screen bg-gray-50/80">
      {/* 顶部栏 */}
      <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-gray-200/60">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <button
              onClick={() => router.push('/')}
              className="flex items-center gap-2 text-gray-500 hover:text-gray-700 transition-colors text-sm"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              返回
            </button>
            <div className="flex items-center gap-2">
              {data?.titleZh !== undefined && (
                <button
                  onClick={() => setShowZh((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    showZh
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-gray-100 text-gray-500 border border-transparent hover:bg-gray-200'
                  }`}
                >
                  {showZh ? '🇨🇳 中文' : '🌐 Original'}
                </button>
              )}
              {data && (
                <a
                  href={data.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-medium hover:bg-indigo-100 transition-colors"
                >
                  原文 →
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 内容区 */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading && (
          <div className="flex flex-col items-center justify-center py-32 text-gray-400">
            <div className="relative w-10 h-10 mb-4">
              <div className="absolute inset-0 rounded-full border-2 border-gray-200" />
              <div className="absolute inset-0 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            </div>
            <p className="text-sm font-medium">正在获取详细内容...</p>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center mt-8">
            <svg className="w-8 h-8 mx-auto text-red-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <p className="text-red-600 text-sm">{error}</p>
            <button
              onClick={() => router.push('/')}
              className="mt-3 text-indigo-600 text-sm hover:underline"
            >
              返回资讯列表
            </button>
          </div>
        )}

        {data && (
          <article className="bg-white rounded-2xl border border-gray-100 shadow-sm shadow-gray-100/50 overflow-hidden">
            {/* 标签 */}
            <div className="px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 text-xs font-medium">
                  AI 资讯
                </span>
                <span className="text-xs text-gray-400">
                  {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              </div>
            </div>

            {/* 标题 */}
            <div className="px-6 pt-6 pb-4">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 leading-tight">
                {displayTitle}
              </h1>
            </div>

            {/* 原文链接行 */}
            <div className="px-6 pb-6">
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <a
                  href={data.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-500 hover:text-indigo-700 hover:underline truncate max-w-md"
                >
                  {data.originalUrl}
                </a>
              </div>
            </div>

            {/* 正文 */}
            <div className="px-6 pb-6">
              <div
                className={`prose prose-sm sm:prose prose-gray max-w-none text-gray-700 leading-relaxed ${
                  showFull ? '' : 'line-clamp-8'
                }`}
              >
                {displayContent}
              </div>
              {displayContent && displayContent.length > 500 && !showFull && (
                <button
                  onClick={() => setShowFull(true)}
                  className="mt-3 text-sm text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1"
                >
                  阅读全文
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              )}
              {showFull && (
                <button
                  onClick={() => setShowFull(false)}
                  className="mt-3 text-sm text-gray-500 hover:text-gray-700 font-medium"
                >
                  收起
                </button>
              )}
            </div>

            {/* 图片 */}
            {data.images.length > 0 && (
              <div className="px-6 pb-6">
                <div className="border-t border-gray-100 pt-6">
                  <h3 className="text-sm font-medium text-gray-500 mb-4">相关图片</h3>
                  <div className="grid gap-3">
                    {data.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt=""
                        className="rounded-xl max-h-80 object-contain bg-gray-50 w-full"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 底部操作栏 */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
              <button
                onClick={() => router.push('/')}
                className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
              >
                ← 返回资讯列表
              </button>
              <button
                onClick={handleOriginalLink}
                className="text-sm text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
              >
                访问原文 →
              </button>
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
