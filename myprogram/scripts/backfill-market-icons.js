/**
 * 一次性：把 marketcoin 表里已有远程 icon 下载到本地，并写回 localIcon。
 * 在 myprogram 目录执行: node scripts/backfill-market-icons.js
 *
 * 环境变量（可选）:
 *   MARKET_ICON_DIR          本地保存目录，默认 public/market-icons
 *   MARKET_ICON_PUBLIC_BASE  对外访问前缀
 *   MARKET_ICON_DOWNLOAD_DELAY_MS  每条间隔毫秒数，默认 200
 */

'use strict'

const mongoose = require('mongoose')
const { DBHOST, DBPORT, DBNAME } = require('../config/config.js')
const {
  MISSING_MARKET_ICON_FILTER,
  syncMarketIconFromUpstream,
} = require('../services/market/marketIconSyncTask')

const delayMs = Math.max(0, Number(process.env.MARKET_ICON_DOWNLOAD_DELAY_MS || 200))

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

;(async () => {
  await mongoose.connect(`mongodb://${DBHOST}:${DBPORT}/${DBNAME}`)
  console.log('已连接 MongoDB')

  const MarketCoinModel = require('../models/MarketCoinModel')
  const filter = MISSING_MARKET_ICON_FILTER
  const list = await MarketCoinModel.find(filter)
    .select({ coinId: 1, icon: 1, localIcon: 1 })
    .sort({ marketCapRank: 1 })
    .lean()

  console.log('待处理条数:', list.length)

  let ok = 0
  let skip = 0
  let fail = 0

  for (const doc of list) {
    const coinId = String(doc.coinId || '').trim()
    const imageUrl = String(doc.icon || '').trim()

    const result = await syncMarketIconFromUpstream({
      coinId,
      imageUrl,
      filter: { coinId },
    })

    if (!result.ok) {
      if (result.reason === 'skip') {
        skip += 1
        console.warn('[skip]', coinId, result.message, imageUrl)
      } else {
        fail += 1
        console.error('[fail]', coinId, result.message)
      }
    } else {
      ok += 1
      if (ok % 50 === 0) console.log('进度 ok=', ok)
    }

    if (delayMs > 0) await sleep(delayMs)
  }

  console.log('完成', { ok, skip, fail })
  await mongoose.disconnect()
  console.log('已断开连接')
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
