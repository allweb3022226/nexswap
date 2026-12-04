import { pairsBase } from './api/shared.js'

const GUEST_ID_KEY = 'nexswap_guest_id'
const PENDING_REF_KEY = 'nexswap_pending_ref'

function createGuestId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `g-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

/** 将 ref 写入本地 */
export function savePendingRef(ref) {
  const code = String(ref || '').trim().toUpperCase()
  if (!code) return getPendingRef()
  try {
    localStorage.setItem(PENDING_REF_KEY, code)
  } catch {
    /* ignore */
  }
  return code
}

export function captureRefFromUrl() {
  if (typeof window === 'undefined') return ''
  try {
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('ref')
    if (ref && String(ref).trim()) {
      return savePendingRef(ref)
    }
  } catch {
    /* ignore */
  }
  return getPendingRef()
}

export function getPendingRef() {
  try {
    return localStorage.getItem(PENDING_REF_KEY) || ''
  } catch {
    return ''
  }
}

export function getGuestId() {
  try {
    return localStorage.getItem(GUEST_ID_KEY) || ''
  } catch {
    return ''
  }
}

export function setGuestId(id) {
  try {
    if (id) localStorage.setItem(GUEST_ID_KEY, id)
  } catch {
    /* ignore */
  }
}

/** 本地拼接 shareLink 兜底（与后端 buildShareLink 一致） */
export function buildShareLinkLocal(inviteCode) {
  if (!inviteCode) return ''
  const base = typeof window !== 'undefined' ? window.location.origin : ''
  return `${base}/?ref=${encodeURIComponent(inviteCode)}`
}

/** 下单前确保本地有 guest_id（不调用后端建档） */
export function getOrCreateGuestId() {
  const existing = getGuestId()
  if (existing) return existing
  const id = createGuestId()
  setGuestId(id)
  return id
}

/** 未登录下单时附带的身份字段（无 ref 且无已建档 guest_id 时不传，走匿名单） */
export function buildGuestOrderFields() {
  const ref = getPendingRef()
  const guestId = getGuestId()
  const fields = {}

  if (ref) {
    fields.ref = ref
    fields.guest_id = guestId || getOrCreateGuestId()
    return fields
  }

  if (guestId) {
    fields.guest_id = guestId
  }

  return fields
}

async function postInviteBind(body) {
  const res = await fetch(`${pairsBase()}/invite/bind`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '邀请绑定失败' }
  }
  if (payload?.code && payload.code !== 200) {
    throw { code: payload.code, msg: payload?.msg || '邀请绑定失败' }
  }
  return payload?.data || {}
}

/** 并发去重：同一时刻只发一次 bind 请求 */
let bindInFlight = null

/**
 * 接受邀请码并绑定上级（/?ref= 打开时调用）
 * @param {string} [explicitRef] 路由传入的 ref，优先于 URL
 */
export async function bindInvite(explicitRef) {
  const ref = explicitRef ? savePendingRef(explicitRef) : captureRefFromUrl()
  if (!ref) return null

  if (bindInFlight) {
    return bindInFlight
  }

  bindInFlight = (async () => {
    const guestId = getGuestId() || undefined
    const data = await postInviteBind({
      ref,
      ...(guestId ? { guest_id: guestId } : {}),
    })

    if (data?.guest_id) setGuestId(data.guest_id)
    return data
  })().finally(() => {
    bindInFlight = null
  })

  return bindInFlight
}

/** @deprecated 请使用 bindInvite；保留别名兼容 */
export async function maybeInitGuestProfile(explicitRef) {
  return bindInvite(explicitRef)
}
