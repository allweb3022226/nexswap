'use strict'

const { fetchTopMarketsByCap } = require('./coingeckoClient')
const MarketCoinModel = require('../../models/MarketCoinModel')

// 把大数字成交量格式化成 K/M/B/T，便于前端显示
function formatVolumeUsd(value) {
  const n = Number(value || 0)
  if (!Number.isFinite(n) || n <= 0) return '$0'

  const units = [
    { v: 1e12, s: 'T' },
    { v: 1e9, s: 'B' },
    { v: 1e6, s: 'M' },
    { v: 1e3, s: 'K' },
  ]

  for (const u of units) {
    if (n >= u.v) {
      const num = n / u.v
      const digits = num < 10 ? 2 : (num < 100 ? 1 : 0)
      return `$${num.toFixed(digits)}${u.s}`
    }
  }

  return `$${Math.round(n)}`
}

function toDbDoc(c) {
  const volumeRaw = Number(c.total_volume || 0)
  return {
    coinId: String(c.id || ''),
    symbol: String(c.symbol || '').toUpperCase(),
    name: String(c.name || ''),
    icon: String(c.image || ''),
    priceUsd: Number(c.current_price || 0),
    change24h: Number(c.price_change_percentage_24h || 0),
    volume24hRaw: volumeRaw,
    volume24hText: formatVolumeUsd(volumeRaw),
    marketCapRank: Number(c.market_cap_rank || 0),
    updatedAt: new Date(),
  }
}

// 同步一次：从上游拉取数据并写入数据库
async function syncMarketOnce(limit = 1000) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 1000, 1000))
  const list = await fetchTopMarketsByCap(safeLimit)

  const ops = list.map((item) => {
    const doc = toDbDoc(item)
    return {
      updateOne: {
        filter: { coinId: doc.coinId },
        update: { $set: doc },
        upsert: true,
      },
    }
  })

  const result = ops.length
    ? await MarketCoinModel.bulkWrite(ops, { ordered: false })
    : null
  //console.log(result);
  
  return {
    fetched: list.length,
    matched: Number(result?.matchedCount || 0),
    modified: Number(result?.modifiedCount || 0),
    upserted: Number(result?.upsertedCount || 0),
  }
}

// 启动定时任务：默认每 5 分钟同步一次
function startMarketSyncTask() {
  const enabled = String(process.env.MARKET_SYNC_ENABLED || 'true').toLowerCase() !== 'false'
  if (!enabled) {
    console.log('[market-sync] disabled by MARKET_SYNC_ENABLED=false')
    return
  }

  const intervalMs = Number(process.env.MARKET_SYNC_INTERVAL_MS || 5 * 60 * 1000)
  const limit = Math.max(1, Math.min(Number(process.env.MARKET_SYNC_LIMIT || 1000), 1000))

  let running = false

  const run = async () => {
    // 上一次还没结束就跳过，避免并发重复同步
    if (running) return
    running = true
    try {
      const info = await syncMarketOnce(limit)
      console.log('行情同步成功', info)
    } catch (e) {
      console.error('行情同步失败 :', e?.message || e)
    } finally {
      running = false
    }
  }

  // 服务启动后先同步一次，再进入定时循环
  run()
  setInterval(run, intervalMs) //node内置定时器API
  console.log(`开始同步行情..., 同步间隔:${intervalMs}ms, 同步数据条数:${limit}`)
}

module.exports = {
  syncMarketOnce,
  startMarketSyncTask,
}

