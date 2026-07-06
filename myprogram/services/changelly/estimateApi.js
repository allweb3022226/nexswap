'use strict';

const { call } = require('./coreClient');

// 估算兑换数量：仅支持单个交易对对象参数
async function getExchangeAmount(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('getExchangeAmount 入参必须是单个对象（from/to/amountFrom）。');
  }

  const result = await call('getExchangeAmount', params);
  if (result == null) {
    throw new Error('getExchangeAmount 返回结构异常：result 为空。');
  }
  // 部分环境/版本下 JSON-RPC result 为单元素数组，与单笔对象入参对齐为对象
  if (Array.isArray(result)) {
    if (result.length === 0) {
      throw new Error('getExchangeAmount 返回结构异常：result 为空数组。');
    }
    return result[0];
  }
  return result;
}

// 固定汇率估算（需要数组参数）
async function getFixRateForAmount(params = []) {
  const payload = Array.isArray(params) ? params : [params];
  const result = await call('getFixRateForAmount', payload);
  if (!Array.isArray(result)) {
    throw new Error('getFixRateForAmount 返回结构异常：result 不是数组。');
  }
  return result;
}

// 固定汇率查询（deprecated，官方建议使用 getFixRateForAmount）
async function getFixRate(params = []) {
  const payload = Array.isArray(params) ? params : [params];
  const result = await call('getFixRate', payload);
  if (!Array.isArray(result)) {
    throw new Error('getFixRate 返回结构异常：result 不是数组。');
  }
  return result;
}

module.exports = {
  getExchangeAmount,
  getFixRateForAmount,
  getFixRate
};
