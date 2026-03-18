/**
 * 从 URL 中提取 BV 号
 * @param {string} url
 * @returns {string|null}
 */
export function extractBvid(url) {
  const match = url.match(/\/video\/(BV\w+)/);
  return match ? match[1] : null;
}

/**
 * 从 URL 中提取分P号
 * @param {string} url
 * @returns {number} 从1开始的分P号，默认1
 */
export function extractPage(url) {
  const match = url.match(/[?&]p=(\d+)/);
  return match ? parseInt(match[1], 10) : 1;
}

/**
 * 生成唯一的 taskId
 * @returns {string}
 */
export function generateTaskId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 格式化播放量数字
 * @param {number} num
 * @returns {string}
 */
export function formatNumber(num) {
  if (num >= 100000000) {
    return (num / 100000000).toFixed(1) + '亿';
  }
  if (num >= 10000) {
    return (num / 10000).toFixed(1) + '万';
  }
  return num.toString();
}
