'use strict'; // 启用严格模式

/**
 * 用户等级升级（事件驱动）
 *
 * 触发：业绩冒泡后 OrderSettlementWorker 在事务提交后调用 upgradeUsersByIds
 * 不在结算事务内改级；当笔级差用旧 levelRate，下一笔订单起用新等级
 *
 * 策略：等级取 max(当前等级, 业绩等级)，只升不降
 * （含管理员在库中手动调高；业绩达标仍可自动升到更高档）
 */

const UserModel = require('../../models/UserModel'); // 读写 level / levelRate
const config = require('./config'); // levelRules 门槛配置

/** 等级排序：none < L1 < L2 < L3 */
const LEVEL_RANK = { none: 0, L1: 1, L2: 2, L3: 3 };

/** level 与 levelRate 对应关系（与 UserModel enum 一致） */
const LEVEL_TO_RATE = { none: '0', L1: '0.1', L2: '0.2', L3: '0.3' };

/**
 * 取较高等级（只升不降）
 * @param {string} currentLevel
 * @param {string} volumeLevel 按业绩算出的等级
 * @returns {string}
 */
function pickHigherLevel(currentLevel, volumeLevel) {
  const cur = LEVEL_RANK[currentLevel] ?? 0;
  const vol = LEVEL_RANK[volumeLevel] ?? 0;
  return cur >= vol ? currentLevel : volumeLevel;
}

/**
 * 根据 level 返回 levelRate
 * @param {string} level
 * @returns {string}
 */
function levelToRate(level) {
  return LEVEL_TO_RATE[level] || '0';
}

/**
 * 根据 teamVolumeTotal 计算应得等级（纯函数，不写库）
 * @param {number} volume 伞下累计成交额
 * @returns {{ level: string, levelRate: string }}
 */
function resolveLevelByVolume(volume) {
  let matched = { level: 'none', levelRate: '0' }; // 默认无等级

  for (const rule of config.levelRules) {
    if (volume >= rule.minTeamVolume) {
      matched = { level: rule.level, levelRate: rule.levelRate }; // 命中最高档
      break; // rules 从高门槛到低排列，第一个即最高
    }
  }

  return matched;
}

/**
 * 单用户等级评估与更新（调用方需传入含最新 teamVolumeTotal 的 user）
 * @param {object} user
 */
async function upgradeUserLevel(user) {
  const volume = Number(user.teamVolumeTotal || 0); // 当前伞下业绩
  const byVolume = resolveLevelByVolume(volume); // 按业绩算出的等级
  const currentLevel = user.level || 'none';

  // 只升不降：手动调高或历史等级高于业绩档位时保持现状
  const finalLevel = pickHigherLevel(currentLevel, byVolume.level);
  const finalRate = levelToRate(finalLevel);

  if (currentLevel === finalLevel && user.levelRate === finalRate) {
    return { updated: false }; // 等级未变，跳过写库
  }

  await UserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        level: finalLevel, // 更新等级标识
        levelRate: finalRate, // 更新级差比例
        levelUpdatedAt: new Date(), // 记录变更时间
      },
    }
  );

  return { updated: true, level: finalLevel, levelRate: finalRate };
}

/**
 * 按用户 id 查库后评估升级
 * @param {import('mongoose').Types.ObjectId|string} userId
 */
async function upgradeUserById(userId) {
  const user = await UserModel.findById(userId)
    .select('_id teamVolumeTotal level levelRate status')
    .lean();

  if (!user || user.status !== 'active') {
    return { updated: false, reason: '用户不存在或已禁用' };
  }

  return upgradeUserLevel(user); // 委托单用户升级逻辑
}

/**
 * 批量升级：业绩冒泡事件入口，只处理 ancestorIds 列表
 * @param {Array} userIds 本次 teamVolumeTotal 有变动的上级 id
 * @returns {Promise<{ checked: number, upgraded: number }>}
 */
async function upgradeUsersByIds(userIds) {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return { checked: 0, upgraded: 0 }; // 无待检查用户
  }

  const uniqueIds = [...new Set(userIds.map((id) => String(id)))]; // 去重
  let upgraded = 0; // 实际发生等级变更的人数

  for (const id of uniqueIds) {
    const result = await upgradeUserById(id); // 逐个评估
    if (result.updated) upgraded += 1;
  }

  return { checked: uniqueIds.length, upgraded };
}

module.exports = {
  pickHigherLevel,
  levelToRate,
  resolveLevelByVolume,
  upgradeUserLevel,
  upgradeUserById,
  upgradeUsersByIds,
};
