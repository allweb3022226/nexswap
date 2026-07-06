'use strict';

const router = require('express').Router();
const MarketCoinModel = require('../../../models/MarketCoinModel');
const { fetchTopMarketsByCap } = require('../../../services/market/coingeckoClient');

function formatVolumeUsd(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n) || n <= 0) return '$0';

  const units = [
    { v: 1e12, s: 'T' },
    { v: 1e9, s: 'B' },
    { v: 1e6, s: 'M' },
    { v: 1e3, s: 'K' },
  ];

  for (const u of units) {
    if (n >= u.v) {
      const num = n / u.v;
      const digits = num < 10 ? 2 : (num < 100 ? 1 : 0);
      return `$${num.toFixed(digits)}${u.s}`;
    }
  }

  return `$${Math.round(n)}`;
}

function formatCoin(c) {
  return {
    id: String(c.coinId || ''),
    symbol: String(c.symbol || '').toUpperCase(),
    name: String(c.name || ''),
    icon: String(c.icon || ''),
    localIcon: String(c.localIcon || ''),
    priceUsd: Number(c.priceUsd || 0),
    change24h: Number(c.change24h || 0),
    volume24hRaw: Number(c.volume24hRaw || 0),
    volume24hText: String(c.volume24hText || '$0'),
    marketCapRank: Number(c.marketCapRank || 0),
  };
}

function toDbDoc(c) {
  const volumeRaw = Number(c.total_volume || 0);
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
  };
}

async function saveMarketsToDb(list = []) {
  if (!Array.isArray(list) || list.length === 0) {
    return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
  }

  const ops = list.map((item) => {
    const doc = toDbDoc(item);
    return {
      updateOne: {
        filter: { coinId: doc.coinId },
        update: { $set: doc },
        upsert: true,
      },
    };
  });

  const result = await MarketCoinModel.bulkWrite(ops, { ordered: false });
  return {
    matchedCount: Number(result?.matchedCount || 0),
    modifiedCount: Number(result?.modifiedCount || 0),
    upsertedCount: Number(result?.upsertedCount || 0),
  };
}

async function readMarketsFromDb(limit = 1000) {
  const rows = await MarketCoinModel.find({})
    .sort({ marketCapRank: 1 })
    .limit(limit)
    .lean();

  return rows.map(formatCoin);
}

// GET /api/market/simple
router.get('/simple', async function (req, res) {
  const limit = Math.max(1, Math.min(Number(req.query.limit) || 1000, 1000));

  try {
    // 纯数据库模式：只从本地数据库读取，不请求上游。
    const data = await readMarketsFromDb(limit);

    return res.status(200).json({
      code: 200,
      msg: data.length ? 'ok' : 'ok(empty)',
      updatedAt: Date.now(),
      stale: false,
      data,
    });
  } catch (e) {
    // 上游失败时，尝试读取数据库中的旧数据兜底
    try {
      const data = await readMarketsFromDb(limit);
      if (data.length > 0) {
        return res.status(200).json({
          code: 200,
          msg: 'ok(stale)',
          updatedAt: Date.now(),
          stale: true,
          data,
        });
      }
    } catch (_) {
      // 读库失败则走下面的 502
    }

    return res.status(502).json({
      code: 502,
      msg: e.message || 'market upstream failed',
      updatedAt: 0,
      stale: false,
      data: [],
    });
  }
});


module.exports = router;

// POST /api/market/sync
// 手动触发一次上游同步（会写入数据库）
//router.post('/sync', async function (req, res) {
//   const bodyLimit = req?.body?.limit;
//   const queryLimit = req?.query?.limit;
//   const limit = Math.max(1, Math.min(Number(bodyLimit || queryLimit) || 1000, 1000));

//   try {
//     // 手动同步：从上游拉取并写入数据库（用于补齐最新行情与成交量）
//     const list = await fetchTopMarketsByCap(limit);
//     const writeInfo = await saveMarketsToDb(list);
//     return res.status(200).json({
//       code: 200,
//       msg: 'sync ok',
//       data: {
//         fetched: list.length,
//         matched: writeInfo.matchedCount,
//         modified: writeInfo.modifiedCount,
//         upserted: writeInfo.upsertedCount,
//       },
//       updatedAt: Date.now(),
//     });
//   } catch (e) {
//     return res.status(502).json({
//       code: 502,
//       msg: e.message || 'market sync failed',
//       data: null,
//       updatedAt: 0,
//     });
//   }
// });


