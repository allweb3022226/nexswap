'use strict'

const TOKEN_KEY = 'uchange_admin_token'
const USER_KEY = 'uchange_admin_user'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthSession({ token, username, id, role }) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify({ username, id, role }))
  } catch {
    /* ignore */
  }
}

export function getAuthUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  } catch {
    /* ignore */
  }
}

export function formatDateTime(value) {
  if (!value) return '—'
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`
}

export function truncateMiddle(str, head = 6, tail = 4) {
  const s = String(str || '')
  if (s.length <= head + tail + 3) return s || '—'
  return `${s.slice(0, head)}...${s.slice(-tail)}`
}

export function accountTypeLabel(v) {
  return v === 'guest' ? '游客' : '注册用户'
}

export function statusLabel(v) {
  return v === 'disabled' ? '已禁用' : '正常'
}

export function levelLabel(v) {
  const map = { none: '普通', L1: 'L1', L2: 'L2', L3: 'L3' }
  return map[v] || v || '—'
}

/** 级差等级选项（列表筛选 / 设置等级） */
export const USER_LEVEL_OPTIONS = [
  { label: '普通', value: 'none' },
  { label: 'L1', value: 'L1' },
  { label: 'L2', value: 'L2' },
  { label: 'L3', value: 'L3' },
]

export const ORDER_STATUS_MAP = {
  waiting: '等待付款',
  hold: '暂停',
  confirming: '确认中',
  exchanging: '兑换中',
  sending: '发送中',
  finished: '已完成',
  failed: '失败',
  refunded: '已退款',
  expired: '已过期',
  overdue: '已逾期',
}

/** 订单列表筛选：仅展示常用状态 */
export const ORDER_STATUS_FILTER_MAP = {
  finished: '已完成',
  waiting: '等待',
  hold: '暂停',
  overdue: '超时',
}

export const SETTLEMENT_STATUS_MAP = {
  pending: '待结算',
  processing: '结算中',
  completed: '已完成',
  failed: '失败',
  skipped: '已跳过',
}

export const WITHDRAW_STATUS_MAP = {
  pending: '待处理',
  approved: '已通过',
  paid: '已打款',
  rejected: '已拒绝',
}

export const COMMISSION_MODULE_MAP = {
  two_tier: '二级分销',
  differential: '级差收益',
}

export const COMMISSION_TYPE_MAP = {
  two_tier_l1: '直推 L1',
  two_tier_l2: '间推 L2',
  differential: '级差',
}

export const IDENTITY_TYPE_MAP = {
  user: '注册用户',
  guest: '游客',
  anonymous: '匿名',
}
