'use strict'; // 启用严格模式

/**
 * 业绩查询路由（挂载前缀 /api/user/performance）
 *
 * 完整路径：GET /api/user/performance
 * 需登录：Authorization: Bearer <jwt>
 *
 * 数据来自 UserModel 汇总字段（由 PerformanceService 在订单 finished 后维护）：
 *   teamVolumeTotal — 伞下累计成交额 V（USDT），不含本人
 *   level / levelRate — 业绩达标后由 LevelUpgradeJob 事件驱动升级
 *   levelUpdatedAt    — 等级最近一次变更时间
 */

const router = require('express').Router(); // 子路由，在 routes/api/user/index.js 挂载
const checkToken = require('../../../middlewares/checkTokenMiddle'); // JWT 校验，通过后 req.user 可用
const UserModel = require('../../../models/UserModel'); // 用户表

// GET /api/user/performance — 查询当前登录用户的团队业绩与等级
router.get('/', checkToken, async function (req, res) {
  try {
    const user = await UserModel.findById(req.user._id) // 从 token 解析出的 _id 查当前用户
      .select('teamVolumeTotal level levelRate levelUpdatedAt') // 只取业绩相关字段
      .lean(); // 只读查询，返回普通对象

    if (!user) {
      return res.status(404).json({
        code: 404,
        msg: '用户不存在',
        data: null,
      }); // token 有效但用户已删库等异常情况
    }

    return res.status(200).json({
      code: 200,
      msg: '查询成功',
      data: {
        teamVolumeTotal: user.teamVolumeTotal || 0, // 伞下累计成交额，默认 0
        level: user.level || 'none', // 等级：none / L1 / L2 / L3
        levelRate: user.levelRate || '0', // 级差比例：0 / 0.01 / 0.02 / 0.03
        levelUpdatedAt: user.levelUpdatedAt || null, // 未升过级则为 null
      },
    });
  } catch (err) {
    return res.status(500).json({
      code: 500,
      msg: '查询失败',
      data: err.message || String(err), // 开发期便于排查，生产可改为 null
    });
  }
});

module.exports = router; // 导出供 routes/api/user/index.js 挂载
