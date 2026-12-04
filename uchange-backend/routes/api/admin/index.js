'use strict';

/**
 * 管理后台路由汇总
 *
 * 挂载（app.js）：app.use('/api/admin', adminRouter)
 *
 * 子模块：
 *   auth.js         — POST /login
 *   dashboard.js    — GET  /dashboard/stats
 *   users.js        — GET  /users, GET /users/:id, PATCH /users/:id/status
 *   orders.js       — GET  /orders, GET /orders/:id, POST /orders/:id/retry-settlement
 *   commissions.js  — GET  /commissions
 *   withdrawals.js  — GET  /withdrawals, GET /withdrawals/wallet
 */

const router = require('express').Router();

router.use('/', require('./auth'));
router.use('/dashboard', require('./dashboard'));
router.use('/users', require('./users'));
router.use('/orders', require('./orders'));
router.use('/commissions', require('./commissions'));
router.use('/withdrawals', require('./withdrawals'));

module.exports = router;
