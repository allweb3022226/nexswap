/**
 * 一次性：把库里已有 image（上游 URL）下载到本地，并写回 localImage。
 * 在 myprogram 目录执行: node scripts/backfill-token-icons.js
 *
 * 环境变量（可选）:
 *   ICON_DIR          本地保存目录，默认 ../public/icons
 *   ICON_PUBLIC_BASE  对外访问前缀，默认 https://www.nexswap.cc/icons
 */

'use strict'

const path = require('path')
const mongoose = require('mongoose')
const { DBHOST, DBPORT, DBNAME } = require('../config/config.js')
const TokenInfoModel = require('../models/TokenInfoModel')
const { syncTokenIconFromUpstream } = require('../services/changelly/tokenIconSyncTask')

const ICON_DIR = path.resolve(__dirname, process.env.ICON_DIR || '../public/icons')
const ICON_PUBLIC_BASE = (process.env.ICON_PUBLIC_BASE || 'https://www.nexswap.cc/icons').replace(/\/$/, '')

;(async () => {
  await mongoose.connect(`mongodb://${DBHOST}:${DBPORT}/${DBNAME}`)
  console.log('已连接 MongoDB')

  const filter = {
    image: { $regex: /^https:\/\// },
    $or: [{ localImage: { $exists: false } }, { localImage: null }, { localImage: '' }],
  }
  const list = await TokenInfoModel.find(filter)
    .select({ uniqueKey: 1, image: 1, localImage: 1 })
    .lean()

  console.log('待处理条数:', list.length)

  let ok = 0
  let skip = 0
  let fail = 0

  for (const doc of list) {
    const imageUrl = String(doc.image || '').trim()
    const r = await syncTokenIconFromUpstream({
      imageUrl,
      filter: { _id: doc._id },
      iconDir: ICON_DIR,
      publicBase: ICON_PUBLIC_BASE,
    })

    if (!r.ok) {
      if (r.reason === 'skip') {
        skip += 1
        console.warn('[skip]', doc.uniqueKey, r.message, imageUrl)
      } else {
        fail += 1
        console.error('[fail]', doc.uniqueKey, r.message)
      }
      continue
    }

    ok += 1
    if (ok % 50 === 0) console.log('进度 ok=', ok)
  }

  console.log('完成', { ok, skip, fail })
  await mongoose.disconnect()
  console.log('已断开连接')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
