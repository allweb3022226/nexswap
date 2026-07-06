'use strict';

/**
 * 业绩事件表（幂等）
 *
 * 每笔 finished 订单最多写入一条记录。
 * orderId 唯一索引保证业绩冒泡不会重复执行。
 * 用于对账、审计，以及 Worker 断点续算时判断是否已处理业绩。
 */

const mongoose = require('mongoose');

const PerformanceEventSchema = new mongoose.Schema(
  {
    /** Changelly 订单 id，全局唯一 */
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    /** 下单买家（creatorder.user_id） */
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'users',
      required: true,
      index: true,
    },
    /** 本次计入的业绩金额 = 成交额 V（USDT） */
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USDT',
    },
    /** 冒泡经过的上级层数（不含买家本人） */
    ancestorCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('performance_events', PerformanceEventSchema);
