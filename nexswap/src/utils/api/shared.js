/**
 * API 公共能力：
 * 1) 管理不同后端的 base URL
 * 2) 提供统一的 HTTP 请求封装与错误处理
 */
const API_KEY = 'YOUR_CHANGENOW_API_KEY'

export function changenowBase() {
  if (import.meta.env.VITE_CHANGENOW_BASE) return import.meta.env.VITE_CHANGENOW_BASE
  return import.meta.env.DEV ? '/proxy-changenow' : 'https://api.changenow.io/v2'
}

export function coingeckoBase() {
  if (import.meta.env.VITE_COINGECKO_BASE) return import.meta.env.VITE_COINGECKO_BASE
  return import.meta.env.DEV ? '/proxy-coingecko' : 'https://api.coingecko.com/api/v3'
}

export function pairsBase() {
  if (import.meta.env.VITE_PAIRS_BASE) return import.meta.env.VITE_PAIRS_BASE
  return import.meta.env.DEV ? '/proxy-pairs' : '/api'
}

export async function request(method, path, data = null) {
  const url = changenowBase() + path
  const opts = {
    method: method.toUpperCase(),
    headers: {
      'Content-Type': 'application/json',
      'x-changenow-api-key': API_KEY,
    },
  }
  if (data) opts.body = JSON.stringify(data)
  const res = await fetch(url, opts)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw { code: res.status, msg: body?.message || 'Request failed' }
  return body
}
