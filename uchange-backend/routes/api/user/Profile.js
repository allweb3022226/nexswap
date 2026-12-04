'use strict'; // 启用严格模式

/**
 * 用户资料与邀请路由（挂载前缀 /api/user）
 *
 * 路由一览：
 *   GET  /api/user/me          — 个人信息 + 业绩 + 等级 + 佣金余额
 *   GET  /api/user/invite            — 邀请码、分享链接、团队人数
 *   GET  /api/user/direct-referrals  — 直推下级列表（一层）
 *   GET  /api/user/fund-records      — 佣金明细（分销 / 极差）
 *   GET  /api/user/withdraw-records  — 提现明细（含审核状态）
 *   GET  /api/user/orders            — 我的兑换订单列表
 *
 * 需登录接口均使用 checkToken，从 req.user._id 取当前用户 id
 */

const router = require('express').Router(); // 子路由，在 routes/api/user/index.js 挂载到 /user
const checkToken = require('../../../middlewares/checkTokenMiddle'); // JWT 校验中间件
const UserModel = require('../../../models/UserModel'); // 用户表
const CommissionLedgerModel = require('../../../models/CommissionLedgerModel'); // 佣金账本
const CommissionWithdrawalModel = require('../../../models/CommissionWithdrawalModel'); // 提现记录
const OrderModel = require('../../../models/OrderModel'); // 兑换订单
const { ensureInviteCode, buildInviteLink, buildShareLink } = require('../../../services/user/inviteCode');

/** 账本模块 → 前端展示类型 */
function ledgerModuleToType(commissionModule) {
  if (commissionModule === 'two_tier') return '分销佣金';
  if (commissionModule === 'differential') return '极差佣金';
  return '其他';
}

/** 提现状态 → 中文展示 */
function withdrawalStatusLabel(status) {
  const map = {
    pending: '审核中',
    approved: '已通过',
    paid: '已打款',
    rejected: '已拒绝',
  };
  return map[status] || status;
}

/** Changelly 订单状态 → 中文展示 */
function orderStatusLabel(status) {
  const map = {
    waiting: '等待付款',
    hold: '暂停',
    confirming: '确认中',
    exchanging: '兑换中',
    sending: '发送中',
    finished: '已完成',
    failed: '失败',
    refunded: '已退款',
    expired: '已过期',
    overdue: '已逾期',
  };
  return map[status] || status;
}

/** 订单时间：优先库 updatedAt，否则 Changelly 微秒 createdAt */
function orderDisplayTime(row) {
  if (row.updatedAt) return row.updatedAt;
  if (typeof row.createdAt === 'number' && row.createdAt > 0) {
    return new Date(row.createdAt / 1000);
  }
  return row.createdAt || null;
}

/** 格式化为 YYYY-MM-DD HH:mm:ss */
function formatDateTime(value) {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
}

// GET /api/user/me — 个人信息 + 业绩 + 等级 + 佣金余额
router.get('/me', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：查用户资料（不返回 password）
    const selectFields = [
      'username',
      'email',
      'emailVerified',
      'status',
      'accountType',
      'inviteCode',
      'directCount',
      'teamCount',
      'teamVolumeTotal',
      'level',
      'levelRate',
      'levelUpdatedAt',
      'commissionTotal',
      'availableBalance',
      'frozenBalance',
      'createdAt',
    ].join(' ');

    let user = await UserModel.findById(userId).select(selectFields).lean();

    // 步骤 3：用户不存在（token 有效但文档已删）
    if (!user) {
      return res.status(404).json({
        code: 404,
        msg: '用户不存在',
        data: null,
      });
    }

    // 步骤 4：老用户可能没有邀请码，这里懒生成一次
    if (!user.inviteCode) {
      const patched = await ensureInviteCode(userId);
      if (patched && patched.inviteCode) {
        user.inviteCode = patched.inviteCode;
      }
    }

    // 步骤 5：组装返回给前端的数据
    const profile = {
      id: user._id,
      username: user.username,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
      accountType: user.accountType || 'registered',
      status: user.status || 'active',

      inviteCode: user.inviteCode || '',
      shareLink: user.inviteCode ? buildShareLink(user.inviteCode) : '',
      inviteLink: user.inviteCode ? buildShareLink(user.inviteCode) : '',
      directCount: user.directCount || 0,
      teamCount: user.teamCount || 0,

      //teamVolumeTotal: user.teamVolumeTotal || 0,
      level: user.level || 'none',
      //levelRate: user.levelRate || '0',
      //levelUpdatedAt: user.levelUpdatedAt || null,

      commissionTotal: user.commissionTotal || 0,
      availableBalance: user.availableBalance || 0,
      //frozenBalance: user.frozenBalance || 0,

      createdAt: user.createdAt || null,
    };

    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: profile,
    });
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

// GET /api/user/invite — 邀请码、分享链接、直推/团队人数
router.get('/invite', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：确保用户有邀请码（老用户无码时懒生成）
    const user = await ensureInviteCode(userId);

    // 步骤 3：用户不存在（token 有效但文档已删）
    if (!user) {
      return res.status(404).json({
        code: 404,
        msg: '用户不存在',
        data: null,
      });
    }

    // 步骤 4：组装邀请相关数据（shareLink 为主分享链接）
    const inviteInfo = {
      inviteCode: user.inviteCode || '',
      shareLink: user.inviteCode ? buildShareLink(user.inviteCode) : '',
      inviteLink: user.inviteCode ? buildInviteLink(user.inviteCode) : '',
      directCount: user.directCount || 0,
      teamCount: user.teamCount || 0,
    };

    // 步骤 5：返回成功
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data: inviteInfo,
    });
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

// GET /api/user/direct-referrals — 直推下级列表（parentId = 当前用户）
router.get('/direct-referrals', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：解析分页参数
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 20,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 3：查直推下级（parentId 指向本人，仅一层）
    const filter = { parentId: userId };  //找到上级都是本账号的用户信息
    const total = await UserModel.countDocuments(filter); //统计符合条件的用户将总数
    const rows = await UserModel.find(filter)
      .select('username accountType status createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean();

    // 步骤 4：组装列表（name / time 兼容邀请列表页）
    const list = rows.map((row) => {
      const createdAt = row.createdAt ? new Date(row.createdAt) : null;
      const time = formatDateTime(createdAt);
      return {
        id: row._id,
        username: row.username,
        name: row.username,
        accountType: row.accountType || 'registered',
        status: row.status || 'active',
        active: row.status !== 'disabled',
        createdAt: row.createdAt || null,
        time,
      };
    });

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
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

// GET /api/user/fund-records — 佣金明细（仅入账：分销 / 极差）
router.get('/fund-records', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：解析分页参数（page 默认 1，pageSize 默认 20，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 20,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 3：查佣金账本（beneficiaryId = 本人，只含分销 / 极差入账）
    const filter = { beneficiaryId: userId };
    const total = await CommissionLedgerModel.countDocuments(filter);
    const rows = await CommissionLedgerModel.find(filter)
      .select('commissionModule commissionAmount confirmedAt createdAt')
      .sort({ confirmedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean();

    // 步骤 4：组装列表（金额、类型、时间）
    const list = rows.map((row) => {
      const at = row.confirmedAt || row.createdAt;
      return {
        id: String(row._id),
        amount: row.commissionAmount,
        module: row.commissionModule || '',
        type: ledgerModuleToType(row.commissionModule),
        time: formatDateTime(at),
      };
    });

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
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

// GET /api/user/withdraw-records — 提现明细（含审核 / 打款状态）
router.get('/withdraw-records', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：解析分页参数（page 默认 1，pageSize 默认 20，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 20,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 3：组装查询条件（可选 ?status=pending|approved|paid|rejected 筛选）
    const filter = { userId };
    const statusRaw = String(req.query.status || '').trim();
    const allowedStatus = ['pending', 'approved', 'paid', 'rejected'];
    if (statusRaw && allowedStatus.includes(statusRaw)) {
      filter.status = statusRaw;
    }

    // 步骤 4：查提现记录，按申请时间倒序
    const total = await CommissionWithdrawalModel.countDocuments(filter);
    const rows = await CommissionWithdrawalModel.find(filter)
      .select('amount currency address status txHash rejectReason createdAt updatedAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean();

    // 步骤 5：组装列表（金额、状态、地址、链上哈希等）
    const list = rows.map((row) => {
      const status = row.status || 'pending';
      const at = row.updatedAt || row.createdAt;
      return {
        id: String(row._id),
        amount: row.amount,
        currency: row.currency || 'USDT',
        address: row.address || '',
        status,
        statusLabel: withdrawalStatusLabel(status),
        txHash: row.txHash || '',
        rejectReason: row.rejectReason || '',
        time: formatDateTime(at),
        createdAt: row.createdAt || null,
        updatedAt: row.updatedAt || null,
      };
    });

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
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

// GET /api/user/orders — 我的兑换订单（user_id = 当前用户）
router.get('/orders', checkToken, async function (req, res) {
  try {
    // 步骤 1：从 JWT 里取出当前登录用户 id
    const userId = req.user._id;

    // 步骤 2：解析分页参数（page 默认 1，pageSize 默认 20，最大 100）
    const pageRaw = Number.parseInt(String(req.query.page), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const pageSizeRaw = Number.parseInt(String(req.query.pageSize), 10);
    const pageSize = Math.min(
      Number.isFinite(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 20,
      100
    );
    const skip = (page - 1) * pageSize;

    // 步骤 3：组装查询条件（仅本人订单；可选 ?status= 与 ?id= 筛选）
    const filter = { user_id: userId };

    const orderId = String(req.query.id || '').trim();
    if (orderId) {
      filter.id = orderId;
    }

    const statusRaw = String(req.query.status || '').trim();
    const allowedStatus = [
      'waiting',
      'hold',
      'confirming',
      'exchanging',
      'sending',
      'finished',
      'failed',
      'refunded',
      'expired',
      'overdue',
    ];
    if (statusRaw && allowedStatus.includes(statusRaw)) {
      filter.status = statusRaw;
    }

    // 步骤 4：查订单，按最近更新时间倒序
    const total = await OrderModel.countDocuments(filter);
    const rows = await OrderModel.find(filter)
      .select(
        'id status type amountExpectedFrom amountExpectedTo amountFrom amountTo currencyFrom currencyTo fromCoin toCoin fromNetwork toNetwork fromImage toImage payinAddress payoutAddress createdAt updatedAt'
      )
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean();

    // 步骤 5：组装列表（兼容订单列表页 fromSym / toSym 等字段）
    const list = rows.map((row) => {
      const status = row.status || 'waiting';
      const at = orderDisplayTime(row);
      const fromSym = (row.fromCoin || row.currencyFrom || '').toUpperCase();
      const toSym = (row.toCoin || row.currencyTo || '').toUpperCase();
      return {
        id: row.id,
        status,
        statusLabel: orderStatusLabel(status),
        type: row.type || '',
        fromAmount: row.amountExpectedFrom || row.amountFrom || '',
        toAmount: row.amountExpectedTo || row.amountTo || '',
        fromSym,
        toSym,
        fromNetwork: row.fromNetwork || '',
        toNetwork: row.toNetwork || '',
        fromImage: row.fromImage || '',
        toImage: row.toImage || '',
        payinAddress: row.payinAddress || '',
        payoutAddress: row.payoutAddress || '',
        time: formatDateTime(at),
        savedAt: at ? new Date(at).getTime() : null,
      };
    });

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
  } catch (error) {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误，请稍后重试',
      data: null,
    });
  }
});

module.exports = router;