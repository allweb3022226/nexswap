'use strict';

/**
 * 佣金账本
 *
 * GET /api/admin/commissions
 *   query: page, pageSize, orderId, buyerId, beneficiaryId,
 *          beneficiaryUsername, commissionModule, commissionType
 */

const mongoose = require('mongoose');
const router = require('express').Router();
const UserModel = require('../../../models/UserModel');
const CommissionLedgerModel = require('../../../models/CommissionLedgerModel');

// GET /api/admin/commissions — 分页佣金明细
router.get('/', async (req, res) => {
  try {
    // 步骤 1：解析分页参数（page 默认 1，pageSize 默认 50，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 50,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 2：组装筛选条件（有传参才加入 filter）
    const filter = {};

    const orderId = String(req.query.orderId ?? '').trim();
    if (orderId) {
      filter.orderId = orderId;
    }

    const buyerId = String(req.query.buyerId ?? '').trim();
    if (buyerId && mongoose.Types.ObjectId.isValid(buyerId)) {
      filter.buyerId = buyerId;
    }

    const beneficiaryId = String(req.query.beneficiaryId ?? '').trim();
    if (beneficiaryId && mongoose.Types.ObjectId.isValid(beneficiaryId)) {
      filter.beneficiaryId = beneficiaryId;
    }

    const beneficiaryUsername = String(req.query.beneficiaryUsername ?? '').trim();
    if (beneficiaryUsername) {
      const users = await UserModel.find({
        username: { $regex: beneficiaryUsername, $options: 'i' },
      }).select('_id').lean();
      const userIds = users.map((u) => u._id);
      filter.beneficiaryId = userIds.length ? { $in: userIds } : { $in: [] };
    }

    const commissionModule = String(req.query.commissionModule ?? '').trim();
    if (commissionModule === 'two_tier' || commissionModule === 'differential') {
      filter.commissionModule = commissionModule;
    }

    const commissionType = String(req.query.commissionType ?? '').trim();
    if (['two_tier_l1', 'two_tier_l2', 'differential'].includes(commissionType)) {
      filter.commissionType = commissionType;
    }

    // 步骤 3：并行查总数 + 当前页列表
    const [total, rows] = await Promise.all([
      CommissionLedgerModel.countDocuments(filter),
      CommissionLedgerModel.find(filter)
        .select({
          orderId: 1,
          buyerId: 1,
          beneficiaryId: 1,
          commissionType: 1,
          baseAmount: 1,
          commissionAmount: 1,
          confirmedAt: 1,
        })
        .sort({ confirmedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
    ]);

    // 步骤 4：批量反查受益人 username
    const beneficiaryIds = [];
    for (const row of rows) {
      if (row.beneficiaryId) {
        beneficiaryIds.push(String(row.beneficiaryId));
      }
    }
    const uniqueBeneficiaryIds = [...new Set(beneficiaryIds)];

    let users = [];
    if (uniqueBeneficiaryIds.length > 0) {
      users = await UserModel.find({ _id: { $in: uniqueBeneficiaryIds } })
        .select('username')
        .lean();
    }

    const userMap = {};
    for (const u of users) {
      userMap[String(u._id)] = u.username || '';
    }

    // 步骤 5：组装列表字段（与前端 List.vue 对齐）
    const list = rows.map((row) => ({
      orderId: row.orderId || '',
      beneficiaryId: row.beneficiaryId ? String(row.beneficiaryId) : '',
      username: row.beneficiaryId ? (userMap[String(row.beneficiaryId)] || '') : '',
      commissionAmount: row.commissionAmount ?? 0,
      commissionType: row.commissionType || '',
      baseAmount: row.baseAmount ?? 0,
      buyerId: row.buyerId ? String(row.buyerId) : '',
      confirmedAt: row.confirmedAt || null,
    }));

    // 步骤 6：返回分页结果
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

module.exports = router;
