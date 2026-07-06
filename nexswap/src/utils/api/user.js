import { pairsBase } from './shared.js'
import { getToken } from '../user.js'

function buildAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

/** GET /api/user/me */
export async function fetchUserMe() {
  const res = await fetch(`${pairsBase()}/user/me`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || {}
}

/** POST /api/user/withdraw — 佣金提现 */
export async function submitWithdraw({ amount, network, address }) {
  const res = await fetch(`${pairsBase()}/user/withdraw`, {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ amount, network, address }),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || {}
}

/** GET /api/user/direct-referrals */
export async function fetchDirectReferrals({ page = 1, pageSize = 20 } = {}) {
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  const res = await fetch(`${pairsBase()}/user/direct-referrals?${qs}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || { total: 0, list: [] }
}

/** GET /api/user/fund-records — 佣金明细 */
export async function fetchFundRecords({ page = 1, pageSize = 20 } = {}) {
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  const res = await fetch(`${pairsBase()}/user/fund-records?${qs}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || { total: 0, list: [] }
}

/** GET /api/user/withdraw-records — 提现明细 */
export async function fetchWithdrawRecords({ page = 1, pageSize = 20, status = '' } = {}) {
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  if (status) {
    qs.set('status', status)
  }
  const res = await fetch(`${pairsBase()}/user/withdraw-records?${qs}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || { total: 0, list: [] }
}

/** GET /api/user/orders — 我的兑换订单 */
export async function fetchUserOrders({ page = 1, pageSize = 20, id = '', status = '' } = {}) {
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  })
  if (id) {
    qs.set('id', id)
  }
  if (status) {
    qs.set('status', status)
  }
  const res = await fetch(`${pairsBase()}/user/orders?${qs}`, {
    method: 'GET',
    headers: buildAuthHeaders(),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || { total: 0, list: [] }
}
