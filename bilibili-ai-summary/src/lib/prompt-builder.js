// B站AI摘要 - Prompt 构造 + Token 截断

const MAX_SUBTITLE_CHARS = 8000; // 约 12000 tokens

const SYSTEM_PROMPT = `你是一个专业的视频内容分析助手。请根据提供的视频信息和字幕内容，生成结构化的内容摘要。

请严格按以下格式输出：

## 核心结论
（一句话概括视频主题）

## 主要内容
（分点列出3-5个关键要点）

## 关键细节
（补充重要的细节信息）

## 一句话总结
（用一句话总结整个视频）`;

const SYSTEM_PROMPT_NO_SUBTITLE = `你是一个专业的视频内容分析助手。当前视频没有字幕数据，请仅基于视频标题和简介等有限信息，生成一个简短的内容摘要。

请严格按以下格式输出：

## 核心结论
（根据标题和简介推测视频主题）

## 可能涉及的内容
（根据有限信息推测视频可能讨论的要点）

## 一句话总结
（用一句话概括）

注意：此摘要基于有限信息生成，仅供参考。`;

/**
 * 截断字幕文本
 */
function truncateSubtitle(text) {
  if (text.length <= MAX_SUBTITLE_CHARS) {
    return text;
  }
  return text.slice(0, MAX_SUBTITLE_CHARS) + '\n\n[注: 字幕过长已截断，以上为前半部分内容]';
}

/**
 * 构造 AI Prompt
 * @param {object} videoInfo - 视频信息
 * @param {object} subtitleResult - 字幕结果 { hasSubtitle, text, lan }
 * @returns {Array<{role: string, content: string}>} messages
 */
export function buildPrompt(videoInfo, subtitleResult) {
  const hasSubtitle = subtitleResult.hasSubtitle && subtitleResult.text;

  const systemPrompt = hasSubtitle ? SYSTEM_PROMPT : SYSTEM_PROMPT_NO_SUBTITLE;

  let userContent = `视频标题: ${videoInfo.title}\n`;
  userContent += `UP主: ${videoInfo.owner.name}\n`;

  if (videoInfo.desc) {
    userContent += `视频简介: ${videoInfo.desc}\n`;
  }

  if (hasSubtitle) {
    const truncated = truncateSubtitle(subtitleResult.text);
    userContent += `\n字幕内容:\n${truncated}`;
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent }
  ];
}
