/**
 * 估算 API：
 * - 浮动汇率估算
 * - 固定汇率估算
 * 返回值用于首页 amountTo、rate、networkFee 等展示。
 */
import { pairsBase } from './shared.js'

async function estimateRequest(path, payload) {
  const url = `${pairsBase()}${path}`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || body?.code !== 200) {
    throw {
      code: body?.code || res.status || 500,
      msg: body?.msg || body?.message || 'Request failed',
      upstreamCode: body?.upstreamCode,
      upstreamMessage: body?.upstreamMessage,
      upstreamData: body?.upstreamData,
      limitInfo: body?.limitInfo,
      raw: body,
    }
  }
  const data = body?.data
  if (Array.isArray(data)) return data[0] || {}
  return data || {}
}

export function getFloatRateEstimate({ from, to, amountFrom }) {
  return estimateRequest('/estimate/float-rate', { from, to, amountFrom })
}

export function getFixRateEstimate({ from, to, amountFrom }) {
  return estimateRequest('/estimate/fixed-rate', { from, to, amountFrom })
}

export function getFixedRateEstimate({ from, to, amountTo }) {
  return estimateRequest('/estimate/fixed-rate', { from, to, amountTo })
}
