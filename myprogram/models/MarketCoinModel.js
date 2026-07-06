// 行情数据模型（简化版）
const mongoose = require('mongoose')

const MarketCoinSchema = new mongoose.Schema(
  {
    // CoinGecko 的唯一 id，例如 bitcoin / ethereum
    coinId: { type: String, required: true, unique: true, index: true },
    symbol: { type: String, default: '', uppercase: true, trim: true, index: true },
    name: { type: String, default: '', trim: true },
    icon: { type: String, default: '' },
    localIcon: { type: String, default: '' },
    priceUsd: { type: Number, default: 0 },
    change24h: { type: Number, default: 0 },
    // 成交量双字段：排序用 raw，展示用 text
    volume24hRaw: { type: Number, default: 0 },
    volume24hText: { type: String, default: '$0' },
    marketCapRank: { type: Number, default: 0, index: true },
    updatedAt: { type: Date, default: Date.now }
  },
  {
    versionKey: false
  }
)

const MarketCoinModel = mongoose.model('marketcoin', MarketCoinSchema)

module.exports = MarketCoinModel
