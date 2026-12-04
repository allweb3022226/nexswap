'use strict';

/**
 * 佣金提现记录（资金明细「佣金提现」来源）
 * status: pending 待审核 | approved 已通过 | paid 已打款 | rejected 已拒绝
 */

const mongoose = require('mongoose');

const CommissionWithdrawalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true }, // 申请提现的用户；索引见下方 partial unique
    amount: { type: Number, required: true, min: 2 }, // 提现金额（与 currency 单位一致）
    address: { type: String, trim: true, default: '' }, // 收款钱包地址
    currency: { type: String, default: 'USDTBSC' }, // 提现币种，默认 USDT
    status: { type: String, enum: ['pending', 'approved', 'paid', 'rejected'], default: 'pending', index: true }, // 审核/打款状态
    txHash: { type: String, default: '' }, // 链上转账哈希（打款后填写）
    rejectReason: { type: String, default: '' }, // 拒绝原因（status=rejected 时）
  },
  { timestamps: true } // 自动维护 createdAt（申请时间）、updatedAt（最后更新时间）
);

//防重复提现：同一用户同时只能有一条pending
//创建部分唯一索引，部分索引只再pending这段时间内限制唯一，历史记录不受影响
CommissionWithdrawalSchema.index(
  {userId: 1}, //按userId建索引
  {
    unique: true,         //唯一： 统一userId 不能重复
    partialFilterExpression:{status: 'pending'}  //只对status ==== "pending"的记录生效
  }
)

module.exports = mongoose.model('commission_withdrawals', CommissionWithdrawalSchema);
