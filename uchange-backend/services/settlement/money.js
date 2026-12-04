'use strict'; // 启用严格模式

/**
 * 金额工具
 * USDT 类金额统一保留 8 位小数，避免浮点累加误差
 */

/**
 * 将金额四舍五入到 8 位小数
 * @param {number|string} value
 * @returns {number} 非正数或非法值返回 0
 */
function roundMoney(value) {
  const n = Number(value); // 转为数字
  if (!Number.isFinite(n) || n <= 0) return 0; // NaN、Infinity、≤0 视为无效
  return Math.round(n * 1e8) / 1e8; // 保留 8 位小数
}

module.exports = { roundMoney };
