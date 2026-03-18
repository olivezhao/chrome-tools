// B站AI摘要 - Content Script（页面感知层）

(function () {
  const BUTTON_ID = 'bili-ai-summary-btn';

  // 候选注入位置选择器（按优先级排列）
  const TOOLBAR_SELECTORS = [
    '.video-toolbar-left-main',
    '.video-toolbar-left',
    '#arc_toolbar_report',
    '.video-toolbar'
  ];

  /**
   * 从当前 URL 提取 BV 号
   */
  function extractBvid() {
    const match = location.href.match(/\/video\/(BV\w+)/);
    return match ? match[1] : null;
  }

  /**
   * 从当前 URL 提取分P号
   */
  function extractPage() {
    const match = location.href.match(/[?&]p=(\d+)/);
    return match ? parseInt(match[1], 10) : 1;
  }

  /**
   * 移除已有的按钮
   */
  function removeButton() {
    const existing = document.getElementById(BUTTON_ID);
    if (existing) {
      existing.remove();
    }
  }

  /**
   * 创建"AI摘要"按钮元素
   */
  function createButton() {
    const btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.className = 'bili-ai-summary-btn';
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
        <rect x="9" y="3" width="6" height="4" rx="1"/>
        <path d="M9 12h6M9 16h4"/>
      </svg>
      <span>AI摘要</span>
    `;
    return btn;
  }

  /**
   * 找到注入位置并插入按钮
   */
  function injectButton() {
    // 幂等检查：已存在则不重复注入
    if (document.getElementById(BUTTON_ID)) {
      return;
    }

    const bvid = extractBvid();
    if (!bvid) return;

    const btn = createButton();

    btn.addEventListener('click', () => {
      if (btn.classList.contains('loading')) return;
      btn.classList.add('loading');
      btn.querySelector('span').textContent = '加载中...';

      chrome.runtime.sendMessage(
        { action: 'SUMMARIZE', bvid: bvid, page: extractPage() },
        () => {
          // 恢复按钮状态
          setTimeout(() => {
            btn.classList.remove('loading');
            btn.querySelector('span').textContent = 'AI摘要';
          }, 1500);
        }
      );
    });

    // 尝试多个候选选择器
    for (const selector of TOOLBAR_SELECTORS) {
      const toolbar = document.querySelector(selector);
      if (toolbar) {
        toolbar.appendChild(btn);
        return;
      }
    }

    // 所有选择器都没找到 → 浮动按钮 fallback
    btn.classList.add('bili-ai-summary-btn--floating');
    document.body.appendChild(btn);
  }

  /**
   * 延迟注入（等待 B站 DOM 渲染完成）
   */
  function tryInject() {
    // 尝试多次注入，因为 B站 DOM 可能延迟渲染
    let attempts = 0;
    const maxAttempts = 10;
    const interval = setInterval(() => {
      attempts++;
      const bvid = extractBvid();
      if (!bvid) {
        clearInterval(interval);
        return;
      }
      // 检查工具栏是否已渲染
      const toolbarExists = TOOLBAR_SELECTORS.some(s => document.querySelector(s));
      if (toolbarExists || attempts >= maxAttempts) {
        clearInterval(interval);
        injectButton();
      }
    }, 500);
  }

  // 监听 Service Worker 的路由变化通知
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'URL_CHANGED') {
      removeButton();
      // 延迟重新注入，等待新页面 DOM 渲染
      setTimeout(tryInject, 800);
    }
  });

  // 初始加载时注入
  tryInject();
})();
