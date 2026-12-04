/**
 * 将库里的 localImage 转成页面可用的 img src。
 * 开发环境：若 localImage 为绝对 URL 且路径为 /icons/...，改为同源相对路径，
 * 由 Vite 代理到本机 myprogram（Express static），避免请求线上域名导致无图。
 */
export function resolveTokenIconUrl(localImage) {
  const s = String(localImage || '').trim()
  if (!s) return ''
  if (s.startsWith('/icons/')) return s
  if (!import.meta.env.DEV) return s
  try {
    const u = new URL(s)
    if (u.pathname.startsWith('/icons/')) {
      return `${u.pathname}${u.search || ''}`
    }
  } catch {
    /* 非合法绝对 URL 时原样返回 */
  }
  return s
}

/**
 * 行情 localIcon → img src（逻辑同 resolveTokenIconUrl，路径为 /market-icons/）
 */
export function resolveMarketIconUrl(localIcon) {
  const s = String(localIcon || '').trim()
  if (!s) return ''
  if (s.startsWith('/market-icons/')) return s
  if (!import.meta.env.DEV) return s
  try {
    const u = new URL(s)
    if (u.pathname.startsWith('/market-icons/')) {
      return `${u.pathname}${u.search || ''}`
    }
  } catch {
    /* 非合法绝对 URL 时原样返回 */
  }
  return s
}
