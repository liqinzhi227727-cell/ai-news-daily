import type { NextRequest } from 'next/server';

// 翻译服务
export async function translateText(text: string, _targetLang: string): Promise<string> {
  const provider = process.env.TRANSLATION_PROVIDER ?? 'mock';
  if (provider === 'mock') return text;
  try {
    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: `Translate to ${_targetLang}` }, { role: 'user', content: text }], max_tokens: 500 }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return text;
      return (await res.json()).choices?.[0]?.message?.content?.trim() ?? text;
    }
  } catch { return text; }
  return text;
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = decodeURIComponent(slug);

  if (!url) {
    return Response.json({ success: false, error: '缺少 URL 参数' }, { status: 400 });
  }

  try {
    // 直接获取页面内容
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return Response.json({ success: false, error: `页面访问失败: ${response.status}` }, { status: response.status });
    }

    const htmlContent = await response.text();

    // 纯正则提取 — 不需要 jsdom
    const titleMatch = htmlContent.match(/<title[^>]*>([^<]+)<\/title>/i);
    const h1Match = htmlContent.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    const title = titleMatch?.[1]?.trim() || h1Match?.[1]?.trim() || '无标题';

    // 尝试提取正文
    const bodySelectors = ['<article', '<main', '<div class="article-body"', '<div class="post-content"', '<div class="entry-content"', '<div class="post-body"'];
    let content = '';
    for (const selector of bodySelectors) {
      const openMatch = htmlContent.indexOf(selector);
      if (openMatch !== -1) {
        // 找到标签后提取到下一个同级标签
        const tagStart = openMatch + selector.length;
        let depth = 1;
        let pos = tagStart;
        const tagName = selector.match(/<(div|article|main)\b/i)?.[1] ?? 'div';

        while (pos < htmlContent.length && depth > 0) {
          const closeTag = htmlContent.lastIndexOf(`</${tagName}`, pos);
          if (closeTag === -1 || closeTag < tagStart) break;

          // 验证这个闭合标签在正确层级
          const between = htmlContent.substring(tagStart, closeTag);
          const openCount = (between.match(new RegExp(`<${tagName}[^>]*>`, 'gi')) || []).length;
          const closeCount = (between.match(new RegExp(`</${tagName}`, 'gi')) || []).length;

          if (openCount === closeCount) {
            const section = htmlContent.substring(tagStart, closeTag);
            const text = section.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (text.length > 200) {
              content = text;
              depth = 0;
            }
          }
          pos = closeTag + 1;
        }
        if (content) break;
      }
    }

    // fallback
    if (!content) {
      const bodyStart = htmlContent.indexOf('<body');
      if (bodyStart !== -1) {
        const bodyContent = htmlContent.substring(bodyStart);
        content = bodyContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000);
      } else {
        content = htmlContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000);
      }
    }

    // 提取图片
    const imgRegex = /<img[^>]+src="([^"]+)"[^>]*>/gi;
    const images: string[] = [];
    let imgMatch;
    while ((imgMatch = imgRegex.exec(htmlContent)) && images.length < 10) {
      images.push(imgMatch[1]);
    }

    // 翻译
    const [titleZh, contentZh] = await Promise.all([
      translateText(title, '中文'),
      translateText(content.slice(0, 5000), '中文'),
    ]);

    return Response.json({
      success: true,
      title: title.trim(),
      titleZh,
      content: content.slice(0, 5000),
      contentZh,
      images,
      originalUrl: url,
    });
  } catch (error) {
    console.error('[Detail] 获取失败:', error);
    return Response.json({ success: false, error: '获取详情失败', digest: String(error) }, { status: 500 });
  }
}
