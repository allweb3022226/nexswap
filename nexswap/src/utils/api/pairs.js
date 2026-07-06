/**
 * 交易对列表 API：
 * - 获取初始化 from 列表
 * - 获取初始化 to 列表
 * - 校验交易对是否存在
 * - 关键词搜索交易对币种
 */
import { pairsBase } from './shared.js'
import { buildGuestOrderFields } from '../guest.js'
import { getToken } from '../user.js'

function buildApiError(body = {}, fallbackCode = 500, fallbackMsg = 'Request failed') {
  return {
    code: body?.upstreamCode || body?.code || fallbackCode,
    msg: body?.upstreamMessage || body?.msg || body?.message || fallbackMsg,
    upstreamCode: body?.upstreamCode,
    upstreamMessage: body?.upstreamMessage,
    upstreamData: body?.upstreamData,
    limitInfo: body?.limitInfo,
  }
}

async function pairsListRequest(url, payload = null, methods = ['GET', 'POST']) {
  let lastError = null

  for (const method of methods) {
    try {
      const reqUrl =
        method === 'GET' && payload
          ? `${url}?${new URLSearchParams(payload).toString()}`
          : url
      const res = await fetch(reqUrl, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        ...(method === 'POST' && payload ? { body: JSON.stringify(payload) } : {}),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw buildApiError(body, res.status, `Request failed (${method})`)
      if (body?.code !== 200) throw buildApiError(body, body?.code || 500, `Request failed (${method})`)
      if (!Array.isArray(body?.data)) return []
      return body.data
    } catch (e) {
      lastError = e
    }
  }

  throw lastError || { code: 500, msg: 'Request failed' }
}

async function pairsObjectRequest(url, payload = null, methods = ['POST', 'GET']) {
  let lastError = null

  for (const method of methods) {
    try {
      const reqUrl =
        method === 'GET' && payload
          ? `${url}?${new URLSearchParams(payload).toString()}`
          : url
      const res = await fetch(reqUrl, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        ...(method === 'POST' && payload ? { body: JSON.stringify(payload) } : {}),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw buildApiError(body, res.status, `Request failed (${method})`)
      if (body?.code !== 200) throw buildApiError(body, body?.code || 500, `Request failed (${method})`)
      return body?.data || {}
    } catch (e) {
      lastError = e
    }
  }

  throw lastError || { code: 500, msg: 'Request failed' }
}

/** 首页静态默认 BTC / ETH（后端常量，与估价分离） */
export async function getDefaultHomeCoins() {
  const url = `${pairsBase()}/home/default-coins`
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw buildApiError(body, res.status, 'default coins failed')
  if (body?.code !== 200) throw buildApiError(body, body?.code || 500, 'default coins failed')
  return body?.data || {}
}

export function getFromOptions({ limit = 50, offset = 0 } = {}) {
  const url = `${pairsBase()}/pairs/init/from-options`
  const payload = {
    limit: Number(limit) || 50,
    offset: Number(offset) || 0,
  }
  return pairsListRequest(url, payload, ['POST', 'GET'])
}

export function getInitToOptions({ fixRateEnabled, limit = 50, offset = 0 }) {
  const url = `${pairsBase()}/pairs/init/to-options`
  const payload = {
    fixRateEnabled: Boolean(fixRateEnabled),
    limit: Number(limit) || 50,
    offset: Number(offset) || 0,
  }
  return pairsListRequest(url, payload, ['POST', 'GET'])
}

export function checkPairs({ from, to }) {
  const url = `${pairsBase()}/pairs/check-pairs`
  const payload = { from: String(from || ''), to: String(to || '') }
  return pairsListRequest(url, payload, ['POST'])
}

export function searchCoins({
  keyword,
  direction = 'from',
  fixRateEnabled = false,
  limit = 50,
  offset = 0,
}) {
  const url = `${pairsBase()}/pairs/search-coins`
  const payload = {
    keyword: String(keyword || ''),
    direction: direction === 'to' ? 'to' : 'from',
    fixRateEnabled: Boolean(fixRateEnabled),
    limit: Number(limit) || 50,
    offset: Number(offset) || 0,
  }
  return pairsListRequest(url, payload, ['POST', 'GET'])
}

export async function validateAddressByCurrency({ currency, address, extraId }) {
  const url = `${pairsBase()}/address/validate`
  const payload = {
    currency: String(currency || ''),
    address: String(address || ''),
    ...(extraId ? { extraId: String(extraId) } : {}),
  }
  const methods = ['POST', 'GET']
  let lastError = null

  for (const method of methods) {
    try {
      const reqUrl =
        method === 'GET'
          ? `${url}?${new URLSearchParams(payload).toString()}`
          : url
      const res = await fetch(reqUrl, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw buildApiError(body, res.status, `Request failed (${method})`)
      if (body?.code !== 200) throw buildApiError(body, body?.code || 500, `Request failed (${method})`)
      return body?.data || body
    } catch (e) {
      lastError = e
    }
  }

  throw lastError || { code: 500, msg: 'Request failed' }
}

/** 下单请求头：已登录时附带 JWT */
function buildOrderHeaders() {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

/** 下单 body：已登录只传业务字段；未登录附带 guest_id / ref */
function buildOrderBody(payload) {
  const token = getToken()
  if (token) {
    return { ...payload }
  }
  return { ...payload, ...buildGuestOrderFields() }
}

async function createOrderRequest(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: buildOrderHeaders(),
    body: JSON.stringify(buildOrderBody(payload)),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw buildApiError(body, res.status, 'Create order failed')
  if (body?.code !== 200) throw buildApiError(body, body?.code || 500, 'Create order failed')
  return body?.data || {}
}

export function createFloatOrder(payload) {
  const url = `${pairsBase()}/transaction/create_float_order`
  return createOrderRequest(url, payload)
}

export function createFixOrder(payload) {
  const url = `${pairsBase()}/transaction/create_fix_order`
  return createOrderRequest(url, payload)
}
