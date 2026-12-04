import { pairsBase } from './shared.js'

async function postAuth(path, body) {
  const res = await fetch(`${pairsBase()}/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200 && payload.code !== 201) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload?.data || {}
}

/** POST /api/auth/register */
export function register({ username, password, ref, guest_id }) {
  const body = { username, password }
  if (ref) body.ref = String(ref).trim().toUpperCase()
  if (guest_id) body.guest_id = guest_id
  return postAuth('register', body)
}

/** POST /api/auth/login */
export function loginApi({ username, password }) {
  return postAuth('login', { username, password })
}
