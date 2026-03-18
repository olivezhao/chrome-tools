// B站AI摘要 - B站API封装

// B站 API 请求需要携带的头信息，防止风控 412
const BILI_HEADERS = {
  'Referer': 'https://www.bilibili.com',
  'Origin': 'https://www.bilibili.com'
};

// ========== wbi 签名相关 ==========

// wbi 混淆密钥索引表（固定值）
const MIXIN_KEY_ENC_TAB = [
  46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,
  33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,
  26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,
  20,34,44,52
];

// wbi 密钥缓存（30 分钟有效期）
let cachedWbiKeys = null;
let wbiKeysExpireAt = 0;

/**
 * 紧凑型 MD5 实现（RFC 1321）
 * B站 wbi 签名要求使用 MD5，Web Crypto API 不支持 MD5
 */
function md5(string) {
  const bytes = new TextEncoder().encode(string);

  // 每轮的位移量
  const S = [
    7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
    5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
    4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
    6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21
  ];

  // 预计算的 sin 常量表
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(2 ** 32 * Math.abs(Math.sin(i + 1)));
  }

  // 填充消息
  const bitLen = bytes.length * 8;
  const padLen = (bytes.length % 64 < 56)
    ? (56 - bytes.length % 64)
    : (120 - bytes.length % 64);
  const padded = new Uint8Array(bytes.length + padLen + 8);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, bitLen & 0xFFFFFFFF, true);
  dv.setUint32(padded.length - 4, Math.floor(bitLen / 2 ** 32), true);

  // 初始哈希值
  let a0 = 0x67452301, b0 = 0xEFCDAB89, c0 = 0x98BADCFE, d0 = 0x10325476;

  // 处理每个 512-bit 块
  for (let offset = 0; offset < padded.length; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = dv.getUint32(offset + j * 4, true);
    }

    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16)      { F = (B & C) | (~B & D);       g = i; }
      else if (i < 32) { F = (D & B) | (~D & C);       g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D;                 g = (3 * i + 5) % 16; }
      else              { F = C ^ (B | ~D);              g = (7 * i) % 16; }

      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  // 转为小端序 hex 字符串
  const toHex = n => Array.from(new Uint8Array(new Uint32Array([n]).buffer))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  return toHex(a0) + toHex(b0) + toHex(c0) + toHex(d0);
}

/**
 * 从原始密钥中按混淆表生成 mixin key
 */
function getMixinKey(orig) {
  return MIXIN_KEY_ENC_TAB.map(i => orig[i]).join('').slice(0, 32);
}

/**
 * 从 nav 接口获取 wbi 密钥（带缓存）
 */
async function getWbiKeys(signal) {
  if (cachedWbiKeys && Date.now() < wbiKeysExpireAt) {
    return cachedWbiKeys;
  }

  const response = await fetchWithTimeout(
    'https://api.bilibili.com/x/web-interface/nav',
    { signal }
  );
  const json = await response.json();

  const imgUrl = json.data?.wbi_img?.img_url || '';
  const subUrl = json.data?.wbi_img?.sub_url || '';

  // 从 URL 中提取 key（文件名去掉扩展名）
  const imgKey = imgUrl.split('/').pop().split('.')[0];
  const subKey = subUrl.split('/').pop().split('.')[0];

  cachedWbiKeys = { imgKey, subKey };
  wbiKeysExpireAt = Date.now() + 30 * 60 * 1000; // 缓存 30 分钟

  return cachedWbiKeys;
}

/**
 * 对请求参数进行 wbi 签名
 * @param {object} params - 原始请求参数
 * @param {AbortSignal} signal
 * @returns {Promise<string>} 签名后的完整 query string
 */
async function encWbiParams(params, signal) {
  const { imgKey, subKey } = await getWbiKeys(signal);
  const mixinKey = getMixinKey(imgKey + subKey);

  // 添加时间戳
  const signed = { ...params, wts: Math.floor(Date.now() / 1000) };

  // 按 key 字典序排列，过滤特殊字符
  const query = Object.keys(signed).sort().map(key => {
    const val = String(signed[key]).replace(/[!'()*]/g, '');
    return `${encodeURIComponent(key)}=${encodeURIComponent(val)}`;
  }).join('&');

  // MD5 签名
  const w_rid = md5(query + mixinKey);

  return query + '&w_rid=' + w_rid;
}

// ========== fetch 封装 ==========

/**
 * 带超时的 fetch 封装
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const externalSignal = options.signal;

  // 合并外部 signal 和超时 signal
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers: { ...BILI_HEADERS, ...options.headers },
      signal: controller.signal,
      credentials: 'include'
    });
    clearTimeout(timer);

    // 处理 HTTP 错误状态码（如 412 风控）
    if (!response.ok) {
      if (response.status === 412) {
        throw createBiliError(-412, '触发B站风控策略，请刷新B站页面后重试');
      }
      throw createBiliError(response.status, `B站请求失败 (HTTP ${response.status})`);
    }

    return response;
  } catch (err) {
    clearTimeout(timer);
    if (err.code === 'BILI_API') throw err; // 已分类的错误直接抛出
    if (err.name === 'AbortError') {
      if (externalSignal?.aborted) throw err; // 外部取消，直接抛出
      const timeoutErr = new Error('请求超时');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    // 生产环境不暴露详细网络错误信息
    const networkErr = new Error('网络连接失败，请检查网络设置');
    networkErr.code = 'NETWORK';
    throw networkErr;
  }
}

/**
 * 创建B站API错误
 */
function createBiliError(code, message) {
  const err = new Error(message);
  err.code = 'BILI_API';
  err.biliCode = code;
  return err;
}

/**
 * 获取视频基础信息
 * @param {string} bvid
 * @param {number} page - 当前分P号（从1开始）
 * @param {AbortSignal} signal
 * @returns {Promise<object>} 视频信息
 */
export async function getVideoInfo(bvid, page, signal) {
  const url = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
  const response = await fetchWithTimeout(url, { signal });
  const json = await response.json();

  if (json.code !== 0) {
    throw createBiliError(json.code, json.message || '获取视频信息失败');
  }

  const data = json.data;
  return {
    bvid: data.bvid,
    aid: data.aid,
    title: data.title,
    desc: data.desc,
    pic: data.pic,
    cid: resolveCid(data, page),
    pages: data.pages || [],
    owner: {
      name: data.owner.name,
      face: data.owner.face,
      mid: data.owner.mid
    },
    stat: {
      view: data.stat.view,
      like: data.stat.like,
      coin: data.stat.coin,
      favorite: data.stat.favorite,
      share: data.stat.share,
      danmaku: data.stat.danmaku
    }
  };
}

/**
 * 解析当前分P的 cid
 * 优先从传入的 page 参数获取，拿不到再回退默认 cid
 * @param {object} data - view 接口返回的 data
 * @param {number} page - 分P号（从1开始）
 */
function resolveCid(data, page) {
  const pages = data.pages || [];

  // 优先使用指定分P的 cid
  if (page >= 1 && pages[page - 1]) {
    return pages[page - 1].cid;
  }

  // 回退到默认 cid（第一P）
  return data.cid;
}

/**
 * 获取字幕
 * @param {string} bvid
 * @param {number} cid
 * @param {number} aid - 视频 aid（wbi 签名需要）
 * @param {Array} pages - 分P列表（预留）
 * @param {AbortSignal} signal
 * @returns {Promise<{hasSubtitle: boolean, text?: string, lan?: string}>}
 */
export async function getSubtitles(bvid, cid, aid, pages, signal) {
  // 使用 wbi 签名的 player 接口获取字幕
  let json;
  try {
    const params = { bvid, cid, aid };
    const query = await encWbiParams(params, signal);
    const url = `https://api.bilibili.com/x/player/wbi/v2?${query}`;
    const response = await fetchWithTimeout(url, { signal });
    json = await response.json();
  } catch (wbiErr) {
    // wbi 签名失败时回退到无签名接口
    if (wbiErr.name === 'AbortError' || signal?.aborted) throw wbiErr;
    const fallbackUrl = `https://api.bilibili.com/x/player/v2?bvid=${bvid}&cid=${cid}`;
    const response = await fetchWithTimeout(fallbackUrl, { signal });
    json = await response.json();
  }

  if (json.code !== 0) {
    throw createBiliError(json.code, json.message || '获取字幕信息失败');
  }

  const subtitles = json.data?.subtitle?.subtitles || [];

  if (subtitles.length === 0) {
    return { hasSubtitle: false };
  }

  // 字幕语言优先级选择
  const selected = selectSubtitle(subtitles);
  if (!selected) {
    return { hasSubtitle: false };
  }

  // 获取字幕内容
  let subtitleUrl = selected.subtitle_url;
  if (subtitleUrl.startsWith('//')) {
    subtitleUrl = 'https:' + subtitleUrl;
  }

  const subResponse = await fetchWithTimeout(subtitleUrl, { signal });
  const subJson = await subResponse.json();

  if (!subJson.body || subJson.body.length === 0) {
    return { hasSubtitle: false };
  }

  // 拼接字幕文本
  const text = subJson.body.map(item => item.content).join('\n');

  return {
    hasSubtitle: true,
    text: text,
    lan: selected.lan
  };
}

/**
 * 按优先级选择字幕
 * 优先级: 人工中文 > AI中文 > 其他中文变体 > 第一条
 */
function selectSubtitle(subtitles) {
  // 人工中文
  const zhCN = subtitles.find(s => s.lan === 'zh-CN');
  if (zhCN) return zhCN;

  // AI 生成中文
  const aiZh = subtitles.find(s => s.lan === 'ai-zh');
  if (aiZh) return aiZh;

  // 其他中文变体
  const otherZh = subtitles.find(s => s.lan.includes('zh'));
  if (otherZh) return otherZh;

  // 兜底：第一条
  return subtitles[0];
}
