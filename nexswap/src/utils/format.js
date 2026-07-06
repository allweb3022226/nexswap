import { showToast } from 'vant'

export function fmtUsd(value) {
  if (value === null || value === undefined) return '$—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '$—'
  if (n >= 1000) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (n >= 1) return '$' + n.toFixed(2)
  if (n >= 0.01) return '$' + n.toFixed(4)
  if (n >= 0.0001) return '$' + n.toFixed(6)

  // 超低价币种提升到 8 位，并去除尾随 0，避免全部显示为 $0.0000
  const compact = n.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')
  return '$' + (compact || '0')
}

export function fmtAmount(value, symbol = '') {
  if (!value || isNaN(value)) return '0'
  const v = parseFloat(value)
  let str
  if (v >= 10000) str = v.toFixed(2)
  else if (v >= 1) str = v.toFixed(4)
  else str = v.toFixed(6)
  return symbol ? `${str} ${symbol}` : str
}

export function truncateDecimal(value, decimals = 4) {
  const n = Number(value)
  if (!Number.isFinite(n)) {
    return '0.' + '0'.repeat(decimals)
  }
  const factor = 10 ** decimals
  const truncated = Math.trunc(n * factor) / factor
  return truncated.toFixed(decimals)
}

export function fmtChange(change) {
  if (change === null || change === undefined) return '—'
  const sign = change >= 0 ? '+' : ''
  return `${sign}${change.toFixed(2)}%`
}

export function shortAddress(addr) {
  if (!addr || addr.length < 12) return addr
  return addr.slice(0, 6) + '...' + addr.slice(-4)
}

export function fmtDate(ts) {
  const d = new Date(ts)
  return (
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
    ' ' +
    d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  )
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    showToast({ message: 'Copied', position: 'bottom' })
  } catch {
    showToast({ message: 'Copy failed', position: 'bottom' })
  }
}
