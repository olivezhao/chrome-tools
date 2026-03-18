// B站AI摘要 - SidePanel 业务核心
import { getCurrentTask, onTaskChanged, getSettings } from '../lib/storage.js';
import { getVideoInfo, getSubtitles } from '../lib/bilibili-api.js';
import { buildPrompt } from '../lib/prompt-builder.js';
import { generateSummary } from '../lib/ai-provider.js';
import { formatNumber } from '../lib/utils.js';

// 状态管理
let lastTaskId = null;
let currentAbortController = null;

// DOM 元素
const stateEmpty = document.getElementById('state-empty');
const stateLoading = document.getElementById('state-loading');
const stateResult = document.getElementById('state-result');
const stateError = document.getElementById('state-error');
const loadingText = document.getElementById('loading-text');
const btnSettings = document.getElementById('btn-settings');

// 视频卡片元素
const videoCover = document.getElementById('video-cover');
const videoTitle = document.getElementById('video-title');
const videoOwner = document.getElementById('video-owner');
const videoViews = document.getElementById('video-views');
const videoLikes = document.getElementById('video-likes');
const noSubtitleTip = document.getElementById('no-subtitle-tip');
const summaryContent = document.getElementById('summary-content');

// 错误元素
const errorMessage = document.getElementById('error-message');
const btnErrorAction = document.getElementById('btn-error-action');

/**
 * 切换显示状态
 */
function showState(state) {
  stateEmpty.style.display = state === 'empty' ? '' : 'none';
  stateLoading.style.display = state === 'loading' ? '' : 'none';
  stateResult.style.display = state === 'result' ? '' : 'none';
  stateError.style.display = state === 'error' ? '' : 'none';
}

/**
 * 显示错误
 */
function showError(msg, actionText, actionHandler) {
  showState('error');
  errorMessage.textContent = msg;
  if (actionText && actionHandler) {
    btnErrorAction.textContent = actionText;
    btnErrorAction.style.display = '';
    btnErrorAction.onclick = actionHandler;
  } else {
    btnErrorAction.style.display = 'none';
  }
}

/**
 * 打开设置页
 */
function openSettings() {
  chrome.runtime.openOptionsPage();
}

/**
 * 渲染视频卡片
 */
function renderVideoCard(info) {
  videoCover.src = info.pic.replace(/^http:/, 'https:');
  videoTitle.textContent = info.title;
  videoOwner.textContent = info.owner.name;
  videoViews.textContent = formatNumber(info.stat.view);
  videoLikes.textContent = formatNumber(info.stat.like);
}

/**
 * 在摘要区域显示内联 loading 指示器
 */
function showSummaryLoading(text) {
  summaryContent.innerHTML = `
    <div class="summary-loading">
      <div class="loading-spinner"></div>
      <span>${text}</span>
    </div>`;
}

/**
 * 安全渲染 Markdown
 */
function renderMarkdown(text) {
  // marked 和 DOMPurify 通过 script 标签在 HTML 中加载为全局变量
  const html = window.marked.parse(text);
  return window.DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li',
      'strong', 'em', 'code', 'pre', 'blockquote', 'br', 'hr', 'a', 'span'],
    ALLOWED_ATTR: ['href', 'target']
  });
}

/**
 * 处理摘要任务
 * @param {object} task
 * @param {boolean} isRetry - 重试时跳过去重检查
 */
async function handleTask(task, isRetry = false) {
  const { bvid, taskId, page } = task;

  // 去重判断（重试时跳过）
  if (!isRetry && taskId === lastTaskId) return;
  lastTaskId = taskId;

  // 取消旧任务
  if (currentAbortController) {
    currentAbortController.abort();
  }
  currentAbortController = new AbortController();
  const signal = currentAbortController.signal;

  // 显示加载状态
  showState('loading');
  loadingText.textContent = '正在获取视频信息...';
  noSubtitleTip.style.display = 'none';
  summaryContent.innerHTML = '';

  try {
    // 1. 获取视频信息
    const videoInfo = await getVideoInfo(bvid, page || 1, signal);
    if (signal.aborted) return;

    // 切换到结果状态，展示视频卡片
    showState('result');
    renderVideoCard(videoInfo);

    // 2. 获取字幕（在 summary-content 中显示内联 loading）
    showSummaryLoading('正在获取字幕...');
    const subtitleResult = await getSubtitles(bvid, videoInfo.cid, videoInfo.aid, videoInfo.pages, signal);
    if (signal.aborted) return;

    if (!subtitleResult.hasSubtitle) {
      noSubtitleTip.style.display = '';
    }

    // 3. 检查 API Key
    const settings = await getSettings();
    if (!settings.apiKey) {
      showError('请先配置AI API密钥', '前往设置', openSettings);
      return;
    }

    // 4. 构造 Prompt
    const messages = buildPrompt(videoInfo, subtitleResult);

    // 5. 流式生成摘要
    showSummaryLoading('正在生成摘要...');
    let fullText = '';

    const generator = generateSummary({
      endpoint: settings.endpoint,
      apiKey: settings.apiKey,
      model: settings.model,
      messages: messages,
      signal: signal
    });

    for await (const chunk of generator) {
      if (signal.aborted) return;
      fullText += chunk;
      summaryContent.innerHTML = renderMarkdown(fullText);
      // 添加光标效果
      const lastEl = summaryContent.lastElementChild;
      if (lastEl) lastEl.classList.add('summary-cursor');
      // 自动滚动到底部
      summaryContent.scrollTop = summaryContent.scrollHeight;
    }

    // 6. 完成：移除光标
    summaryContent.innerHTML = renderMarkdown(fullText);

  } catch (err) {
    if (signal.aborted) return;

    // 分类错误处理
    const msg = err.message || '未知错误';
    if (err.status === 401) {
      showError('API密钥无效，请检查设置', '修改设置', openSettings);
    } else if (err.status === 429) {
      showError('请求频率过高，请稍后再试');
    } else if (err.status === 400) {
      showError('视频内容过长，AI无法处理');
    } else if (err.code === 'TIMEOUT') {
      showError('AI服务响应超时，请重试');
    } else if (err.code === 'NETWORK') {
      showError('网络连接失败，请检查网络');
    } else if (err.code === 'BILI_API' && (err.biliCode === -403 || err.biliCode === -352 || err.biliCode === -412)) {
      showError('触发B站风控策略，请刷新B站页面后重试', '重试', () => handleTask(task, true));
    } else if (err.code === 'BILI_API') {
      showError(`获取视频信息失败: ${msg}`, '重试', () => handleTask(task, true));
    } else {
      showError(msg);
    }
  }
}

// 事件绑定
btnSettings.addEventListener('click', openSettings);

// 监听任务变化
onTaskChanged((task) => {
  handleTask(task);
});

// 面板打开时立即读取一次当前任务
getCurrentTask().then((task) => {
  if (task) {
    handleTask(task);
  }
});
