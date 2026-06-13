/**
 * 轻量翻译模块 — 支持多种后端
 *
 * 默认使用模拟翻译（直接返回原文），生产环境可通过环境变量切换真实 API。
 *
 * 环境变量:
 *   TRANSLATION_PROVIDER=mock | openai | anthropic
 *   OPENAI_API_KEY=sk-xxx       (当 provider=openai)
 *   ANTHROPIC_API_KEY=sk-ant-xxx (当 provider=anthropic)
 */

export async function translateText(
  text: string,
  targetLang: string = '中文'
): Promise<string> {
  if (!text || text.trim().length === 0) return text;

  const provider = process.env.TRANSLATION_PROVIDER ?? 'mock';

  switch (provider) {
    case 'openai': {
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
              content: `You are a professional translator. Translate the given text to ${targetLang}. ONLY output the translation, nothing else. If the text is already in ${targetLang}, return it unchanged.`,
            },
            { role: 'user', content: text },
          ],
          max_tokens: 2000,
          temperature: 0.3,
        }),
      });
      if (!res.ok) return text; // 降级
      const json = await res.json();
      return json.choices?.[0]?.message?.content?.trim() ?? text;
    }

    case 'anthropic': {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY ?? '',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-5-20250514',
          max_tokens: 2000,
          messages: [
            {
              role: 'user',
              content: `Translate the following text to ${targetLang}. ONLY output the translation, nothing else.\n\n${text}`,
            },
          ],
        }),
      });
      if (!res.ok) return text; // 降级
      const json = await res.json();
      return json.content?.[0]?.text?.trim() ?? text;
    }

    default:
      // mock — 返回原文，不做翻译
      return text;
  }
}

/**
 * 批量翻译文章列表
 */
export async function translateArticles(
  articles: Array<{ title: string; summary?: string; content?: string }>,
  targetLang: string = '中文'
): Promise<
  Array<{
    title: string;
    summary?: string;
    content?: string;
    translated: boolean;
  }>
> {
  const results = [];
  for (const article of articles) {
    const translated: typeof article & { translated: boolean } = {
      translated: false,
      ...article,
    };

    if (article.title) {
      try {
        translated.title = await translateText(article.title, targetLang);
        translated.translated = true;
      } catch {
        // 翻译失败，保留原文
      }
    }
    if (article.summary) {
      try {
        translated.summary = await translateText(article.summary, targetLang);
        translated.translated = true;
      } catch {
        // 忽略
      }
    }
    if (article.content) {
      try {
        translated.content = await translateText(article.content, targetLang);
        translated.translated = true;
      } catch {
        // 忽略
      }
    }

    results.push(translated);
  }
  return results;
}
