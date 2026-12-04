'use strict'

/**
 * Changelly 代币图标：单文件内完成「解析上游 URL → 下载到 public/icons → 写库 localImage」
 * 以及「定时扫描缺 localImage 的文档并补全」。
 *
 * 被谁使用：
 *   - bin/www 调用 startTokenIconSyncTask（可选开启）
 *   - scripts/backfill-token-icons.js 调用 syncTokenIconFromUpstream 做一次性补全
 *   - 其它模块可 require 本文件中的单个函数（例如仅批量补全）
 *
 * 环境变量（均可选）：
 *   ICON_DIR                 图标落盘目录；未设则用 DEFAULT_ICON_DIR（myprogram/public/icons）
 *   ICON_PUBLIC_BASE         写入 Mongo 的 localImage 前缀，如 https://www.nexswap.cc/icons
 *   ICON_SYNC_ENABLED        是否启动进程内定时任务；默认 false，设为 true 才跑
 *   ICON_SYNC_INTERVAL_MS    定时间隔，未配置时默认 1 小时；最小 60_000（1 分钟），防止误配过密
 *
 * 每轮定时任务会处理当时库内「全部」仍缺 localImage 的匹配文档（无条数上限），单轮可能较长。
 */

const path = require('path')
const fs = require('fs').promises
const TokenInfoModel = require('../../models/TokenInfoModel')

/** 未配置 ICON_DIR 时：相对本文件所在 services/changelly → 上两级为 myprogram，再 public/icons */
const DEFAULT_ICON_DIR = path.resolve(__dirname, '../../public/icons')
/** 未配置 ICON_PUBLIC_BASE 时写入库的默认对外图标根路径（同源相对路径，需与 Nginx/Caddy 静态托管一致） */
const DEFAULT_PUBLIC_BASE = '/icons'
/** 定时任务默认间隔：1 小时（可用 ICON_SYNC_INTERVAL_MS 覆盖） */
const DEFAULT_INTERVAL_MS = 1 * 60 * 60 * 1000

// ---------------------------------------------------------------------------
// 工具：从上游 image URL 得到安全文件名（仅 https + 常见图片后缀）
// ---------------------------------------------------------------------------

/**
 * 从上游地址解析出用于磁盘文件名的 basename（如 xdc.png）。
 * 不合法时返回 null，由调用方记 skip。
 *
 * @param {string} imageUrl
 * @returns {string|null}
 */
function parseIconBasename(imageUrl) {
  const s = String(imageUrl || '').trim()
  if (!s) return null
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:') return null
    const base = path.posix.basename(u.pathname)
    if (!base || !/\.(png|jpg|jpeg|webp|gif|svg)$/i.test(base)) return null
    return base
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// 核心：单条代币 — 按需下载 + 更新 localImage
// ---------------------------------------------------------------------------

/**
 * 生成图标下载候选地址列表：
 * 若为 Changelly 默认单色地址（cdn.changelly.com/icons/...），
 * 优先尝试彩色版本（/icons-colored/...），失败后再回退原地址。
 *
 * @param {string} imageUrl
 * @returns {string[]}
 */
function buildCandidateUrls(imageUrl) {
  try {
    const u = new URL(imageUrl)
    if (u.hostname === 'cdn.changelly.com' && u.pathname.startsWith('/icons/')) {
      const colored = new URL(imageUrl)
      colored.pathname = '/icons-colored/' + u.pathname.slice('/icons/'.length)
      return [colored.toString(), imageUrl]
    }
  } catch {
    /* ignore */
  }
  return [imageUrl]
}

/**
 * 从候选地址列表依次尝试拉取图片二进制内容（单次 25s 超时）。
 *
 * @param {string[]} urls
 * @returns {Promise<{ ok: true; buf: Buffer } | { ok: false; message: string }>}
 */
async function fetchFirstAvailableIcon(urls) {
  let lastMessage = 'download failed'
  for (const url of urls) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 25000)
    try {
      const res = await fetch(url, { signal: ctrl.signal })
      if (!res.ok) {
        lastMessage = `HTTP ${res.status}`
        continue
      }
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 32) {
        lastMessage = 'body too small'
        continue
      }
      return { ok: true, buf }
    } catch (e) {
      lastMessage = e instanceof Error ? e.message : String(e)
    } finally {
      clearTimeout(timer)
    }
  }
  return { ok: false, message: lastMessage }
}

/**
 * 根据上游 imageUrl 下载图标（本地已有同名文件则跳过下载），并 updateOne 写入 localImage。
 * 不抛异常，统一用返回值表示 skip / fail / ok，便于定时任务与脚本统计。
 *
 * @param {object} opts
 * @param {string} opts.imageUrl 上游完整 https 地址（如 cdn.changelly.com/.../xxx.png）
 * @param {object} opts.filter Mongo updateOne 的查询条件，如 { uniqueKey } 或 { _id }
 * @param {string} [opts.iconDir] 覆盖默认落盘目录
 * @param {string} [opts.publicBase] 覆盖默认写入库的 URL 前缀
 * @param {object} [opts.model] 默认 TokenInfoModel，测试时可注入假 Model
 * @returns {Promise<
 *   | { ok: true; localImage: string; downloaded: boolean }
 *   | { ok: false; reason: 'skip' | 'fail'; message: string; error?: Error }
 * >}
 */
async function syncTokenIconFromUpstream(opts) {
  const imageUrl = String(opts?.imageUrl || '').trim()
  const filter = opts?.filter
  if (!filter || typeof filter !== 'object' || Object.keys(filter).length === 0) {
    return { ok: false, reason: 'fail', message: '缺少 filter（updateOne 条件）' }
  }

  const iconDir = path.resolve(String(opts.iconDir || process.env.ICON_DIR || DEFAULT_ICON_DIR))
  const publicBase = String(opts.publicBase || process.env.ICON_PUBLIC_BASE || DEFAULT_PUBLIC_BASE).replace(
    /\/$/,
    ''
  )
  const Model = opts.model || TokenInfoModel

  const basename = parseIconBasename(imageUrl)
  if (!basename) {
    return { ok: false, reason: 'skip', message: '非 https 或无法解析为图片文件名' }
  }

  const destPath = path.join(iconDir, basename)

  try {
    let downloaded = false
    try {
      await fs.access(destPath)
      // 文件已存在：不再请求上游，只保证库里 localImage 与约定 URL 一致
    } catch {
      // 本地无文件：优先拉取彩色版（/icons-colored/），失败时回退原地址
      const fetched = await fetchFirstAvailableIcon(buildCandidateUrls(imageUrl))
      if (!fetched.ok) {
        return { ok: false, reason: 'fail', message: fetched.message }
      }
      await fs.mkdir(path.dirname(destPath), { recursive: true })
      await fs.writeFile(destPath, fetched.buf)
      downloaded = true
    }

    const localImage = `${publicBase}/${basename}`
    const ur = await Model.updateOne(filter, { $set: { localImage } })
    if (ur.matchedCount === 0) {
      return { ok: false, reason: 'fail', message: 'updateOne 未匹配到文档' }
    }

    return { ok: true, localImage, downloaded }
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e))
    return { ok: false, reason: 'fail', message: err.message, error: err }
  }
}

// ---------------------------------------------------------------------------
// 查询：仍缺本地图标 URL 的文档（与 backfill 脚本条件对齐）
// ---------------------------------------------------------------------------

/**
 * Mongo 查询条件：有 https 的 image，且 localImage 未设置或为空。
 * 导出供脚本或其它服务复用，避免条件散落多处。
 *
 * @returns {object} Mongoose filter
 */
function missingIconFilter() {
  return {
    image: { $regex: /^https:\/\// },
    $or: [{ localImage: { $exists: false } }, { localImage: null }, { localImage: '' }],
  }
}

// ---------------------------------------------------------------------------
// 批量：执行一轮补全（供定时任务调用，也可单独 require 后手动调一次）
// ---------------------------------------------------------------------------

/**
 * 读取本地图标目录中已存在的文件名集合，用于判断磁盘是否缺图。
 * 目录不存在时返回空 Set。
 *
 * @param {string} iconDir
 * @returns {Promise<Set<string>>}
 */
async function readExistingIconNames(iconDir) {
  try {
    const names = await fs.readdir(iconDir)
    return new Set(names)
  } catch {
    return new Set()
  }
}

/**
 * 流式遍历库中带 https image 的文档：
 * 当「本地磁盘缺少对应文件」或「库中 localImage 与当前 publicBase 不一致」时，
 * 调用 syncTokenIconFromUpstream 补齐文件并更新 localImage；两者都满足则跳过。
 *
 * @param {object} [opts]
 * @param {string} [opts.iconDir] 覆盖默认落盘目录
 * @param {string} [opts.publicBase] 覆盖默认写入库的 URL 前缀
 * @param {(stats: object) => void} [opts.onProgress] 进度回调
 * @returns {Promise<{
 *   attempted: number,
 *   ok: number,
 *   skip: number,
 *   fail: number,
 *   alreadySynced: number
 * }>}
 */
async function syncMissingTokenIconsOnce(opts = {}) {
  const iconDir = path.resolve(String(opts.iconDir || process.env.ICON_DIR || DEFAULT_ICON_DIR))
  const publicBase = String(opts.publicBase || process.env.ICON_PUBLIC_BASE || DEFAULT_PUBLIC_BASE).replace(
    /\/$/,
    ''
  )
  const existingFiles = await readExistingIconNames(iconDir)

  const stats = {
    attempted: 0,
    ok: 0,
    skip: 0,
    fail: 0,
    alreadySynced: 0,
  }

  const cursor = TokenInfoModel.find({ image: { $regex: /^https:\/\// } })
    .select({ uniqueKey: 1, image: 1, localImage: 1 })
    .sort({ uniqueKey: 1 })
    .lean()
    .cursor()

  for await (const doc of cursor) {
    const imageUrl = String(doc.image || '').trim()
    if (!imageUrl) continue
    const basename = parseIconBasename(imageUrl)
    if (!basename) {
      stats.skip += 1
      continue
    }

    const expectedLocalImage = `${publicBase}/${basename}`
    if (existingFiles.has(basename) && doc.localImage === expectedLocalImage) {
      stats.alreadySynced += 1
      continue
    }

    stats.attempted += 1
    try {
      const r = await syncTokenIconFromUpstream({
        imageUrl,
        filter: { uniqueKey: doc.uniqueKey },
        iconDir,
        publicBase,
      })
      if (r.ok) {
        stats.ok += 1
        existingFiles.add(basename)
        if (typeof opts.onProgress === 'function') {
          opts.onProgress(stats)
        }
      } else if (r.reason === 'skip') {
        stats.skip += 1
      } else {
        stats.fail += 1
        console.warn('[icon-sync]', doc.uniqueKey, r.message)
      }
    } catch (e) {
      stats.fail += 1
      console.warn('[icon-sync]', doc.uniqueKey, e && e.message ? e.message : e)
    }
  }

  return stats
}

// ---------------------------------------------------------------------------
// 定时：进程内 setInterval（由 bin/www 启动；未启用则只打一行日志）
// ---------------------------------------------------------------------------

/**
 * 启动后先立即执行一轮 syncMissingTokenIconsOnce，再按间隔重复。
 * 使用 running 标志防止上一轮未结束时叠跑。
 */
function startTokenIconSyncTask() {
  const enabled = String(process.env.ICON_SYNC_ENABLED || 'false').toLowerCase() === 'true'
  if (!enabled) {
    console.log('[icon-sync] 未启用（设置 ICON_SYNC_ENABLED=true 后重启）')
    return
  }

  const intervalMs = Math.max(60_000, Number(process.env.ICON_SYNC_INTERVAL_MS || DEFAULT_INTERVAL_MS))

  let running = false

  const run = async () => {
    if (running) {
      console.log('[icon-sync] 跳过：上一轮仍在执行')
      return
    }
    running = true
    try {
      const info = await syncMissingTokenIconsOnce()
      console.log('[icon-sync] 本轮完成', info)
    } catch (e) {
      console.error('[icon-sync] 本轮失败', e?.message || e)
    } finally {
      running = false
    }
  }

  run()
  setInterval(run, intervalMs)
  console.log(`[icon-sync] 已启动，间隔 ${intervalMs}ms，每轮处理全部缺图记录（无条数上限）`)
}

module.exports = {
  parseIconBasename,
  syncTokenIconFromUpstream,
  missingIconFilter,
  syncMissingTokenIconsOnce,
  startTokenIconSyncTask,
  DEFAULT_ICON_DIR,
  DEFAULT_PUBLIC_BASE,
}
