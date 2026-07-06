'use strict';

/**
 * 佣金账本
 *
 * 每笔订单、每个受益人、每种佣金类型最多一条记录。
 * 与 UserModel.commissionTotal / availableBalance 联动更新。
 *
 * commissionModule:
 *   - two_tier    二级分销（固定比例，倒推 2 层）
 *   - differential 级差收益（按等级差额）
 *
 * commissionType:
 *   - two_tier_l1 / two_tier_l2 / differential
 */

const mongoose = require('mongoose');

const CommissionLedgerSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, index: true },
    buyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, index: true }, // 产生佣金的订单买家
    beneficiaryId: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, index: true }, // 佣金接收人
    commissionModule: { type: String, enum: ['two_tier', 'differential'], required: true }, 
    commissionType: { type: String, enum: ['two_tier_l1', 'two_tier_l2', 'differential'], required: true },//类型
    baseAmount: { type: Number, required: true, min: 0 }, // 计算基数 = 平台利润 P
    rate: { type: String, required: true }, // 本笔适用比例（字符串，避免浮点精度问题）
    commissionAmount: { type: Number, required: true, min: 0 }, // 实际发放佣金金额
    tier: { type: Number, default: null }, // 二级专用：1=L1, 2=L2
    occupiedRateBefore: { type: String, default: null }, // 级差专用：发放前链上已占用的累计比例
    beneficiaryLevel: { type: String, default: 'none' }, // 结算时受益人等级快照
    levelRateSnapshot: { type: String, default: '0' },
    status: { type: String, enum: ['confirmed'], default: 'confirmed' },
    confirmedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// 幂等：同一订单、同一受益人、同一佣金类型只发一次
CommissionLedgerSchema.index(
  { orderId: 1, beneficiaryId: 1, commissionType: 1 },
  { unique: true }
);

module.exports = mongoose.model('commission_ledger', CommissionLedgerSchema);
