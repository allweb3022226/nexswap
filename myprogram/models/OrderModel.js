// 导入 mongoose
const mongoose = require('mongoose');

// Changelly 订单快照模型（字段对应 getTransactions 响应）
const CreateOrderSchema = new mongoose.Schema(
    {
        // 本地业务：买家 user_id（有邀请/登录/已建档游客时写入；纯匿名单可为空）
        user_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: false,
            default: null,
            index: true
        },
        guest_id: {
            type: String,
            trim: true,
            index: true
        },
        identity_type: {
            type: String,
            enum: ['user', 'guest', 'anonymous'],
            default: 'guest',
            index: true
        },

        // Changelly 交易唯一 ID（对应响应 id）
        id: {
            type: String,
            required: true,
            unique: true,
            index: true
        },

        createdAt: Number,          // 微秒时间戳
        type: String,               // float / fixed
        moneyReceived: Number,      // 微秒时间戳
        moneySent: Number,          // 微秒时间戳
        rate: String,
        payinConfirmations: String,
        status: {
            type: String,
            index: true
        },
        currencyFrom: String,
        currencyTo: String,
        payinAddress: String,
        payinExtraId: String,
        payinExtraIdName: String,
        payinHash: String,
        payoutAddress: String,
        payoutExtraId: String,
        payoutExtraIdName: String,
        payoutHash: String,
        payoutHashLink: String,
        refundAddress: String,
        refundExtraId: String,
        refundHash: String,
        refundHashLink: String,
        amountExpectedFrom: String,
        amountExpectedTo: String,
        amountFrom: String,
        amountTo: String,
        networkFee: String,
        changellyFee: String,
        apiExtraFee: String,
        totalFee: String,
        canPush: Boolean,
        canRefund: Boolean,
        payTill: String,
        fromCoin:String,  //from coin名称
        fromNetwork:String,//from coin 对应的网络
        toCoin:String, //to coin名称
        toNetwork:String, //to coin 对应网络
        fromImage:String, //from coin图标
        toImage:String, //to coin图标

        // ── 结算（finished + 有 user_id；anonymous 订单标记 skipped）────
        /** 成交额 V（USDT），finished 时由 RevenueCalculator 计算并快照 */
        turnoverUsdt: {
            type: Number,
            default: null,
            min: 0,
        },
        /** 平台利润 P = turnoverUsdt × 0.3% */
        platformRevenue: {
            type: Number,
            default: null,
            min: 0,
        },
        revenueCurrency: {
            type: String,
            default: 'USDT',
        },
        /**
         * 结算状态机：
         * pending → processing → completed | failed
         * skipped：保留枚举，仅人工/运维使用
         */
        settlementStatus: {
            type: String,
            enum: ['pending', 'processing', 'completed', 'failed', 'skipped'],
            default: 'pending',
            index: true,
        },
        /** 结算失败原因（估价失败、事务异常等） */
        settlementError: {
            type: String,
            default: '',
        },
        performanceApplied: {
            type: Boolean,
            default: false,
        },
        performanceAppliedAt: Date,
        twoTierSettled: {
            type: Boolean,
            default: false,
        },
        twoTierSettledAt: Date,
        differentialSettled: {
            type: Boolean,
            default: false,
        },
        differentialSettledAt: Date,
        settlementCompletedAt: Date,
        /** 级差结算时各上级的等级快照，便于对账 */
        levelSnapshots: [
            {
                userId: { type: mongoose.Schema.Types.ObjectId, ref: 'users' },
                level: String,
                levelRate: String,
            },
        ],

        // 可选：保存完整原始响应，便于排查
        raw: mongoose.Schema.Types.Mixed
    },
    {
        timestamps: true
    }
);

CreateOrderSchema.index({ identity_type: 1, guest_id: 1, createdAt: -1 });
CreateOrderSchema.index({ identity_type: 1, user_id: 1, createdAt: -1 });
// 结算扫库：status + settlementStatus + user_id
CreateOrderSchema.index({ status: 1, settlementStatus: 1, user_id: 1 });

// 创建模型对象
const CreateOrderModel = mongoose.model('creatorder', CreateOrderSchema);

// 暴露模型对象
module.exports = CreateOrderModel;