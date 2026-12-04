'use strict';

/**
 * 提现管理
 *
 * GET /api/admin/withdrawals/wallet
 *   提现钱包地址与 USDT 余额（注意：须在 /:id 之前注册）
 *
 * GET /api/admin/withdrawals
 *   query: page, pageSize, status, userId, username, address
 */

const router = require('express').Router();

module.exports = router;
