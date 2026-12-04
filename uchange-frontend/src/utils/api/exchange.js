/**
 * 交易主流程 API（ChangeNOW 直连；最小额由自建 /estimate 与 limitInfo 提供）：
 * - 获取币种、范围、估价等
 * - 创建订单、查询订单状态
 * - 维护订单状态枚举
 */
import { pairsBase, request } from './shared.js'

export function getCurrencies() {
  return request('GET', '/exchange/currencies?active=true&flow=standard')
}

export function getEstimatedAmount(fromCurrency, toCurrency, fromAmount) {
  const params = `?fromCurrency=${fromCurrency}&toCurrency=${toCurrency}&fromAmount=${fromAmount}&flow=standard&type=direct`
  return request('GET', '/exchange/estimated-amount' + params)
}

export function getExchangeRange(fromCurrency, toCurrency) {
  const params = `?fromCurrency=${fromCurrency}&toCurrency=${toCurrency}&flow=standard`
  return request('GET', '/exchange/range' + params)
}

export function createOrder({ fromCurrency, toCurrency, fromAmount, toAddress, refundAddress }) {
  return request('POST', '/exchange', {
    fromCurrency,
    toCurrency,
    fromAmount,
    toAddress,
    refundAddress: refundAddress || '',
    flow: 'standard',
    type: 'direct',
  })
}

export function getOrderStatus(orderId) {
  const id = String(orderId || '').trim()
  if (!id) throw { code: 400, msg: 'Missing order id' }

  return (async () => {
    const url = `${pairsBase()}/transactions/status/sync`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw { code: res.status, msg: body?.msg || body?.message || 'Request failed' }
    if (body?.code && body.code !== 200) throw { code: body.code, msg: body?.msg || body?.message || 'Request failed' }
    return body?.data || body
  })()
}

/**
 * 订单状态枚举:
 * - `labelKey` 指向 i18n key,视图层使用 t(labelKey) 进行国际化
 * - `label` 保留作为不依赖 i18n 时的英文兜底
 */
export const ORDER_STATUS = {
  waiting: { label: 'Waiting', labelKey: 'orderStatus.waiting', step: 0, color: '#888780' },
  hold: { label: 'Hold', labelKey: 'orderStatus.hold', step: 1, color: '#BA7517' },
  confirming: { label: 'Confirming', labelKey: 'orderStatus.confirming', step: 1, color: '#BA7517' },
  exchanging: { label: 'Exchanging', labelKey: 'orderStatus.exchanging', step: 2, color: '#534AB7' },
  sending: { label: 'Sending', labelKey: 'orderStatus.sending', step: 2, color: '#1D9E75' },
  finished: { label: 'Completed', labelKey: 'orderStatus.finished', step: 4, color: '#1D9E75' },
  failed: { label: 'Failed', labelKey: 'orderStatus.failed', step: -1, color: '#E24B4A' },
  refunded: { label: 'Refunded', labelKey: 'orderStatus.refunded', step: -1, color: '#E24B4A' },
  expired: { label: 'Expired', labelKey: 'orderStatus.expired', step: -1, color: '#888780' },
  overdue: { label: 'Overdue', labelKey: 'orderStatus.overdue', step: -1, color: '#888780' },
}
