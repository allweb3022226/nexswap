'use strict'

/**
 * CoinGecko 行情客户端
 *
 * 这个文件只做一件事：向 CoinGecko 拉取代币行情数据。
 *
 * 环境变量（写在 .env 里）：
 * - COINGECKO_API_KEY          API Key（没有也能调，但更容易被限流）
 * - COINGECKO_USE_PRO_API      填 true 用 Pro 域名，否则用 Demo 域名
 * - COINGECKO_PAGE_DELAY_MS    翻页间隔毫秒数，默认 1000，减轻 429 限流
 * - COINGECKO_RETRY_LIMIT      失败重试次数，默认 3
 *
 * 注意：baseUrl / headers 在「每次请求时」再读 env，
 * 避免 www 入口在 dotenv.config() 之前就加载本模块导致读不到配置。
 */

// ---------------------------------------------------------------------------
// 一、读取配置（每次请求时调用，不要缓存成模块级常量）
// ---------------------------------------------------------------------------

/** 步骤 1：根据环境变量选择 Demo 或 Pro 的 API 根地址 */
function cgBaseUrl() {
  const useProApi = String(process.env.COINGECKO_USE_PRO_API || '').toLowerCase() === 'true'

  if (useProApi) {
    return 'https://pro-api.coingecko.com/api/v3'
  }
  return 'https://api.coingecko.com/api/v3'
}

/** 步骤 2：根据 Demo / Pro 拼出对应的鉴权请求头 */
function cgAuthHeaders() {
  const apiKey = process.env.COINGECKO_API_KEY || ''
  if (!apiKey) {
    // 没配 Key 就不带头，CoinGecko 仍可能响应，但额度更紧
    return {}
  }

  const useProApi = String(process.env.COINGECKO_USE_PRO_API || '').toLowerCase() === 'true'
  if (useProApi) {
    return { 'x-cg-pro-api-key': apiKey }
  }
  return { 'x-cg-demo-api-key': apiKey }
}

// 翻页时等多久再请求下一页（毫秒）
const PAGE_DELAY_MS = Number(process.env.COINGECKO_PAGE_DELAY_MS || 1000)
// 单次请求最多重试几次
const RETRY_LIMIT = Number(process.env.COINGECKO_RETRY_LIMIT || 3)

// ---------------------------------------------------------------------------
// 二、小工具函数
// ---------------------------------------------------------------------------

/**
 * 把长数组切成多段，每段最多 size 个元素。
 * 例如 chunk(['a','b','c','d'], 2) => [['a','b'], ['c','d']]
 * CoinGecko 的 ids 参数一次最多约 50 个，所以要分批请求。
 */
function chunk(list, size = 50) {
  const groups = []
  for (let start = 0; start < list.length; start += size) {
    groups.push(list.slice(start, start + size))
  }
  return groups
}

/** 暂停若干毫秒，用于重试等待、翻页限流 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ---------------------------------------------------------------------------
// 三、带重试的 HTTP 请求
// ---------------------------------------------------------------------------

/**
 * 向 CoinGecko 发 GET 请求，期望返回「数组」格式的 JSON。
 *
 * 重试规则（新手版理解）：
 * - 成功且 body 是数组 → 直接返回
 * - 429（请求太频繁）或 5xx（对方服务器错误）→ 等一会儿再试
 * - 其他错误（如 401、404）→ 不重试，立刻抛错
 */
async function fetchJsonWithRetry(url, headers = {}) {
  for (let attempt = 1; attempt <= RETRY_LIMIT; attempt += 1) {
    // 步骤 A：发请求
    const response = await fetch(url, { method: 'GET', headers })
    const body = await response.json().catch(() => ({}))

    // 步骤 B：成功则返回
    if (response.ok && Array.isArray(body)) {
      return body
    }

    // 步骤 C：判断要不要重试
    const isRateLimited = response.status === 429
    const isServerError = response.status >= 500
    const canRetry = isRateLimited || isServerError
    const isLastAttempt = attempt === RETRY_LIMIT

    if (!canRetry || isLastAttempt) {
      const message = body?.error || body?.message || `CoinGecko failed: ${response.status}`
      throw new Error(message)
    }

    // 步骤 D：计算等待时间后重试
    // 优先用响应头 Retry-After（秒），没有则用指数退避：1s、2s、4s… 上限 8s
    const retryAfterSeconds = Number(response.headers.get('retry-after') || 0)
    const waitMs = retryAfterSeconds > 0
      ? retryAfterSeconds * 1000
      : Math.min(8000, 1000 * (2 ** (attempt - 1)))

    await sleep(waitMs)
  }

  throw new Error('CoinGecko request failed')
}

// ---------------------------------------------------------------------------
// 四、对外提供的两个拉数方法
// ---------------------------------------------------------------------------

/**
 * 按 CoinGecko 的 coin id 列表拉行情（例如 bitcoin、ethereum）。
 *
 * 流程：
 * 1. 校验 ids 非空
 * 2. 每 50 个 id 一组（接口限制）
 * 3. 并行请求各组，最后合并成一个大数组
 */
async function fetchMarketsByIds(ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return []
  }

  const baseUrl = cgBaseUrl()
  const authHeaders = cgAuthHeaders()
  const idGroups = chunk(ids, 50)

  const groupResults = await Promise.all(
    idGroups.map(async (oneGroup) => {
      const url = new URL(`${baseUrl}/coins/markets`)
      url.searchParams.set('vs_currency', 'usd')
      url.searchParams.set('ids', oneGroup.join(','))
      url.searchParams.set('price_change_percentage', '24h')

      return fetchJsonWithRetry(url.toString(), { ...authHeaders })
    })
  )

  return groupResults.flat()
}

/**
 * 按市值从高到低拉前 N 条行情（默认 1000）。
 *
 * CoinGecko 单次 /coins/markets 最多 250 条，所以要分页：
 *
 * 第 1 页 page=1, per_page=250 → 第 1～250 名
 * 第 2 页 page=2, per_page=250 → 第 251～500 名
 * …直到凑够 limit 或某一页不满 250 条（说明没有更多了）
 */
async function fetchTopMarketsByCap(limit = 1000) {
  const wantCount = Math.max(1, Number(limit) || 1000)
  const perPage = 250
  const totalPages = Math.ceil(wantCount / perPage)
  const allRows = []

  const baseUrl = cgBaseUrl()
  const authHeaders = cgAuthHeaders()

  for (let page = 1; page <= totalPages; page += 1) {
    const url = new URL(`${baseUrl}/coins/markets`)
    url.searchParams.set('vs_currency', 'usd')
    url.searchParams.set('order', 'market_cap_desc')
    url.searchParams.set('per_page', String(perPage))
    url.searchParams.set('page', String(page))
    url.searchParams.set('price_change_percentage', '24h')

    const pageRows = await fetchJsonWithRetry(url.toString(), { ...authHeaders })
    allRows.push(...pageRows)

    // 本页条数不足 250，说明已经是最后一页
    if (pageRows.length < perPage) {
      break
    }

    // 还有下一页时稍等，降低 Demo Key 触发 429 的概率
    const hasNextPage = page < totalPages
    if (hasNextPage && PAGE_DELAY_MS > 0) {
      await sleep(PAGE_DELAY_MS)
    }
  }

  return allRows.slice(0, wantCount)
}

module.exports = {
  fetchMarketsByIds,
  fetchTopMarketsByCap,
}
