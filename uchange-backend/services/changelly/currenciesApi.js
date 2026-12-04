'use strict';

const { call } = require('./coreClient');

// 获得所有代币列表
async function getCurrenciesFull() {
  const result = await call('getCurrenciesFull');
  if (!Array.isArray(result)) {
    throw new Error('getCurrenciesFull 返回结构异常：result 不是数组。');
  }
  return result;
}

// 获得交易对
async function getPairs(params = {}) {
  const result = await call('getPairs', params);
  if (!Array.isArray(result)) {
    throw new Error('getPairs 返回结构异常：result 不是数组。');
  }
  return result;
}

module.exports = {
  getCurrenciesFull,
  getPairs
};
