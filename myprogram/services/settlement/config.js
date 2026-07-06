'use strict';

/**
 * 订单结算全局配置
 *
 * 单笔 finished 订单的处理链路：
 *   成交额 V（USDT）→ 平台利润 P = V × REVENUE_RATE
 *   → ① 业绩冒泡（teamVolumeTotal += V）
 *   → ② 二级分销（P × l1Rate / l2Rate）
 *   → ③ 级差（P × poolRate 为预算，按 levelRate 差额分配）
 *
 * 级差比例与 UserModel.levelRate 保持一致：none=0%、L1=1%、L2=2%、L3=3%
 */
module.exports = {
  /** Changelly 上 BSC 链 USDT 的 ticker，用于将到账代币折算为 USDT 成交额 */
  USDT_TICKER: 'usdtbsc',

  /** 成交额与利润的统一计价单位 */
  REVENUE_CURRENCY: 'USDT',

  /**
   * 平台利润率：利润 P = 成交额 V × 0.3%
   * 二级分销与级差均以 P 为基数，而非 V
   */
  REVENUE_RATE: 0.003,

  /**
   * 二级分销（推荐链倒推 2 层，与用户等级无关）
   * - 链上 L1 = buyer.parentId（直推上级）
   * - 链上 L2 = parent(L1)（间推上级）
   */
  twoTier: {
    l1Rate: 0.35, // 利润的 30%
    l2Rate: 0, // 利润的 20%
  },

  /**
   * 级差收益（沿上级链，按用户等级做差额分佣）
   * 与二级分销独立计算，共用利润基数 P
   */
  differential: {
    /** 级差总预算上限 = P × 50%（与二级 30%+20% 合计覆盖全部利润） */
    poolRate: 0.5,
    /** 级差累计占用率上限，达到 L3 的 3% 后不再向上分配 */
    maxLevelRate: 0.3,
  },

  /**
   * 等级升级规则（业绩冒泡后事件驱动评估，见 LevelUpgradeJob）
   * 按 minTeamVolume 从高到低排列，取第一个满足条件的最高档
   * 业绩口径：teamVolumeTotal（伞下累计成交额，不含本人）
   */
  levelRules: [
    { level: 'L3', levelRate: '0.3', minTeamVolume: 5000000 },
    { level: 'L2', levelRate: '0.2', minTeamVolume: 2000000 },
    { level: 'L1', levelRate: '0.1', minTeamVolume: 100000 },
  ],

  /**
   * 结算扫库兜底（SettlementReconcileJob）
   * 可用环境变量覆盖：SETTLEMENT_RECONCILE_INTERVAL_MS、SETTLEMENT_RECONCILE_BATCH_SIZE 等
   */
  reconcile: {
    /** 扫库间隔，默认 5 分钟 */
    intervalMs: Number(process.env.SETTLEMENT_RECONCILE_INTERVAL_MS || 5 * 60 * 1000),
    /** 每轮最多处理订单数 */
    batchSize: Number(process.env.SETTLEMENT_RECONCILE_BATCH_SIZE || 50),
    /** processing 超过此时长视为卡死，默认 30 分钟 */
    processingTimeoutMs: Number(process.env.SETTLEMENT_PROCESSING_TIMEOUT_MS || 30 * 60 * 1000),
    /** 服务启动后首次扫库延迟，默认 60 秒 */
    startupDelayMs: Number(process.env.SETTLEMENT_RECONCILE_STARTUP_DELAY_MS || 60 * 1000),
  },
};
