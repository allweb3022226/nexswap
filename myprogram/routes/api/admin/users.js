'use strict';

/**
 * 用户管理
 *
 * GET   /api/admin/users
 *   query: page, pageSize, username, inviteCode, accountType, status, level
 *
 * GET   /api/admin/users/:id
 *   用户详情 + 直推下级 / 最近订单 / 佣金 / 提现（可选）
 *
 * PATCH /api/admin/users/:id/status
 *   body: { status: 'active' | 'disabled' }
 *
 * PATCH /api/admin/users/:id/level
 *   body: { level: 'none' | 'L1' | 'L2' | 'L3' }
 */

const router = require('express').Router();
const mongoose = require('mongoose');
const UserModel = require('../../../models/UserModel');
const OrderModel = require('../../../models/OrderModel');
const CommissionLedgerModel = require('../../../models/CommissionLedgerModel');
const { buildShareLink } = require('../../../services/user/inviteCode');
const { levelToRate } = require('../../../services/settlement/LevelUpgradeJob');

// GET /api/admin/users — 分页用户列表
router.get('/', async (req, res) => {
  try {
    // 步骤 1：解析分页参数（page 默认 1，pageSize 默认 50，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10); // query 页码转整数，非法则为 NaN
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1; // 是数字,切大于0,否则页码至为 1
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);//前端传的每页条数
    const pageSize = Math.min(  //在2个数字中取较小的.
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 50, // 未传或非法时用 50
      100 // 单页上限，防止一次拉太多
    );
    const skip = (page - 1) * pageSize; // MongoDB skip：跳过前面若干条

    // 步骤 2：组装筛选条件（有传参才加入 filter）
    const filter = {};

    const username = req.query.username != null ? String(req.query.username).trim() : '';
    if (username) {
      filter.username = { $regex: username, $options: 'i' };
    }

    const inviteCode = req.query.inviteCode != null ? String(req.query.inviteCode).trim().toUpperCase() : '';
    if (inviteCode) {
      filter.inviteCode = inviteCode;
    }

    const accountType = req.query.accountType != null ? String(req.query.accountType).trim() : '';
    if (accountType === 'registered' || accountType === 'guest') {
      filter.accountType = accountType;
    }

    const status = req.query.status != null ? String(req.query.status).trim() : '';
    if (status === 'active' || status === 'disabled') {
      filter.status = status;
    }

    const level = req.query.level != null ? String(req.query.level).trim() : '';
    if (['none', 'L1', 'L2', 'L3'].includes(level)) {
      filter.level = level;
    }

    // 步骤 3：并行查总数 + 当前页列表（不返回 password）
    

    const [total, rows] = await Promise.all([
      UserModel.countDocuments(filter),
      UserModel.find(filter)
        .select({_id:1, username:1, accountType:1, status:1 ,inviteCode:1 ,
             level:1, teamVolumeTotal:1 ,availableBalance:1 ,directCount:1, createdAt:1})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
    ]);

    // 步骤 4：组装列表字段（_id → id，补默认值）
    const list = rows.map((row) => ({
      id: String(row._id),
      username: row.username,
      accountType: row.accountType || 'registered',
      status: row.status || 'active',
      inviteCode: row.inviteCode || '',
      level: row.level || 'none',
      teamVolumeTotal: row.teamVolumeTotal || 0,
      availableBalance: row.availableBalance || 0,
      directCount: row.directCount || 0,
      createdAt: row.createdAt || null,
    }));

    // 步骤 5：返回分页结果
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: {
        total,
        page,
        pageSize,
        list,
      },
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '查询失败',
      data: null,
    });
  }
});

// GET /api/admin/users/:id — 用户详情
router.get('/:id', async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }

    // 步骤 1：查用户（不返回 password）
    const row = await UserModel.findById(id)
      .select({
        password: 0,
      })
      .lean();

    if (!row) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }

    // 步骤 2：并行查上级、直推下级、最近订单、最近佣金
    const [
      parent,
      directTotal,
      directRows,
      recentOrders,
      recentCommissions,
    ] = await Promise.all([
      row.parentId
        ? UserModel.findById(row.parentId).select('username inviteCode').lean()
        : null,
      UserModel.countDocuments({ parentId: id }),
      UserModel.find({ parentId: id })
        .select({ username: 1, accountType: 1, status: 1, createdAt: 1 })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
      OrderModel.find({ user_id: id })
        .select({ id: 1, status: 1, turnoverUsdt: 1, updatedAt: 1 })
        .sort({ updatedAt: -1 })
        .limit(10)
        .lean(),
      CommissionLedgerModel.find({ beneficiaryId: id })
        .select({ orderId: 1, commissionType: 1, commissionAmount: 1, confirmedAt: 1 })
        .sort({ confirmedAt: -1 })
        .limit(10)
        .lean(),
    ]);

    // 步骤 3：组装直推下级
    const directReferrals = {
      total: directTotal,
      list: directRows.map((item) => ({
        id: String(item._id),
        username: item.username || '',
        accountType: item.accountType || 'registered',
        status: item.status || 'active',
        createdAt: item.createdAt || null,
      })),
    };

    // 步骤 4：组装详情字段（与前端 Detail.vue 对齐）
    const data = {
      id: String(row._id),
      username: row.username || '',
      email: row.email || '',
      emailVerified: row.emailVerified || false,
      accountType: row.accountType || 'registered',
      guestId: row.guestId || '',
      status: row.status || 'active',
      role: row.role || 'user',
      parentId: row.parentId ? String(row.parentId) : '',
      parentUsername: parent?.username || '',
      parentInviteCode: parent?.inviteCode || '',
      path: row.path || '',
      depth: row.depth ?? 0,
      inviteCode: row.inviteCode || '',
      shareLink: row.inviteCode ? buildShareLink(row.inviteCode) : '',
      directCount: row.directCount || 0,
      teamCount: row.teamCount || 0,
      teamVolumeTotal: row.teamVolumeTotal || 0,
      level: row.level || 'none',
      levelRate: row.levelRate || '0',
      levelUpdatedAt: row.levelUpdatedAt || null,
      commissionTotal: row.commissionTotal || 0,
      availableBalance: row.availableBalance || 0,
      frozenBalance: row.frozenBalance || 0,
      withdrawAddress: row.withdrawAddress || '',
      createdAt: row.createdAt || null,
      directReferrals,
      recentOrders: recentOrders.map((order) => ({
        id: order.id || '',
        status: order.status || '',
        turnoverUsdt: order.turnoverUsdt ?? null,
      })),
      recentCommissions: recentCommissions.map((item) => ({
        orderId: item.orderId || '',
        commissionType: item.commissionType || '',
        commissionAmount: item.commissionAmount ?? 0,
      })),
    };

    return res.status(200).json({
      code: 200,
      msg: 'success',
      data,
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '查询失败',
      data: null,
    });
  }
});

// PATCH /api/admin/users/:id/status — 启用 / 禁用
router.patch('/:id/status', async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    const status = req.body?.status != null ? String(req.body.status).trim() : '';

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }
    if (status !== 'active' && status !== 'disabled') {
      return res.status(400).json({ code: 400, msg: '无效状态', data: null });
    }

    const user = await UserModel.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    ).select('_id status').lean();

    if (!user) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }

    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: {
        id: String(user._id),
        status: user.status,
      },
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '操作失败',
      data: null,
    });
  }
});


// PATCH /api/admin/users/:id/level — 设置级差级别
router.patch('/:id/level', async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    const level = req.body?.level != null ? String(req.body.level).trim() : '';

    // 步骤 1：校验 id 与 level
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }
    if (!['none', 'L1', 'L2', 'L3'].includes(level)) {
      return res.status(400).json({ code: 400, msg: '无效等级', data: null });
    }

    // 步骤 2：level → levelRate（与结算 LevelUpgradeJob 一致）
    const levelRate = levelToRate(level);

    // 步骤 3：写库
    const user = await UserModel.findByIdAndUpdate(
      id,
      {
        level,
        levelRate,
        levelUpdatedAt: new Date(),
      },
      { new: true }
    ).select('_id level levelRate levelUpdatedAt').lean();

    if (!user) {
      return res.status(404).json({ code: 404, msg: '用户不存在', data: null });
    }

    // 步骤 4：返回更新结果
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: {
        id: String(user._id),
        level: user.level,
        levelRate: user.levelRate,
        levelUpdatedAt: user.levelUpdatedAt,
      },
    });
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '操作失败',
      data: null,
    });
  }
});

module.exports = router;
