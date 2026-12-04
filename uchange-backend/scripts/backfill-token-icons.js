/**
 * 一次性：把库里已有 image（上游 URL）下载到本地（缺失或路径不一致时补全），并写回 localImage。
 * 在 uchange-backend 目录执行: node scripts/backfill-token-icons.js
 *
 * 环境变量（可选）:
 *   ICON_DIR          本地保存目录，默认 ../public/icons
 *   ICON_PUBLIC_BASE  对外访问前缀，默认 /icons
 */

'use strict'

const path = require('path')
const mongoose = require('mongoose')
const { DBHOST, DBPORT, DBNAME } = require('../config/config.js')
const {
  syncMissingTokenIconsOnce,
  DEFAULT_PUBLIC_BASE,
} = require('../services/changelly/tokenIconSyncTask')

const ICON_DIR = path.resolve(__dirname, process.env.ICON_DIR || '../public/icons')
const ICON_PUBLIC_BASE = (process.env.ICON_PUBLIC_BASE || DEFAULT_PUBLIC_BASE).replace(/\/$/, '')

;(async () => {
  await mongoose.connect(`mongodb://${DBHOST}:${DBPORT}/${DBNAME}`)
  console.log('已连接 MongoDB')

  const stats = await syncMissingTokenIconsOnce({
    iconDir: ICON_DIR,
    publicBase: ICON_PUBLIC_BASE,
    onProgress: (s) => {
      if (s.ok % 50 === 0) console.log('进度 ok=', s.ok)
    },
  })

  console.log('完成', stats)
  await mongoose.disconnect()
  console.log('已断开连接')
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
