'use strict'; // 启用严格模式

/**
 * 结算扫库兜底任务（不依赖 Redis / 前端持续轮询）
 *
 * 背景：
 *   - sync 在订单变 finished 时会 setImmediate 触发 OrderSettlementWorker（快路径）
 *   - 若用户不再轮询、估价失败、进程崩溃，订单可能一直 pending/failed/processing
 *   - 本任务定时扫描 creatorder，对含 user_id 且未 completed 的订单补跑结算
 *
 * 启动：bin/www → startSettlementReconcileJob()（风格同 market/syncTask.js）
 */

const OrderModel = require('../../models/OrderModel'); // 订单表
const config = require('./config'); // 扫库间隔、批次大小、processing 超时
const OrderSettlementWorker = require('./OrderSettlementWorker'); // 复用现有结算逻辑

/**
 * 将卡死在 processing 的订单重置为 failed，便于本轮或下轮重试
 * @returns {Promise<number>} 重置条数
 */
async function resetStaleProcessingOrders() {
  const timeoutMs = config.reconcile.processingTimeoutMs; // 默认 30 分钟
  const staleBefore = new Date(Date.now() - timeoutMs); // 早于此时间仍 processing 视为卡死

  const result = await OrderModel.updateMany(
    {
      status: 'finished', // 仅已完成订单
      user_id: { $exists: true, $ne: null },
      settlementStatus: 'processing', // 卡在处理中
      updatedAt: { $lt: staleBefore }, // 长时间未更新
    },
    {
      $set: {
        settlementStatus: 'failed', // 改回失败，Worker 可再次抢占
        settlementError: 'processing 超时，等待扫库重试',
      },
    }
  );

  return result.modifiedCount || 0;
}

/**
 * 执行一轮扫库结算
 * @returns {Promise<object>} 统计信息
 */
async function reconcileSettlementOnce() {
  const batchSize = config.reconcile.batchSize; // 每轮最多处理单数，防止估价 API 被打满

  const staleReset = await resetStaleProcessingOrders();

  // 待结算：finished + 有 user_id + pending 或 failed
  const pendingOrders = await OrderModel.find({
    status: 'finished',
    user_id: { $exists: true, $ne: null },
    settlementStatus: { $in: ['pending', 'failed'] },
  })
    .select('id settlementStatus')
    .sort({ updatedAt: 1 }) // 优先处理等待最久的
    .limit(batchSize)
    .lean();

  let attempted = 0; // 调用 handle 次数
  let succeeded = 0; // handle 返回 ok: true
  let failed = 0; // handle 抛错或 ok: false（非已结算/已跳过）

  for (const order of pendingOrders) {
    attempted += 1;
    try {
      const result = await OrderSettlementWorker.handle(order.id); // 幂等：业绩/佣金不会重复
      if (result.ok) {
        succeeded += 1; // 本轮结算成功或已完成
      } else if (
        result.reason === '已结算' ||
        result.reason === '已跳过' ||
        String(result.reason || '').startsWith('无法抢占结算')
      ) {
        // 已被其他路径处理或正在处理，不算失败
      } else {
        failed += 1;
      }
    } catch (err) {
      failed += 1; // 估价失败、事务异常等
      console.error('[settlement-reconcile]', order.id, err.message || err);
    }
  }

  return {
    staleReset,
    scanned: pendingOrders.length,
    attempted,
    succeeded,
    failed,
  };
}

/**
 * 启动定时扫库（服务启动后注册）
 * 环境变量 SETTLEMENT_RECONCILE_ENABLED=false 可关闭
 */
function startSettlementReconcileJob() {
  const enabled =
    String(process.env.SETTLEMENT_RECONCILE_ENABLED || 'true').toLowerCase() !== 'false';

  if (!enabled) {
    console.log('[settlement-reconcile] disabled by SETTLEMENT_RECONCILE_ENABLED=false');
    return; // 仅依赖 sync 快路径
  }

  const intervalMs = config.reconcile.intervalMs; // 默认 5 分钟
  let running = false; // 防止上一轮未结束又开新一轮

  const tick = async () => {
    if (running) return; // 跳过重叠执行
    running = true;
    try {
      const stats = await reconcileSettlementOnce();
      if (stats.scanned > 0 || stats.staleReset > 0) {
        console.log('[settlement-reconcile]', stats); // 有动作才打日志，减少噪音
      }
    } catch (err) {
      console.error('[settlement-reconcile] failed:', err.message || err);
    } finally {
      running = false;
    }
  };

  const startupDelayMs = config.reconcile.startupDelayMs; // 启动后延迟首次执行，等 Mongo 就绪
  setTimeout(tick, startupDelayMs);
  setInterval(tick, intervalMs); // 周期性扫库

  console.log(
    `[settlement-reconcile] started, interval=${intervalMs}ms, batch=${config.reconcile.batchSize}`
  );
}

module.exports = {
  resetStaleProcessingOrders,
  reconcileSettlementOnce,
  startSettlementReconcileJob,
};
