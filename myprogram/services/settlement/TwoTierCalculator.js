'use strict'; // 启用严格模式

/**
 * 二级分销计算器（② 二级分销）
 *
 * 规则：
 *   - 基数为平台利润 P（不是成交额 V）
 *   - 只倒推推荐链 2 层，与用户等级 level 无关
 *   - 链上 L1（buyer.parentId）得 P × 30%
 *   - 链上 L2（parent(L1)）得 P × 20%
 *   - 受益人须 status === 'active'
 *   - 幂等：commission_ledger 唯一索引 (orderId, beneficiaryId, commissionType)
 *
 * 入账：commissionTotal、availableBalance 同步增加
 */

const UserModel = require('../../models/UserModel'); // 用户表：查推荐链、更新佣金余额
const CommissionLedgerModel = require('../../models/CommissionLedgerModel'); // 佣金账本：逐笔留痕
const config = require('./config'); // 二级比例 l1Rate=30%、l2Rate=20%
const { roundMoney } = require('./money'); // 金额四舍五入

/**
 * 将佣金记入用户可提现余额
 * @param {ObjectId} beneficiaryId 受益人 _id
 * @param {number} amount 佣金金额
 * @param {ClientSession} session MongoDB 事务会话
 */
async function creditCommission({ beneficiaryId, amount, session }) {
  const pay = roundMoney(amount); // 规范化佣金金额
  if (pay <= 0) return; // 零或负数不入账

  await UserModel.updateOne(
    { _id: beneficiaryId, status: 'active' }, // 仅 active 用户可收佣
    {
      $inc: {
        commissionTotal: pay, // 历史累计佣金 +pay
        availableBalance: pay, // 可提现余额 +pay
      },
    },
    { session } // 与账本写入同一事务
  );
}

/**
 * 写一条佣金账本并同步给用户入账
 * @param {object} entry ledger 文档字段
 * @param {ClientSession} session
 * @returns {Promise<object>} 新建的 ledger 文档
 */
async function writeLedgerEntry(entry, session) {
  const [ledger] = await CommissionLedgerModel.create([entry], { session }); // 插入账本记录
  await creditCommission({
    beneficiaryId: entry.beneficiaryId, // 从账本取受益人
    amount: entry.commissionAmount, // 从账本取实发金额
    session,
  });
  return ledger; // 返回账本供调用方记录（可选）
}

/**
 * 执行单笔订单的二级分销结算
 *
 * @param {object} params
 * @param {string} params.orderId Changelly 订单 id
 * @param {ObjectId} params.buyerId 买家 _id
 * @param {number} params.platformRevenue 平台利润 P
 * @param {ClientSession} params.session
 * @returns {Promise<{ settled: boolean, entries: object[] }>}
 */
async function settleTwoTier({ orderId, buyerId, platformRevenue, session }) {
  const P = roundMoney(platformRevenue); // 利润基数 P
  if (P <= 0) {
    return { settled: true, entries: [] }; // 无利润则无需分佣
  }

  const buyer = await UserModel.findById(buyerId)
    .select('_id parentId') // 只需买家 id 与直推上级
    .session(session)
    .lean();

  if (!buyer) {
    throw new Error('买家用户不存在');
  }

  const entries = []; // 本单成功写入的账本条目列表

  // 第一层固定为买家的直推上级（链上 L1）
  const tiers = [
    { tier: 1, userId: buyer.parentId, type: 'two_tier_l1', rate: config.twoTier.l1Rate },
  ];

  let l1User = null; // 链上 L1 用户文档，用于找 L2
  if (buyer.parentId) {
    l1User = await UserModel.findById(buyer.parentId)
      .select('_id parentId status') // L2 = L1 的 parentId
      .session(session)
      .lean();
  }
  if (l1User) {
    // 第二层为 L1 的上级（链上 L2 / 间推）
    tiers.push({
      tier: 2,
      userId: l1User.parentId,
      type: 'two_tier_l2',
      rate: config.twoTier.l2Rate,
    });
  }

  for (const item of tiers) {
    if (!item.userId) continue; // 该层无上级则跳过

    const beneficiary = await UserModel.findById(item.userId)
      .select('_id status level levelRate') // 快照等级供账本审计
      .session(session)
      .lean();

    if (!beneficiary || beneficiary.status !== 'active') continue; // 禁用或不存在不发佣

    const commissionAmount = roundMoney(P * item.rate); // 本层佣金 = P × 固定比例
    if (commissionAmount <= 0) continue;

    const entry = {
      orderId, // 来源订单
      buyerId, // 下单买家
      beneficiaryId: beneficiary._id, // 收佣人
      commissionModule: 'two_tier', // 模块：二级分销
      commissionType: item.type, // two_tier_l1 或 two_tier_l2
      baseAmount: P, // 计算基数
      rate: String(item.rate), // 适用比例（字符串存库）
      commissionAmount, // 实发金额
      tier: item.tier, // 1 或 2
      beneficiaryLevel: beneficiary.level || 'none', // 结算时等级快照
      levelRateSnapshot: beneficiary.levelRate || '0', // 结算时级差比例快照
    };

    try {
      await writeLedgerEntry(entry, session); // 写账本 + 入账
      entries.push(entry); // 记录本单已发条目
    } catch (err) {
      if (!(err && err.code === 11000)) throw err; // 非重复键错误则抛出
      // E11000：该受益人本单该类型已发过，幂等跳过
    }
  }

  return { settled: true, entries }; // 标记二级步骤完成
}

module.exports = {
  creditCommission, // 供其他模块复用入账逻辑
  writeLedgerEntry, // 供 DifferentialCalculator 复用
  settleTwoTier, // 供 OrderSettlementWorker 调用
};
