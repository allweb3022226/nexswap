'use strict';

/**
 * 用户 / 邀请 / 业绩 / 佣金 相关 HTTP 路由
 * 设计说明见：开发文档/commission-system-final.md
 *
 * 挂载（app.js）：
 *   /api/auth              → authRouter
 *   /api/invite            → inviteRouter
 *   /api/user              → profileRouter, commissionRouter
 *   /api/user/performance  → performanceRouter
 *
 * 结算逻辑（业绩冒泡、二级、级差）在 services/settlement/，不经过本目录。
 */

module.exports = {
  authRouter: require('./Auth'),
  inviteRouter: require('./Invite'),
  profileRouter: require('./Profile'),
  performanceRouter: require('./Performance'),
  commissionRouter: require('./Commission'),
};
