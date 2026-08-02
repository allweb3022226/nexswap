import { request } from './request.js'

export function adminLogin(body) {
  return request('POST', '/admin/login', { body }).then((r) => r.data)
}

export function changeAdminPassword(newPassword) {
  return request('POST', '/admin/change-password', {
    body: { newPassword },
  }).then((r) => r.data)
}

export function fetchDashboardStats() {
  return request('GET', '/admin/dashboard/stats').then((r) => normalizeDashboardStats(r.data))
}

/** 将后端 dashboard/stats 字段规范为页面展示结构 */
function normalizeDashboardStats(raw = {}) {
  const teamVolumeRaw = raw.teamVolume
  let teamVolume = 0
  if (teamVolumeRaw != null && typeof teamVolumeRaw === 'object') {
    teamVolume = Number(teamVolumeRaw.teamVolumeTotal) || 0
  } else {
    teamVolume = Number(teamVolumeRaw) || 0
  }

  return {
    registerUserCount: Number(raw.registerUserCount ?? raw.registeredUserCount) || 0,
    guestUserCount: Number(raw.guestUserCount) || 0,
    teamVolume,
    totalOrderAmt: Number(raw.totalOrderAmt) || 0,
    registerUserCountToday: Number(raw.registerUserCountToday) || 0,
    guestUserCountToday: Number(raw.guestUserCountToday) || 0,
    teamVolumeTotalToday: Number(raw.teamVolumeTotalToday ?? raw.todayTurnoverUsdt) || 0,
    volumeToday: Number(raw.VolumeToday ?? raw.volumeToday ?? raw.todayOrderCount) || 0,
  }
}

export function fetchUsers(query) {
  return request('GET', '/admin/users', { query }).then((r) => r.data)
}

export function fetchUserDetail(id) {
  return request('GET', `/admin/users/${id}`).then((r) => normalizeUserDetail(r.data))
}

/** 用户详情：对齐 GET /api/admin/users/:id 返回结构 */
function normalizeUserDetail(raw = {}) {
  const direct = raw.directReferrals && typeof raw.directReferrals === 'object'
    ? raw.directReferrals
    : {}

  return {
    id: String(raw.id ?? raw._id ?? ''),
    username: raw.username || '',
    email: raw.email || '',
    emailVerified: Boolean(raw.emailVerified),
    accountType: raw.accountType || 'registered',
    guestId: raw.guestId || '',
    status: raw.status || 'active',
    role: raw.role || 'user',
    parentId: raw.parentId ? String(raw.parentId) : '',
    parentUsername: raw.parentUsername || '',
    parentInviteCode: raw.parentInviteCode || '',
    path: raw.path || '',
    depth: Number(raw.depth) || 0,
    inviteCode: raw.inviteCode || '',
    shareLink: raw.shareLink || '',
    directCount: Number(raw.directCount) || 0,
    teamCount: Number(raw.teamCount) || 0,
    teamVolumeTotal: Number(raw.teamVolumeTotal) || 0,
    level: raw.level || 'none',
    levelRate: raw.levelRate || '0',
    levelUpdatedAt: raw.levelUpdatedAt || null,
    commissionTotal: Number(raw.commissionTotal) || 0,
    availableBalance: Number(raw.availableBalance) || 0,
    frozenBalance: Number(raw.frozenBalance) || 0,
    withdrawAddress: raw.withdrawAddress || '',
    createdAt: raw.createdAt || null,
    directReferrals: {
      total: Number(direct.total) || 0,
      list: (direct.list || []).map((item) => ({
        id: String(item.id ?? item._id ?? ''),
        username: item.username || '',
        accountType: item.accountType || 'registered',
        status: item.status || 'active',
        createdAt: item.createdAt || null,
      })),
    },
    recentOrders: (raw.recentOrders || []).map((order) => ({
      id: order.id || '',
      status: order.status || '',
      turnoverUsdt: order.turnoverUsdt ?? null,
    })),
    recentCommissions: (raw.recentCommissions || []).map((item) => ({
      orderId: item.orderId || '',
      commissionType: item.commissionType || '',
      commissionAmount: item.commissionAmount ?? 0,
    })),
  }
}

export function updateUserStatus(id, status) {
  return request('PATCH', `/admin/users/${id}/status`, { body: { status } }).then((r) => r.data)
}

export function updateUserLevel(id, level) {
  return request('PATCH', `/admin/users/${id}/level`, { body: { level } }).then((r) => r.data)
}

export function fetchOrders(query) {
  return request('GET', '/admin/orders', { query }).then((r) => normalizeOrderList(r.data))
}

/** 同步订单状态与详情：复用现有 POST /api/transactions/status/sync */
export function syncOrderStatus(id) {
  return request('POST', '/transactions/status/sync', {
    body: { id },
  }).then((r) => r.data)
}

/** 订单列表：对齐 GET /api/admin/orders 返回结构 */
function normalizeOrderList(raw = {}) {
  return {
    total: Number(raw.total) || 0,
    page: Number(raw.page) || 1,
    pageSize: Number(raw.pageSize) || 20,
    list: (raw.list || []).map(normalizeOrderRow),
  }
}

function normalizeOrderRow(row = {}) {
  return {
    id: row.id || '',
    userId: row.userId || '',
    username: row.username || '',
    currencyFrom: row.currencyFrom || '',
    currencyTo: row.currencyTo || '',
    type: row.type || '',
    amountFrom: row.amountFrom || '',
    amountTo: row.amountTo || '',
    payoutAddress: row.payoutAddress || '',
    payoutHashLink: row.payoutHashLink || '',
    turnoverUsdt: row.turnoverUsdt ?? null,
    updatedAt: row.updatedAt || null,
  }
}

export function fetchOrderDetail(id) {
  return request('GET', `/admin/orders/${id}`).then((r) => r.data)
}

export function retryOrderSettlement(id) {
  return request('POST', `/admin/orders/${id}/retry-settlement`).then((r) => r.data)
}

export function fetchCommissions(query) {
  return request('GET', '/admin/commissions', { query }).then((r) => normalizeCommissionList(r.data))
}

function normalizeCommissionList(raw = {}) {
  return {
    total: Number(raw.total) || 0,
    page: Number(raw.page) || 1,
    pageSize: Number(raw.pageSize) || 20,
    list: (raw.list || []).map(normalizeCommissionRow),
  }
}

function normalizeCommissionRow(row = {}) {
  return {
    orderId: row.orderId || '',
    beneficiaryId: row.beneficiaryId || '',
    username: row.username || row.beneficiaryUsername || '',
    commissionAmount: row.commissionAmount ?? 0,
    commissionType: row.commissionType || '',
    baseAmount: row.baseAmount ?? 0,
    buyerId: row.buyerId || '',
    confirmedAt: row.confirmedAt || null,
  }
}

export function fetchWithdrawals(query) {
  return request('GET', '/admin/withdrawals', { query }).then((r) => r.data)
}

export function fetchWithdrawalWallet() {
  return request('GET', '/admin/withdrawals/wallet').then((r) => r.data)
}
