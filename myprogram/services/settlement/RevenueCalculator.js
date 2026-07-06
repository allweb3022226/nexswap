'use strict'; // 启用严格模式

/**
 * 成交额与平台利润计算
 *
 * 仅用于 status === 'finished' 的订单。
 *
 * 成交额 V 的计算步骤：
 *   1. 取 amountExpectedTo（get_status 返回，已扣网络费）
 *   2. 若到账币已是 usdtbsc，则 V = amountExpectedTo
 *   3. 否则 Changelly 浮动估价 → USDTBSC
 *   4. V = 估价 amountTo
 *
 * 平台利润：P = V × 0.3%
 */

const changellyClient = require('../changelly'); // Changelly getExchangeAmount
const config = require('./config'); // USDT_TICKER、REVENUE_RATE
const { roundMoney } = require('./money'); // 金额四舍五入

/**
 * 从订单取到账代币数量（成交额折算基数）
 * amountExpectedTo 在 get_status 中已是扣网络费后的净额，不再减 networkFee
 *
 * @param {object} order creatorder 文档
 * @returns {number}
 */
function getNetTokenAmount(order) {
  const raw = order.amountExpectedTo != null
    ? order.amountExpectedTo // 优先用库中快照字段
    : (order.raw && order.raw.amountExpectedTo); // 否则回退 raw 原始响应

  const amount = Number(raw); // 转为数字
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('订单缺少有效的 amountExpectedTo，无法计算成交额');
  }
  return amount; // 直接作为代币数量使用
}

/**
 * 取订单到账币种 ticker
 * @param {object} order
 * @returns {string} 小写 Changelly ticker
 */
function getCurrencyTo(order) {
  const ticker = order.currencyTo || (order.raw && order.raw.currencyTo);
  if (!ticker) {
    throw new Error('订单缺少 currencyTo');
  }
  return String(ticker).trim().toLowerCase(); // 统一小写便于比较
}

/**
 * 将到账代币折算为 USDT（USDTBSC）成交额 V
 *
 * @param {object} order
 * @returns {Promise<number>} turnoverUsdt
 */
async function estimateTurnoverUsdt(order) {
  const tokenAmount = getNetTokenAmount(order); // 到账代币数量
  const currencyTo = getCurrencyTo(order); // 到账币种

  if (currencyTo === config.USDT_TICKER) {
    return roundMoney(tokenAmount); // 已是 USDTBSC，成交额 = 到账数量
  }

  // 非 USDT 到账：浮动估价换算为 USDT
  const estimate = await changellyClient.getExchangeAmount({
    from: currencyTo, // 到账币
    to: config.USDT_TICKER, // usdtbsc
    amountFrom: String(tokenAmount), // 估价输入数量
  });

  if (!estimate || estimate.amountTo == null) {
    throw new Error('浮动估价失败：未返回 amountTo');
  }

  const usdtAmount = Number(estimate.amountTo); // 估价得到的 USDT 数量
  if (!Number.isFinite(usdtAmount) || usdtAmount <= 0) {
    throw new Error('浮动估价结果无效');
  }

  return roundMoney(usdtAmount); // 成交额 V
}

/**
 * 计算单笔订单成交额 V 与平台利润 P
 *
 * @param {object} order finished 订单
 * @returns {Promise<{ turnoverUsdt: number, platformRevenue: number, revenueCurrency: string }>}
 */
async function calculateRevenue(order) {
  const turnoverUsdt = await estimateTurnoverUsdt(order); // V
  const platformRevenue = roundMoney(turnoverUsdt * config.REVENUE_RATE); // P = V × 0.3%

  return {
    turnoverUsdt, // 成交额，供业绩冒泡
    platformRevenue, // 利润，供二级与级差
    revenueCurrency: config.REVENUE_CURRENCY, // 'USDT'
  };
}

module.exports = {
  getNetTokenAmount,
  getCurrencyTo,
  estimateTurnoverUsdt,
  calculateRevenue,
};
