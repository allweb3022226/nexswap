'use strict'

/**
 * Changelly API 核心客户端
 *
 * 做什么：
 *   用私钥对 JSON-RPC 请求签名，调用 Changelly v2 接口。
 *
 * 调用方式（其它模块只需这一行）：
 *   const result = await call('getCurrencies', {})
 *
 * 环境变量（写在 .env）：
 *   CHANGELLY_API_URL           默认 https://api.changelly.com/v2
 *   CHANGELLY_PRIVATE_KEY_HEX   PKCS#8 私钥（hex 或 base64，也可 PEM 文本）
 *   CHANGELLY_TIMEOUT_MS        请求超时，默认 15000 毫秒
 *
 * 鉴权原理（了解即可）：
 *   1. 从私钥导出公钥
 *   2. 公钥 DER 做 SHA256 → base64，得到 X-Api-Key
 *   3. 请求 body 用私钥 RSA 签名 → base64，得到 X-Api-Signature
 */

require('dotenv').config()

const crypto = require('crypto')

const API_URL = process.env.CHANGELLY_API_URL || 'https://api.changelly.com/v2'
const PRIVATE_KEY = process.env.CHANGELLY_PRIVATE_KEY_HEX
const REQUEST_TIMEOUT_MS = Number(process.env.CHANGELLY_TIMEOUT_MS || 15000)

// 私钥和 apiKey 只解析一次，后续请求复用
let authCache = null

/**
 * 调用 Changelly JSON-RPC 方法，成功时返回 json.result。
 *
 * 示例：
 *   await call('getCurrencies', {})
 *   await call('getExchangeAmount', { from: 'btc', to: 'eth', amountFrom: '0.1' })
 */
async function call(method, params = {}) {
  // 步骤 1：校验 method
  if (typeof method !== 'string' || !method.trim()) {
    throw new Error('call(method, params) 的 method 必须是非空字符串。')
  }

  // 步骤 2：首次调用时解析私钥，并算出 X-Api-Key（之后走缓存）
  if (!authCache) {
    const keyText = String(PRIVATE_KEY || '').trim().replace(/^\uFEFF/, '')
    let privateKey

    if (keyText.includes('BEGIN')) {
      // PEM 格式私钥
      privateKey = crypto.createPrivateKey({ key: keyText, format: 'pem' })
    } else {
      // hex 或 base64 格式的 PKCS#8 DER
      const isHex = /^[0-9a-fA-F]+$/.test(keyText) && keyText.length % 2 === 0 && keyText.length > 0
      const der = isHex ? Buffer.from(keyText, 'hex') : Buffer.from(keyText, 'base64')
      privateKey = crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' })
    }

    const publicKeyDer = crypto.createPublicKey(privateKey).export({
      type: 'pkcs1',
      format: 'der',
    })

    authCache = {
      privateKey,
      apiKey: crypto.createHash('sha256').update(publicKeyDer).digest('base64'),
    }
  }

  // 步骤 3：拼 JSON-RPC 请求体
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: `${method}-${Date.now()}`,
    method,
    params,
  })

  // 步骤 4：用私钥对 body 签名，组装请求头
  const signature = crypto
    .sign('sha256', Buffer.from(body, 'utf8'), authCache.privateKey)
    .toString('base64')

  const headers = {
    'Content-Type': 'application/json',
    'X-Api-Key': authCache.apiKey,
    'X-Api-Signature': signature,
  }

  // 步骤 5：设置超时（默认 15 秒）
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    // 步骤 6：发 POST 请求
    const response = await fetch(API_URL, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    })

    // 步骤 7：读响应文本并解析 JSON
    const responseText = await response.text()
    let json
    try {
      json = JSON.parse(responseText)
    } catch {
      throw new Error(`Changelly 响应不是合法 JSON: ${responseText.slice(0, 300)}`)
    }

    // 步骤 8：HTTP 状态码不对 → 抛 ChangellyApiError
    if (!response.ok) {
      if (json && json.error) {
        const err = new Error(
          `Changelly HTTP ${response.status}: ${json.error.message || 'Unknown error'}`
        )
        err.name = 'ChangellyApiError'
        err.httpStatus = response.status
        err.upstreamCode = json.error.code
        err.upstreamMessage = json.error.message
        err.upstreamData = json.error.data
        throw err
      }

      const err = new Error(
        `Changelly HTTP ${response.status}: ${response.statusText || 'Request failed'}`
      )
      err.name = 'ChangellyApiError'
      err.httpStatus = response.status
      err.upstreamCode = null
      err.upstreamMessage = err.message
      err.upstreamData = null
      throw err
    }

    // 步骤 9：JSON-RPC 返回 error 字段 → 抛 ChangellyApiError
    if (json.error) {
      const err = new Error(`Changelly JSON-RPC 错误: ${json.error.message || 'Unknown error'}`)
      err.name = 'ChangellyApiError'
      err.httpStatus = 502
      err.upstreamCode = json.error.code
      err.upstreamMessage = json.error.message
      err.upstreamData = json.error.data
      throw err
    }

    // 步骤 10：成功，返回业务数据
    return json.result
  } catch (err) {
    // 步骤 11：超时
    if (err.name === 'AbortError') {
      const timeoutErr = new Error(`Changelly 请求超时（>${REQUEST_TIMEOUT_MS}ms）`)
      timeoutErr.name = 'ChangellyApiError'
      timeoutErr.httpStatus = 504
      timeoutErr.upstreamCode = null
      timeoutErr.upstreamMessage = 'Request timeout'
      timeoutErr.upstreamData = { timeoutMs: REQUEST_TIMEOUT_MS }
      throw timeoutErr
    }

    // 步骤 12：已是 Changelly 业务错误，原样抛出
    if (err.name === 'ChangellyApiError') {
      throw err
    }

    // 步骤 13：其它异常统一包装
    const wrapErr = new Error(
      `Changelly 调用失败: ${err && err.message ? err.message : 'Unknown error'}`
    )
    wrapErr.name = 'ChangellyApiError'
    wrapErr.httpStatus = 502
    wrapErr.upstreamCode = null
    wrapErr.upstreamMessage = err && err.message ? err.message : 'Unknown error'
    wrapErr.upstreamData = null
    throw wrapErr
  } finally {
    // 步骤 14：清除超时定时器
    clearTimeout(timeout)
  }
}

module.exports = {
  call,
}
