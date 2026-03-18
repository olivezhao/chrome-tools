// B站AI摘要 - AI 统一调用 (OpenAI 兼容格式，流式 SSE)

/**
 * 创建带分类的 API 错误
 */
function createApiError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * 流式生成摘要 (async generator)
 * @param {object} options
 * @param {string} options.endpoint - API endpoint
 * @param {string} options.apiKey - API key
 * @param {string} options.model - 模型名称
 * @param {Array} options.messages - 消息数组
 * @param {AbortSignal} options.signal - 取消信号
 * @yields {string} 文本 chunk
 */
export async function* generateSummary({ endpoint, apiKey, model, messages, signal }) {
  // 超时控制：30秒内必须收到第一个 chunk
  let firstChunkReceived = false;
  const timeoutController = new AbortController();
  const timeoutTimer = setTimeout(() => {
    if (!firstChunkReceived) {
      timeoutController.abort();
    }
  }, 30000);

  // 合并外部 signal 和超时 signal
  const combinedController = new AbortController();
  if (signal) {
    signal.addEventListener('abort', () => combinedController.abort(), { once: true });
  }
  timeoutController.signal.addEventListener('abort', () => combinedController.abort(), { once: true });

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        stream: true
      }),
      signal: combinedController.signal
    });

    // HTTP 错误处理
    if (!response.ok) {
      clearTimeout(timeoutTimer);
      throw createApiError(
        `AI服务返回错误: ${response.status}`,
        response.status
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // 按行分割处理
      const lines = buffer.split('\n');
      // 最后一行可能不完整，保留在 buffer 中
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();

        // 跳过空行和非 data 行
        if (!trimmed || !trimmed.startsWith('data:')) {
          continue;
        }

        const data = trimmed.slice(5).trim();

        // 结束标志
        if (data === '[DONE]') {
          clearTimeout(timeoutTimer);
          return;
        }

        // 解析 JSON
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            if (!firstChunkReceived) {
              firstChunkReceived = true;
              clearTimeout(timeoutTimer);
            }
            yield content;
          }
        } catch {
          // JSON 解析失败，跳过该行
          continue;
        }
      }
    }

    // 处理 buffer 中剩余的数据
    if (buffer.trim()) {
      const trimmed = buffer.trim();
      if (trimmed.startsWith('data:')) {
        const data = trimmed.slice(5).trim();
        if (data !== '[DONE]') {
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch {
            // 忽略
          }
        }
      }
    }
  } catch (err) {
    clearTimeout(timeoutTimer);

    if (err.status) throw err; // 已分类的错误直接抛出

    if (err.name === 'AbortError') {
      if (signal?.aborted) throw err; // 外部取消
      if (!firstChunkReceived) {
        const timeoutErr = new Error('AI服务响应超时');
        timeoutErr.code = 'TIMEOUT';
        throw timeoutErr;
      }
      throw err;
    }

    const networkErr = new Error('网络连接失败，请检查网络设置');
    networkErr.code = 'NETWORK';
    throw networkErr;
  } finally {
    clearTimeout(timeoutTimer);
  }
}
