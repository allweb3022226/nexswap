'use strict'; // 启用严格模式

/**
 * 级差收益计算器（③ 级差）
 *
 * 规则：
 *   - 基数为平台利润 P
 *   - 级差总预算 = P × 50%（config.differential.poolRate）
 *   - 从 buyer.parentId 起沿上级链向上遍历
 *   - 每个上级的 levelRate 表示其可占用的累计比例上限（0 / 1% / 2% / 3%）
 *   - 差额算法：本段佣金 = P × (当前上级 levelRate - 已占用 occupied)
 *   - 实际发放 = min(本段佣金, 预算剩余)
 *   - occupied 达到 3%（L3 上限）或预算用尽后停止
 *
 * levelSnapshots 写入订单，记录结算时各上级等级，防止事后改级影响对账
 */

const UserModel = require('../../models/UserModel'); // 读上级链与 levelRate
const config = require('./config'); // poolRate、maxLevelRate
const { roundMoney } = require('./money'); // 金额四舍五入
const { writeLedgerEntry } = require('./TwoTierCalculator'); // 复用账本写入与入账

/**
 * 执行单笔订单的级差分佣
 *
 * @param {object} params
 * @param {string} params.orderId
 * @param {ObjectId} params.buyerId
 * @param {number} params.platformRevenue 平台利润 P
 * @param {ClientSession} params.session
 * @returns {Promise<{ settled: boolean, entries: object[], levelSnapshots: object[] }>}
 */
async function settleDifferential({ orderId, buyerId, platformRevenue, session }) {
  const P = roundMoney(platformRevenue); // 利润基数
  if (P <= 0) {
    return { settled: true, entries: [], levelSnapshots: [] }; // 无利润直接返回
  }

  const poolBudget = roundMoney(P * config.differential.poolRate); // 级差总预算 = P×50%
  const maxRate = config.differential.maxLevelRate; // 累计占用上限 3%

  const buyer = await UserModel.findById(buyerId)
    .select('_id parentId')
    .session(session)
    .lean();

  if (!buyer) {
    throw new Error('买家用户不存在');
  }

  let occupied = 0; // 链上已分配的累计级差比例（差额算法的「已占用」）
  let differentialPaid = 0; // 已从预算中实际发出的级差金额
  let current = buyer.parentId; // 从直推上级开始向上
  const entries = []; // 本单级差账本条目
  const levelSnapshots = []; // 各上级结算时等级快照

  // 三个终止条件：无上级 / 占用率达 3% / 预算用尽
  while (current && occupied < maxRate && differentialPaid < poolBudget) {
    const ancestor = await UserModel.findById(current)
      .select('_id parentId status level levelRate')
      .session(session)
      .lean();

    if (!ancestor) break; // 上级不存在则停止

    // 无论是否发佣，都记录经过的上级等级（审计用）
    levelSnapshots.push({
      userId: ancestor._id,
      level: ancestor.level || 'none',
      levelRate: ancestor.levelRate || '0',
    });

    if (ancestor.status === 'active') {
      const R = Number(ancestor.levelRate || 0); // 当前上级累计级差上限比例

      // 只有 R 高于已占用比例时，上级才能拿到「差额段」
      if (R > occupied) {
        const slice = roundMoney(P * (R - occupied)); // 本段理论佣金
        const remaining = roundMoney(poolBudget - differentialPaid); // 预算剩余
        const commissionAmount = roundMoney(Math.min(slice, remaining)); // 实发 = min(理论, 剩余)

        if (commissionAmount > 0) {
          const entry = {
            orderId,
            buyerId,
            beneficiaryId: ancestor._id,
            commissionModule: 'differential', // 模块：级差
            commissionType: 'differential',
            baseAmount: P,
            rate: String(R - occupied), // 本段适用的差额比例
            commissionAmount,
            occupiedRateBefore: String(occupied), // 发放前链上已占用比例
            beneficiaryLevel: ancestor.level || 'none',
            levelRateSnapshot: ancestor.levelRate || '0',
          };

          try {
            await writeLedgerEntry(entry, session); // 写账本并入账
            entries.push(entry);
            differentialPaid = roundMoney(differentialPaid + commissionAmount); // 累加已发
          } catch (err) {
            if (!(err && err.code === 11000)) throw err; // 重复账本幂等跳过
          }
        }

        occupied = R; // 更新链上已占用比例为当前上级上限
      }
    }

    current = ancestor.parentId; // 继续向更高层上级遍历
  }

  return { settled: true, entries, levelSnapshots };
}

module.exports = { settleDifferential };
