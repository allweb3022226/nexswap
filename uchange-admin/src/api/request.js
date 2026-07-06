'use strict'

import { getToken } from '@/utils/auth.js'

export async function request(method, path, { body, query } = {}) {
  const token = getToken()
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  let url = `/api${path}`
  if (query && Object.keys(query).length) {
    const qs = new URLSearchParams()
    Object.entries(query).forEach(([k, v]) => {
      if (v !== '' && v != null) qs.set(k, String(v))
    })
    const s = qs.toString()
    if (s) url += `?${s}`
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body != null && method !== 'GET' ? JSON.stringify(body) : undefined,
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw { code: res.status, msg: payload?.msg || '请求失败' }
  }
  if (payload?.code && payload.code !== 200 && payload.code !== 201) {
    throw { code: payload.code, msg: payload?.msg || '请求失败' }
  }
  return payload
}
