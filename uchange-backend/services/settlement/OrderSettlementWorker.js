'use strict'; // 启用严格模式

/**
 * 订单结算总入口（OrderSettlementWorker）
 *
 * 触发：
 *   ① 快路径：GetStatus sync → finished → OrderSettlementWorker.handle
 *   ② 兜底：SettlementReconcileJob 定时扫库
 *
 * 阶段 A（事务外）：计算成交额 V、利润 P
 * 阶段 B（事务内）：业绩冒泡 → 二级分销 → 级差分佣
 * 阶段 C（事务后）：事件驱动等级升级
 */

const mongoose = require('mongoose'); // 事务 session
const OrderModel = require('../../models/OrderModel'); // 订单与结算状态
const { calculateRevenue } = require('./RevenueCalculator'); // V、P 计算
const { applyPerformance } = require('./PerformanceService'); // ① 业绩
const { settleTwoTier } = require('./TwoTierCalculator'); // ② 二级
const { settleDifferential } = require('./DifferentialCalculator'); // ③ 级差
const { upgradeUsersByIds } = require('./LevelUpgradeJob'); // 事务后等级升级

/**
 * 判断订单是否应进入结算（须有 user_id；anonymous 订单创建时已 skipped）
 */
function shouldSettle(order) {
  if (!order) return { ok: false, reason: '订单不存在' };
  if (order.status !== 'finished') return { ok: false, reason: '订单未完成' };
  if (order.settlementStatus === 'completed') return { ok: false, reason: '已结算' };
  if (order.settlementStatus === 'skipped') return { ok: false, reason: '已跳过' };
  if (order.identity_type === 'anonymous') {
    return { ok: false, reason: '匿名订单不结算' };
  }
  if (!order.user_id) {
    return { ok: false, reason: '订单缺少用户' };
  }
  return { ok: true };
}

/**
 * finished 订单结算主流程
 * @param {string} orderId Changelly 订单 id
 */
async function handle(orderId) {
  const order = await OrderModel.findOne({ id: orderId }).lean(); // 读取订单
  const check = shouldSettle(order); // 前置校验

  if (!check.ok) {
    return { ok: false, reason: check.reason };
  }

  // CAS 抢占：防止并发重复结算
  const claimed = await OrderModel.findOneAndUpdate(
    {
      id: orderId,
      settlementStatus: { $in: ['pending', 'failed', 'processing'] },
    },
    {
      $set: { settlementStatus: 'processing', settlementError: '' },
    },
    { returnDocument: 'after' } // 返回更新后文档
  ).lean();

  if (!claimed) {
    const current = await OrderModel.findOne({ id: orderId })
      .select('settlementStatus')
      .lean();
    return {
      ok: false,
      reason: `无法抢占结算：${current?.settlementStatus || 'unknown'}`,
    };
  }

  // ── 阶段 A：计算 V、P（事务外，可调 Changelly API）──
  let revenue;
  try {
    if (
      claimed.turnoverUsdt != null &&
      claimed.platformRevenue != null &&
      claimed.turnoverUsdt > 0
    ) {
      // 重试场景：复用已持久化的估价快照
      revenue = {
        turnoverUsdt: claimed.turnoverUsdt,
        platformRevenue: claimed.platformRevenue,
        revenueCurrency: claimed.revenueCurrency || 'USDT',
      };
    } else {
      revenue = await calculateRevenue(claimed); // 首次计算 V、P
      await OrderModel.updateOne(
        { id: orderId },
        {
          $set: {
            turnoverUsdt: revenue.turnoverUsdt,
            platformRevenue: revenue.platformRevenue,
            revenueCurrency: revenue.revenueCurrency,
          },
        }
      ); // 快照写入订单，失败重试不必再估价
    }
  } catch (err) {
    await OrderModel.updateOne(
      { id: orderId },
      {
        $set: {
          settlementStatus: 'failed',
          settlementError: err.message || String(err),
        },
      }
    ); // 估价失败标记 failed，sync 可重试
    throw err;
  }

  // ── 阶段 B：业绩 + 分佣（MongoDB 多文档事务）──
  const session = await mongoose.startSession(); // 开启会话
  const buyerId = claimed.user_id; // 买家 ObjectId
  const now = new Date(); // 各步骤统一时间戳

  try {
    session.startTransaction(); // 开始事务

    // ① 业绩冒泡
    const perfResult = await applyPerformance({
      orderId,
      buyerId,
      turnoverUsdt: revenue.turnoverUsdt,
      session,
    });

    if (perfResult.applied || perfResult.duplicate) {
      await OrderModel.updateOne(
        { id: orderId },
        {
          $set: {
            performanceApplied: true,
            performanceAppliedAt: now,
          },
        },
        { session }
      ); // 新应用或幂等重复都标记业绩已处理
    } else if (!claimed.performanceApplied) {
      await OrderModel.updateOne(
        { id: orderId },
        {
          $set: {
            performanceApplied: true,
            performanceAppliedAt: now,
          },
        },
        { session }
      ); // 无业绩金额等边界情况仍标记
    }

    // ② 二级分销（支持断点续算：已 twoTierSettled 则跳过）
    if (!claimed.twoTierSettled) {
      await settleTwoTier({
        orderId,
        buyerId,
        platformRevenue: revenue.platformRevenue,
        session,
      });
      await OrderModel.updateOne(
        { id: orderId },
        {
          $set: {
            twoTierSettled: true,
            twoTierSettledAt: now,
          },
        },
        { session }
      );
    }

    // ③ 级差分佣
    let levelSnapshots = claimed.levelSnapshots || []; // 已有快照则保留
    if (!claimed.differentialSettled) {
      const diffResult = await settleDifferential({
        orderId,
        buyerId,
        platformRevenue: revenue.platformRevenue,
        session,
      });
      levelSnapshots = diffResult.levelSnapshots || levelSnapshots; // 写入上级等级快照
      await OrderModel.updateOne(
        { id: orderId },
        {
          $set: {
            differentialSettled: true,
            differentialSettledAt: now,
            levelSnapshots,
          },
        },
        { session }
      );
    }

    // 全部步骤完成
    await OrderModel.updateOne(
      { id: orderId },
      {
        $set: {
          settlementStatus: 'completed',
          settlementCompletedAt: now,
          settlementError: '',
        },
      },
      { session }
    );

    await session.commitTransaction(); // 提交事务

    // ── 阶段 C：事务提交后异步升级等级（不影响当笔级差）──
    if (perfResult.applied && perfResult.ancestorIds && perfResult.ancestorIds.length > 0) {
      const ancestorIds = perfResult.ancestorIds; // 本次业绩变动的上级列表
      setImmediate(() => {
        upgradeUsersByIds(ancestorIds)
          .then((stats) => {
            if (stats.upgraded > 0) {
              console.log('[LevelUpgrade]', orderId, stats);
            }
          })
          .catch((err) => {
            console.error('[LevelUpgrade]', orderId, err.message || err);
          });
      }); // 异步执行，不阻塞结算返回
    }

    return {
      ok: true,
      orderId,
      turnoverUsdt: revenue.turnoverUsdt,
      platformRevenue: revenue.platformRevenue,
      performanceApplied: perfResult.applied || claimed.performanceApplied,
    };
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction(); // 任一步失败则回滚
    }
    await OrderModel.updateOne(
      { id: orderId },
      {
        $set: {
          settlementStatus: 'failed',
          settlementError: err.message || String(err),
        },
      }
    ); // 标记失败供 sync 重试
    throw err;
  } finally {
    session.endSession(); // 释放会话
  }
}

module.exports = { handle, shouldSettle };
