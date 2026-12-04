'use strict';

const { call } = require('./coreClient');

/**
 * 校验地址（JSON-RPC validateAddress）
 * @param {object} params — 见 https://docs.changelly.com/validate-address
 * @returns {Promise<{result:boolean,message?:string}>}
 */
async function validateAddress(params = {}) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new Error('validateAddress 需要单个 params 对象。');
  }

  const result = await call('validateAddress', params);
  if (!result || typeof result !== 'object' || typeof result.result !== 'boolean') {
    throw new Error('validateAddress 返回结构异常：result 不是预期对象。');
  }
  return result;
}

module.exports = {
  validateAddress
};
