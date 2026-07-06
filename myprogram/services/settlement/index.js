'use strict'; // 启用严格模式

/**
 * 订单结算模块（services/settlement/）
 *
 * ── 业务概要 ──────────────────────────────────────────────
 * 处理 status === 'finished' 且含 user_id 的订单（游客建档与登录用户统一结算）。
 *
 * 单笔订单结算链路：
 *   成交额 V（USDT，来自 amountExpectedTo / 浮动估价）
 *     → 平台利润 P = V × 0.3%
 *     → ① 业绩：上级链 teamVolumeTotal += V（不含买家本人）
 *     → ② 二级：L1 得 P×30%，L2 得 P×20%
 *     → ③ 级差：预算 P×50%，按 levelRate 差额（1%/2%/3%）分配
 *     → ④ 等级：事务提交后，对业绩变动的上级做 L1/L2/L3 升级评估
 *
 * ── 触发双通道 ────────────────────────────────────────────
 *   ① 快路径：routes/api/swap/GetStatus.js
 *      sync 检测到 status 变化且变为 finished → setImmediate → OrderSettlementWorker.handle
 *   ② 兜底：SettlementReconcileJob（bin/www 启动）
 *      每 5 分钟扫 creatorder：pending / failed 补结算；processing 超时改 failed 再试
 *
 * ── 幂等保障 ──────────────────────────────────────────────
 *   - performance_events.orderId 唯一 → 业绩不重复冒泡
 *   - commission_ledger (orderId, beneficiaryId, commissionType) 唯一 → 佣金不重复发
 *   - creatorder.settlementStatus 状态机：pending → processing → completed | failed | skipped
 *
 * ── 子模块说明 ────────────────────────────────────────────
 *
 * | 文件 | 职责 |
 * |------|------|
 * | config.js | 全局配置：USDT ticker、利润率、二级/级差比例、等级门槛、扫库间隔 |
 * | money.js | 金额四舍五入（8 位小数） |
 * | RevenueCalculator.js | 计算成交额 V、平台利润 P（Changelly 估价） |
 * | PerformanceService.js | ① 业绩冒泡：上级 teamVolumeTotal += V |
 * | TwoTierCalculator.js | ② 二级分销 + 佣金账本入账 |
 * | DifferentialCalculator.js | ③ 级差分佣 + 等级快照 |
 * | OrderSettlementWorker.js | 总调度：估价 → 事务内业绩/分佣 → 异步等级升级 |
 * | LevelUpgradeJob.js | 业绩事件驱动：max(当前等级, 业绩等级)，只升不降 |
 * | SettlementReconcileJob.js | 定时扫库兜底，不依赖 Redis / 前端持续轮询 |
 *
 * ── 相关数据表 ────────────────────────────────────────────
 *   creatorder（订单 + settlementStatus / turnoverUsdt / platformRevenue）
 *   users（teamVolumeTotal / level / 佣金余额）
 *   performance_events（业绩幂等）
 *   commission_ledger（佣金明细）
 *
 * ── 对外 HTTP ─────────────────────────────────────────────
 *   GET /api/user/performance — 查询 teamVolumeTotal、等级
 *   GET /api/user/commissions — 佣金明细（待实现）
 */

module.exports = {
  config: require('./config'),
  OrderSettlementWorker: require('./OrderSettlementWorker'),
  LevelUpgradeJob: require('./LevelUpgradeJob'),
  SettlementReconcileJob: require('./SettlementReconcileJob'),
  RevenueCalculator: require('./RevenueCalculator'),
};
