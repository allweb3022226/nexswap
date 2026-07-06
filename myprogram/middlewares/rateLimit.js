'use strict';

/**
 * 接口限流中间件集合
 *
 * 设计原则:
 * 1) 只对敏感/高消耗接口加限流，避免误伤正常用户的高频轮询。
 * 2) 阈值是按"单 IP 在窗口内"计算，需确保 app.js 已 set('trust proxy', ...)
 *    以便从 X-Forwarded-For 拿到真实客户端 IP。
 * 3) 命中限流时统一返回 { code: 429, msg }，便于前端统一处理。
 */

const rateLimit = require('express-rate-limit');

const baseOptions = {
  standardHeaders: true,    // RateLimit-* 标准头
  legacyHeaders: false,     // 关掉旧的 X-RateLimit-* 头
  message: { code: 429, msg: 'Too many requests. Please try again later.' },
  // 命中后用 429 作为状态码（默认就是 429，这里显式声明）
  statusCode: 429,
};

/**
 * 创建订单：最敏感，被刷会在 Changelly 创建大量假单
 *  - /api/transaction/create_float_order
 *  - /api/transaction/create_fix_order
 */
const createOrderLimiter = rateLimit({
  ...baseOptions,
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 20,                  // per IP, per window
  message: { code: 429, msg: 'Order creation is too frequent. Please wait a few minutes.' },
});

/**
 * 订单状态查询/同步：前端订单详情页会轮询，阈值要足够宽松
 *  - /api/transactions/status/sync
 */
const statusPollLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 1000,     // 1 minute
  max: 120,                // per IP per minute (polling below ~2/sec is fine)
  message: { code: 429, msg: "You're refreshing too quickly. Please slow down." },
});

/**
 * 批量拉取订单：单次返回数据较大，按用户场景不会高频
 *  - /api/transactions/get
 *  - /api/transactions/get-by-id
 */
const transactionsQueryLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 1000,     // 1 分钟
  max: 30,                 // 每 IP 30 次
  message: { code: 429, msg: 'Too many lookups. Please wait a moment.' },
});

/**
 * 登录/注册：防暴力破解
 *  - /api/login
 *  - /api/register
 */
const authLimiter = rateLimit({
  ...baseOptions,
  windowMs: 10 * 60 * 1000, // 10 分钟
  max: 20,                  // 每 IP 20 次
  message: { code: 429, msg: 'Too many login attempts. Please try again later.' },
});

//提现，防止重复提交
const withdrawLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 1000,
  max: 3,
  message: {code: 429, msg: 'Too many attempts. Please try again later.'}

})

module.exports = {
  createOrderLimiter,
  statusPollLimiter,
  transactionsQueryLimiter,
  authLimiter,
  withdrawLimiter
};
