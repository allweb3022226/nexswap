'use strict'

/**
 * 市场行情代币图标本地化
 *
 * 做什么：
 *   把 CoinGecko 远程 icon 下载到 public/market-icons/，并把可访问地址写入 localIcon
 *
 * 整体顺序（先读这个）：
 *   1. 行情 syncTask 写入远程 icon
 *   2. 本文件扫描「有 icon、还没有 localIcon」的币
 *   3. 逐条下载 → 落盘 → 写库
 *   4. 前端 /api/market/simple 优先返回 localIcon
 *
 * 谁在用：
 *   - bin/www → startMarketIconSyncTask()
 *   - scripts/backfill-market-icons.js → syncMissingMarketIconsOnce() 或 syncMarketIconFromUpstream()
 *
 * 环境变量（均可选）：
 *   MARKET_ICON_SYNC_ENABLED=true     开启定时任务（默认 false）
 *   MARKET_ICON_DIR=public/market-icons
 *   MARKET_ICON_PUBLIC_BASE=/market-icons
 *   MARKET_ICON_SYNC_INTERVAL_MS=3600000
 *   MARKET_ICON_DOWNLOAD_DELAY_MS=200
 */

const path = require('path')
const fs = require('fs').promises
const MarketCoinModel = require('../../models/MarketCoinModel')

// ---------------------------------------------------------------------------
// 配置常量（一般不用改，用环境变量覆盖即可）
// ---------------------------------------------------------------------------

const MYPROGRAM_ROOT = path.resolve(__dirname, '../..')
const DEFAULT_ICON_DIR = path.join(MYPROGRAM_ROOT, 'public', 'market-icons')
const DEFAULT_PUBLIC_BASE = '/market-icons'
const DEFAULT_INTERVAL_MS = 1 * 60 * 60 * 1000
const DEFAULT_DOWNLOAD_DELAY_MS = 200

/** 查库条件：有 https 远程图，且 localIcon 还没填 */
const MISSING_MARKET_ICON_FILTER = {
  icon: { $regex: /^https:\/\// },
  $or: [
    { localIcon: { $exists: false } },
    { localIcon: null },
    { localIcon: '' },
  ],
}

// ---------------------------------------------------------------------------
// 单条下载：供批量任务和 backfill 脚本调用
// ---------------------------------------------------------------------------

/**
 * 下载一条币图标并写 localIcon。
 * 成功：{ ok: true, localIcon }
 * 失败：{ ok: false, reason: 'skip'|'fail', message }
 */
async function syncMarketIconFromUpstream(opts) {
  // 步骤 1：取出参数
  const coinId = String(opts?.coinId || '').trim()
  const imageUrl = String(opts?.imageUrl || '').trim()
  const filter = opts?.filter
  const Model = opts.model || MarketCoinModel

  // 步骤 2：基础校验
  if (!coinId) {
    return { ok: false, reason: 'fail', message: '缺少 coinId' }
  }
  if (!filter || typeof filter !== 'object' || Object.keys(filter).length === 0) {
    return { ok: false, reason: 'fail', message: '缺少 filter（updateOne 条件）' }
  }

  // 步骤 3：远程地址必须是 https
  let isHttpsIcon = false
  try {
    const u = new URL(imageUrl)
    isHttpsIcon = u.protocol === 'https:'
  } catch {
    isHttpsIcon = false
  }
  if (!isHttpsIcon) {
    return { ok: false, reason: 'skip', message: 'icon 不是合法的 https 地址' }
  }

  // 步骤 4：图标保存目录（相对路径相对 myprogram 根目录）
  const iconDirRaw = String(opts.iconDir || process.env.MARKET_ICON_DIR || DEFAULT_ICON_DIR).trim()
  const iconDir = path.isAbsolute(iconDirRaw)
    ? path.resolve(iconDirRaw)
    : path.resolve(MYPROGRAM_ROOT, iconDirRaw || 'public/market-icons')

  // 步骤 5：写入数据库用的对外 URL 前缀
  const publicBase = String(
    opts.publicBase || process.env.MARKET_ICON_PUBLIC_BASE || DEFAULT_PUBLIC_BASE
  ).replace(/\/$/, '')

  // 步骤 6：从远程 URL 猜扩展名，猜不到就用 png
  let ext = 'png'
  try {
    const pathname = new URL(imageUrl).pathname
    const match = pathname.match(/\.(png|jpe?g|webp|gif|svg)$/i)
    if (match) {
      ext = match[1].toLowerCase().replace('jpeg', 'jpg')
    }
  } catch {
    // 保持默认 png
  }

  // 步骤 7：用 coinId 拼本地文件名（coinId 在库里唯一，比用上游文件名更稳）
  const safeId = coinId.toLowerCase().replace(/[^a-z0-9_-]/g, '')
  if (!safeId) {
    return { ok: false, reason: 'skip', message: '无法生成本地文件名' }
  }
  const filename = `${safeId}.${ext}`
  const destPath = path.join(iconDir, filename)

  try {
    // 步骤 8：从上游下载（25 秒超时；每次都会覆盖同名旧文件）
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 25000)

    let buffer
    try {
      const response = await fetch(imageUrl, { signal: controller.signal })
      if (!response.ok) {
        return { ok: false, reason: 'fail', message: `HTTP ${response.status}` }
      }
      buffer = Buffer.from(await response.arrayBuffer())
    } finally {
      clearTimeout(timer)
    }

    // 步骤 9：校验文件大小并写入磁盘
    if (buffer.length < 32) {
      return { ok: false, reason: 'fail', message: '图片内容过小，可能不是有效文件' }
    }
    await fs.mkdir(iconDir, { recursive: true })
    await fs.writeFile(destPath, buffer)

    // 步骤 10：下载成功后再写库 localIcon
    const localIcon = `${publicBase}/${filename}`
    const updateResult = await Model.updateOne(filter, { $set: { localIcon } })
    if (updateResult.matchedCount === 0) {
      return { ok: false, reason: 'fail', message: 'updateOne 未匹配到文档' }
    }

    return { ok: true, localIcon }
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    return { ok: false, reason: 'fail', message: err.message, error: err }
  }
}

// ---------------------------------------------------------------------------
// 批量跑一轮：查出所有缺图记录，逐条下载
// ---------------------------------------------------------------------------

async function syncMissingMarketIconsOnce() {
  const filter = MISSING_MARKET_ICON_FILTER

  // 步骤 1：本轮开始前，统计还有多少条待处理
  let pendingEstimate = null
  try {
    pendingEstimate = await MarketCoinModel.countDocuments(filter)
  } catch {
    pendingEstimate = null
  }

  const stats = {
    attempted: 0,
    ok: 0,
    skip: 0,
    fail: 0,
    pendingEstimate,
  }

  // 步骤 2：读环境变量里的下载间隔
  const downloadDelayMs = Math.max(
    0,
    Number(process.env.MARKET_ICON_DOWNLOAD_DELAY_MS || DEFAULT_DOWNLOAD_DELAY_MS)
  )

  // 步骤 3：按市值排名从小到大，逐条处理
  const cursor = MarketCoinModel.find(filter)
    .select({ coinId: 1, icon: 1 })
    .sort({ marketCapRank: 1 })
    .lean()
    .cursor()

  for await (const doc of cursor) {
    const coinId = String(doc.coinId || '').trim()
    const imageUrl = String(doc.icon || '').trim()
    if (!coinId || !imageUrl) continue

    stats.attempted += 1

    // 步骤 3.1：下载并写库
    try {
      const result = await syncMarketIconFromUpstream({
        coinId,
        imageUrl,
        filter: { coinId },
      })

      if (result.ok) {
        stats.ok += 1
      } else if (result.reason === 'skip') {
        stats.skip += 1
      } else {
        stats.fail += 1
        console.warn('[market-icon-sync]', coinId, result.message)
      }
    } catch (error) {
      stats.fail += 1
      console.warn('[market-icon-sync]', coinId, error?.message || error)
    }

    // 步骤 3.2：每条之间暂停，减轻 CDN 压力
    if (downloadDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, downloadDelayMs))
    }
  }

  // 步骤 4：返回本轮统计
  return stats
}

// ---------------------------------------------------------------------------
// 定时任务入口：bin/www 启动时调用
// ---------------------------------------------------------------------------

function startMarketIconSyncTask() {
  // 步骤 1：没开开关就直接返回
  const enabled = String(process.env.MARKET_ICON_SYNC_ENABLED || 'false').toLowerCase() === 'true'
  if (!enabled) {
    console.log('[market-icon-sync] 未启用（设置 MARKET_ICON_SYNC_ENABLED=true 后重启）')
    return
  }

  // 步骤 2：定时间隔，最短 1 分钟
  const intervalMs = Math.max(
    60_000,
    Number(process.env.MARKET_ICON_SYNC_INTERVAL_MS || DEFAULT_INTERVAL_MS)
  )

  let running = false

  // 步骤 3：跑一轮批量补全
  const run = async () => {
    if (running) {
      console.log('[market-icon-sync] 跳过：上一轮仍在执行')
      return
    }

    running = true
    try {
      const info = await syncMissingMarketIconsOnce()
      console.log('[market-icon-sync] 本轮完成', info)
    } catch (error) {
      console.error('[market-icon-sync] 本轮失败', error?.message || error)
    } finally {
      running = false
    }
  }

  // 步骤 4：启动后先跑一轮，再按间隔重复
  run()
  setInterval(run, intervalMs)
  console.log(`[market图标同步本地] 已启动，间隔 ${intervalMs}ms`)
}

module.exports = {
  MISSING_MARKET_ICON_FILTER,
  syncMarketIconFromUpstream,
  syncMissingMarketIconsOnce,
  startMarketIconSyncTask,
  DEFAULT_ICON_DIR,
  DEFAULT_PUBLIC_BASE,
}
