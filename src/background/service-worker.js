// B站AI摘要 - Service Worker (轻量路由)

// 设置 Action 点击行为：点击扩展图标打开 SidePanel
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// a) 接收 Content Script 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'SUMMARIZE' && message.bvid) {
    const tabId = sender.tab?.id;
    if (!tabId) {
      sendResponse({ status: 'error', message: 'No tab id' });
      return;
    }

    // 第一行就调用 sidePanel.open()，不能有前置 await，否则 user gesture 过期
    chrome.sidePanel.open({ tabId }).catch(() => {
      // open 失败时用户可点击扩展图标手动打开
    });

    // 通过 storage.session 传递任务参数给 SidePanel（可靠，无竞态）
    const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    chrome.storage.session.set({
      currentTask: {
        bvid: message.bvid,
        page: message.page || 1,
        taskId: taskId,
        tabId: tabId
      }
    }).catch(err => console.error('Failed to set task:', err));

    sendResponse({ status: 'ok', taskId });
  }
  return true; // 保持消息通道开放
});

// b) webNavigation 监听 → 通知 Content Script 重新注入按钮
chrome.webNavigation.onHistoryStateUpdated.addListener(
  (details) => {
    if (details.url && /bilibili\.com\/video\//.test(details.url)) {
      chrome.tabs.sendMessage(details.tabId, {
        action: 'URL_CHANGED',
        url: details.url
      }).catch(() => {
        // Content script 可能还未注入，忽略错误
      });
    }
  },
  { url: [{ hostSuffix: 'bilibili.com' }] }
);
