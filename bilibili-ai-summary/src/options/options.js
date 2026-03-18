// B站AI摘要 - 设置页逻辑
import { getSettings, saveSettings } from '../lib/storage.js';

// 预设提供商配置
const PROVIDER_PRESETS = {
  deepseek: {
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    hint: '推荐使用 deepseek-chat 或 deepseek-reasoner'
  },
  qwen: {
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen-plus',
    hint: '推荐使用 qwen-plus、qwen-turbo 或 qwen-max'
  },
  openai: {
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    hint: '推荐使用 gpt-4o-mini 或 gpt-4o'
  },
  custom: {
    endpoint: '',
    model: '',
    hint: '填写任意 OpenAI 兼容的 API 端点和模型'
  }
};

// DOM 元素
const providerSelect = document.getElementById('provider');
const endpointInput = document.getElementById('endpoint');
const modelInput = document.getElementById('model');
const apiKeyInput = document.getElementById('apiKey');
const endpointHint = document.getElementById('endpoint-hint');
const modelHint = document.getElementById('model-hint');
const btnToggleKey = document.getElementById('btn-toggle-key');
const iconEye = document.getElementById('icon-eye');
const iconEyeOff = document.getElementById('icon-eye-off');
const btnSave = document.getElementById('btn-save');
const saveStatus = document.getElementById('save-status');

/**
 * 根据选择的提供商更新表单
 */
function onProviderChange() {
  const provider = providerSelect.value;
  const preset = PROVIDER_PRESETS[provider];

  if (provider === 'custom') {
    endpointInput.readOnly = false;
    endpointInput.value = endpointInput.value || '';
    endpointHint.textContent = preset.hint;
  } else {
    endpointInput.readOnly = true;
    endpointInput.value = preset.endpoint;
    endpointHint.textContent = '预设端点，切换到「自定义」可修改';
  }

  // 模型输入框始终可编辑，但预设时填充默认值
  if (!modelInput.dataset.userEdited || provider !== 'custom') {
    modelInput.value = preset.model;
  }
  modelHint.textContent = preset.hint;
}

/**
 * 加载已保存的设置
 */
async function loadSettings() {
  const settings = await getSettings();

  providerSelect.value = settings.provider || 'deepseek';
  apiKeyInput.value = settings.apiKey || '';

  // 先触发 provider change 填充默认值
  onProviderChange();

  // 如果有自定义的 endpoint/model，覆盖默认值
  if (settings.endpoint) {
    endpointInput.value = settings.endpoint;
  }
  if (settings.model) {
    modelInput.value = settings.model;
  }
}

/**
 * 为自定义端点请求 host 权限
 * @param {string} endpoint - API endpoint URL
 * @returns {Promise<boolean>} 是否获得权限
 */
async function requestEndpointPermission(endpoint) {
  try {
    const url = new URL(endpoint);
    const origin = `${url.protocol}//${url.host}/*`;
    const granted = await chrome.permissions.request({ origins: [origin] });
    return granted;
  } catch {
    return false;
  }
}

/**
 * 保存设置
 */
async function handleSave() {
  const settings = {
    provider: providerSelect.value,
    endpoint: endpointInput.value.trim(),
    model: modelInput.value.trim(),
    apiKey: apiKeyInput.value.trim()
  };

  if (!settings.endpoint) {
    showSaveStatus('请填写 API Endpoint', true);
    return;
  }
  if (!settings.apiKey) {
    showSaveStatus('请填写 API Key', true);
    return;
  }

  try {
    // 自定义端点需要请求 host 权限
    if (settings.provider === 'custom') {
      const granted = await requestEndpointPermission(settings.endpoint);
      if (!granted) {
        showSaveStatus('需要授权访问该 API 端点', true);
        return;
      }
    }

    await saveSettings(settings);
    showSaveStatus('保存成功');
  } catch (err) {
    showSaveStatus('保存失败: ' + err.message, true);
  }
}

/**
 * 显示保存状态
 */
function showSaveStatus(msg, isError = false) {
  saveStatus.textContent = msg;
  saveStatus.className = 'save-status ' + (isError ? 'save-error' : 'save-success');
  setTimeout(() => {
    saveStatus.textContent = '';
    saveStatus.className = 'save-status';
  }, 3000);
}

/**
 * 切换 API Key 显示/隐藏
 */
function toggleKeyVisibility() {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  iconEye.style.display = isPassword ? 'none' : '';
  iconEyeOff.style.display = isPassword ? '' : 'none';
}

// 事件绑定
providerSelect.addEventListener('change', onProviderChange);
btnToggleKey.addEventListener('click', toggleKeyVisibility);
btnSave.addEventListener('click', handleSave);
modelInput.addEventListener('input', () => {
  modelInput.dataset.userEdited = 'true';
});

// 初始化
loadSettings();
