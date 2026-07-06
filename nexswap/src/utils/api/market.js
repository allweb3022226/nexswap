/**
 * 行情 API：
 * 通过 CoinGecko 获取币价和 24h 涨跌幅，
 * 供首页行情条和金额折算使用。
 */
import { coingeckoBase, pairsBase } from './shared.js'

const COINGECKO_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  BNB: 'binancecoin',
  SOL: 'solana',
  XRP: 'ripple',
  USDC: 'usd-coin',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  TRX: 'tron',
  MATIC: 'matic-network',
  DOT: 'polkadot',
}

export async function getUsdPrices(symbols) {
  const ids = symbols
    .map((s) => COINGECKO_IDS[s.toUpperCase()])
    .filter(Boolean)
    .join(',')

  const url = `${coingeckoBase()}/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`
  const res = await fetch(url)
  if (!res.ok) throw new Error('CoinGecko request failed')
  const data = await res.json()
  const result = {}
  symbols.forEach((sym) => {
    const id = COINGECKO_IDS[sym.toUpperCase()]
    if (id && data[id]) {
      result[sym.toUpperCase()] = {
        usd: data[id].usd,
        change24h: data[id].usd_24h_change || 0,
      }
    }
  })
  return result
}

/**
 * 从自有后端读取精简行情:
 * - localIcon（优先）/ icon、name、priceUsd、change24h
 * - 支持 stale 与 updatedAt
 */
export async function getSimpleMarket() {
  const url = `${pairsBase()}/market/simple`
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  })
  const body = await res.json().catch(() => ({}))

  if (!res.ok) {
    throw {
      code: body?.code || res.status,
      msg: body?.msg || body?.message || 'Market request failed',
    }
  }
  if (body?.code !== 200) {
    throw {
      code: body?.code || 500,
      msg: body?.msg || 'Market request failed',
    }
  }

  return {
    list: Array.isArray(body?.data) ? body.data : [],
    updatedAt: Number(body?.updatedAt || 0),
    stale: Boolean(body?.stale),
  }
}
