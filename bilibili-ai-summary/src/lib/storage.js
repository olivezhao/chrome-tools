// B站AI摘要 - chrome.storage 封装

const SETTINGS_KEY = 'settings';

const DEFAULT_SETTINGS = {
  provider: 'deepseek',
  endpoint: 'https://api.deepseek.com/v1/chat/completions',
  model: 'deepseek-chat',
  apiKey: ''
};

/**
 * 读取用户设置
 * @returns {Promise<{provider: string, endpoint: string, model: string, apiKey: string}>}
 */
export async function getSettings() {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...result[SETTINGS_KEY] };
}

/**
 * 保存用户设置
 * @param {object} settings
 */
export async function saveSettings(settings) {
  await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

/**
 * 读取当前任务（从 session storage）
 * @returns {Promise<{bvid: string, taskId: string, tabId: number}|null>}
 */
export async function getCurrentTask() {
  const result = await chrome.storage.session.get('currentTask');
  return result.currentTask || null;
}

/**
 * 监听任务变化
 * @param {function} callback
 */
export function onTaskChanged(callback) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'session' && changes.currentTask?.newValue) {
      callback(changes.currentTask.newValue);
    }
  });
}
