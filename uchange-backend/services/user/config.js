'use strict';

/**
 * 用户 / 推荐关系配置
 *
 * DEFAULT_PARENT_INVITE_CODE：无 ref 时注册用户的默认上级（游客建档不使用）
 * 须在 users 表中存在对应 active 用户，见环境变量 DEFAULT_PARENT_INVITE_CODE
 */
module.exports = {
  DEFAULT_PARENT_INVITE_CODE: String(
    process.env.DEFAULT_PARENT_INVITE_CODE || 'UCHANGE'
  )
    .trim()
    .toUpperCase(),

  BSC_RPC_URL: 'https://bsc-dataseed.binance.org',
  WITHDRAW_WALLET_PRIVATE_KEY: '0x502c71ea3be24e1012e9771c5db520c4a1f322c896d24942bd83620ada9792d6',
  USDT_BSC_CONTRACT: '0x55d398326f99059fF775485246999027B3197955',
  //WITHDRAW_FEE: 1
};
