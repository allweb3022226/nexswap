'use strict';

const { call } = require('./coreClient');

/**
 * 浮动汇率创建交易（JSON-RPC createTransaction）
 * @param {object} params — 见 https://docs.changelly.com/float/create-transaction
 * @returns {Promise<object>}
 */
async function createTransaction(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('createTransaction 需要单个 params 对象。');
  }
  const result = await call('createTransaction', params);
  if (!result || typeof result !== 'object') {
    throw new Error('createTransaction 返回结构异常：result 不是对象。');
  }
  return result;
}

/**
 * 固定汇率创建交易（JSON-RPC createFixTransaction）
 * @param {object} params — 见 https://docs.changelly.com/fix/create-fix-transaction
 * @returns {Promise<object>}
 */
async function createFixTransaction(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('createFixTransaction 需要单个 params 对象。');
  }
  const result = await call('createFixTransaction', params);
  if (!result || typeof result !== 'object') {
    throw new Error('createFixTransaction 返回结构异常：result 不是对象。');
  }
  return result;
}

module.exports = {
  createTransaction,
  createFixTransaction
};
