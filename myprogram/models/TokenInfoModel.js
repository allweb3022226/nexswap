// 导入 mongoose
const mongoose = require('mongoose')

// getCurrenciesFull 返回的币种信息模型
const TokenInfoSchema = new mongoose.Schema(
    {
        // 统一唯一键：ticker|blockchain|network|protocol|coin
        uniqueKey: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        name: { type: String, default: '', trim: true },
        ticker: { type: String, default: '', trim: true, uppercase: true, index: true },
        fullName: { type: String, default: '', trim: true },
        enabled: { type: Boolean, default: false, index: true },
        enabledFrom: { type: Boolean, default: false, index: true },
        enabledTo: { type: Boolean, default: false, index: true },
        fixRateEnabled: { type: Boolean, default: false, index: true },
        payinConfirmations: { type: Number, default: 0 },
        extraIdName: { type: String, default: '', trim: true },
        addressUrl: { type: String, default: '' },
        transactionUrl: { type: String, default: '' },
        image: { type: String, default: '' },
        fixedTime: { type: Number, default: 0 },
        contractAddress: { type: String, default: '', trim: true },
        protocol: { type: String, default: '', trim: true, index: true },
        blockchain: { type: String, default: '', trim: true, index: true },
        blockchainPrecision: { type: Number, default: 0 },
        notifications: {
            payin: { type: String, default: '' },
            payout: { type: String, default: '' }
        },
        coin: { type: String, default: '', trim: true, index: true },
        network: { type: String, default: '', trim: true, index: true },
        rank: {type: Number, default: 0, index: true},
        localImage: {type: String, default: '', trim: true}
    },
    {
        timestamps: true
    }
)

TokenInfoSchema.index({ ticker: 1, network: 1, blockchain: 1 })
TokenInfoSchema.index({ enabled: 1, enabledFrom: 1, enabledTo: 1, fixRateEnabled: 1 })

// 创建模型对象
const TokenInfoModel = mongoose.model('tokeninfo', TokenInfoSchema)

// 暴露模型对象
module.exports = TokenInfoModel