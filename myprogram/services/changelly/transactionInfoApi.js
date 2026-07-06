'use strict';

const { call } = require('./coreClient');

/**
 * 查询交易记录（JSON-RPC getTransactions）
 * @param {object} params — 见 https://docs.changelly.com/info/get-transactions
 * @returns {Promise<object[]>}
 */
async function getTransactions(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('getTransactions 需要单个 params 对象。');
  }
  const result = await call('getTransactions', params);
  if (!Array.isArray(result)) {
    throw new Error('getTransactions 返回结构异常：result 不是数组。');
  }
  return result;
}

/**
 * 查询交易状态（JSON-RPC getStatus）
 * @param {object} params — 见 https://docs.changelly.com/info/get-status
 * @returns {Promise<string>}
 */
async function getStatus(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('getStatus 需要单个 params 对象。');
  }
  const result = await call('getStatus', params);
  if (typeof result !== 'string') {
    throw new Error('getStatus 返回结构异常：result 不是字符串。');
  }
  return result;
}

module.exports = {
  getTransactions,
  getStatus
};
