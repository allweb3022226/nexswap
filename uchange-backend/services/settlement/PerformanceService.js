'use strict'; // 启用严格模式，避免隐式全局变量等不安全写法

/**
 * 业绩统计服务（① 业绩冒泡）
 *
 * 规则：
 *   - 仅统计 finished 订单
 *   - 统计金额为成交额 V（USDT），不是利润 P
 *   - 【重要】下单买家本人不加 teamVolumeTotal；只给其全体上级加业绩
 *   - 沿 parentId 向上无限代，每个上级的 teamVolumeTotal += V
 *   - 幂等：performance_events.orderId 唯一，重复结算跳过冒泡
 *
 * 业绩用于：等级升级（事件驱动，见 LevelUpgradeJob）、团队页展示
 */

const UserModel = require('../../models/UserModel'); // 用户表：读 parentId 链、写 teamVolumeTotal
const PerformanceEventModel = require('../../models/PerformanceEventModel'); // 业绩幂等表：一单一记录
const { roundMoney } = require('./money'); // 金额四舍五入到 8 位小数

/**
 * 将单笔订单成交额向上冒泡到全体上级
 *
 * @param {object} params
 * @param {string} params.orderId      Changelly 订单 id
 * @param {ObjectId} params.buyerId    买家用户 _id
 * @param {number} params.turnoverUsdt 成交额 V（USDT）
 * @param {ClientSession} params.session MongoDB 事务会话（与分佣同事务）
 * @returns {Promise<{ applied: boolean, duplicate?: boolean, ancestorCount: number, ancestorIds: ObjectId[] }>}
 */
async function applyPerformance({ orderId, buyerId, turnoverUsdt, session }) {
  const amount = roundMoney(turnoverUsdt); // 规范化成交额，避免浮点误差
  if (amount <= 0) {
    // 成交额无效时不写业绩、不冒泡
    return { applied: false, ancestorCount: 0, ancestorIds: [] };
  }

  try {
    // 先插入业绩事件；orderId 唯一索引保证同一订单不会重复冒泡
    await PerformanceEventModel.create(
      [
        {
          orderId, // Changelly 订单 id，幂等键
          buyerId, // 下单买家（仅记录在案，本单业绩不加给 buyerId）
          amount, // 本次计入的业绩金额 = 成交额 V
          currency: 'USDT', // 业绩计价单位
        },
      ],
      { session } // 纳入结算事务，失败时与分佣一起回滚
    );
  } catch (err) {
    if (err && err.code === 11000) {
      // 重复 orderId：说明该订单业绩已在过往结算中处理过，直接跳过
      return { applied: false, duplicate: true, ancestorCount: 0, ancestorIds: [] };
    }
    throw err; // 其他数据库错误向上抛出，由 Worker 标记 settlementStatus=failed
  }

  // ── 查询下单买家（buyerId）：只读 parentId，不给买家本人加业绩 ──
  const buyer = await UserModel.findById(buyerId)
    .select('_id parentId') // 买家没有 personalVolume 字段，本服务不写买家 teamVolumeTotal
    .session(session)
    .lean();

  if (!buyer) {
    throw new Error('买家用户不存在');
  }

  // ── 以下 while 循环才是「加业绩」：对象是上级的 teamVolumeTotal，不是买家 ──
  let current = buyer.parentId; // 从直推上级（链上 L1）开始，跳过买家本人
  let ancestorCount = 0;
  const ancestorIds = []; // 本次 teamVolumeTotal 实际 +V 的 active 上级

  while (current) {
    // ★ 加业绩的核心代码：给「当前这一层上级」累加伞下成交额
    // current 指向的是上级用户 _id，不是 buyerId
    const updateResult = await UserModel.updateOne(
      { _id: current, status: 'active' }, // 当前层上级
      { $inc: { teamVolumeTotal: amount } }, // 该上级的团队业绩 += V（伞下订单贡献）
      { session }
    );

    if (updateResult.modifiedCount > 0) {
      // 该上级确实加到了业绩，记下 id 供后续等级升级
      ancestorIds.push(current);
    }

    ancestorCount += 1;

    const ancestor = await UserModel.findById(current) //查找本级数据对象
      .select('_id parentId')  //帅选上级字段
      .session(session)
      .lean();

    if (!ancestor) break;
    current = ancestor.parentId; // 继续给更上级加业绩，直到无 parentId
  }

  // 回写本单冒泡经过的上级层数到业绩事件表
  await PerformanceEventModel.updateOne(
    { orderId }, // 匹配刚插入的记录
    { $set: { ancestorCount } },
    { session }
  );

  // applied=true 表示本次为新插入的业绩事件并完成冒泡
  return { applied: true, ancestorCount, ancestorIds };
}

module.exports = { applyPerformance }; // 导出供 OrderSettlementWorker 调用
