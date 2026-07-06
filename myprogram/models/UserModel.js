const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  // ── 身份与账号 ──────────────────────────────────────────
  username: {
    type: String,
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 150,
    unique: true,
    // 登录用户名，全局唯一
  },
  password: {
    type: String,
    required: true,
    trim: true,
    minlength: 6,
    maxlength: 150,
    // bcrypt 加密后的密码，明文不入库
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    // 邮箱，选填；用于验证码注册、找回密码等
  },
  emailVerified: {
    type: Boolean,
    default: false,
    // 邮箱是否已通过验证码验证
  },
  status: {
    type: String,
    enum: ['active', 'disabled'],
    default: 'active',
    // 账号状态：active 正常 / disabled 禁用（禁止登录与结算）
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
    // 角色：user 普通用户 / admin 管理员
  },
  accountType: {
    type: String,
    enum: ['guest', 'registered'],
    default: 'registered',
    // guest：游客自动建档；registered：已转正可登录
  },
  guestId: {
    type: String,
    trim: true,
    // 浏览器游客 UUID，与 accountType=guest 对应，全局唯一
  },

  // ── 无限代推荐关系 ────────────────────────────────────────
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'users',
    default: null,
    // 直推上级；游客首次建档或注册时通过 ref / 默认邀请码绑定，之后不变
  },
  path: {
    type: String,
    default: '',
    // 祖先路径，如 /rootId/parentId/selfId/，便于查伞下团队
  },
  depth: {
    type: Number,
    default: 0,
    min: 0,
    // 在推荐树中的层级深度，无上级为 0
  },
  rootId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'users',
    default: null,
    // 所属团队根节点用户 ID；无上级时通常等于自身 _id
  },
  inviteCode: {
    type: String,
    trim: true,
    uppercase: true,
    // 本用户的邀请码，供他人注册时填写 ref；注册时生成，全局唯一
  },

  // ── 团队人数（冗余计数，注册/下级注册时维护）────────────
  directCount: {
    type: Number,
    default: 0,
    min: 0,
    // 直推下级人数（仅一层）
  },
  teamCount: {
    type: Number,
    default: 0,
    min: 0,
    // 全体下级人数（无限代，不含本人）
  },

  // ── 业绩汇总（finished 订单产生，PerformanceService 向上冒泡更新）─
  teamVolumeTotal: {
    type: Number,
    default: 0,
    min: 0,
    // 团队累计总成交额 V（USDT）：伞下全体下级 finished 订单成交额之和，不含本人
    // 用于等级升级门槛（10万/20万/50万）及 GET /api/user/performance
  },

  // ── 级差等级（业绩冒泡后事件驱动升级 LevelUpgradeJob，单笔结算事务内不改级）─
  level: {
    type: String,
    enum: ['none', 'L1', 'L2', 'L3'],
    default: 'none',
    // none 普通；L1/L2/L3 对应团队业绩 10万/20万/50万 USDT
  },
  levelRate: {
    type: String,
    enum: ['0', '0.01', '0.02', '0.03'],
    default: '0',
    // 级差占用比例上限：0 / 1% / 2% / 3%；结算时快照，见 DifferentialCalculator
  },
  levelUpdatedAt: {
    type: Date,
    default: null,
    // 等级最近一次变更时间
  },

  // ── 佣金余额（由 TwoTierCalculator / DifferentialCalculator 写入 ledger 后同步增加）─
  commissionTotal: {
    type: Number,
    default: 0,
    min: 0,
    // 历史累计获得佣金总额（含已提现）
  },
  availableBalance: {
    type: Number,
    default: 0,
    min: 0,
    // 可提现余额
  },
  frozenBalance: {
    type: Number,
    default: 0,
    min: 0,
    // 冻结中余额（提现审核中等）
  },
  withdrawAddress: {
    type: String,
    trim: true,
    default: '',
    // 默认提现收款地址（链上地址或平台约定格式）
  },
}, {
  timestamps: true, // 自动维护 createdAt、updatedAt
});

// 索引：email 仅非空时唯一；inviteCode 唯一；parentId、path 便于查团队
UserSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string', $gt: '' },
    },
  }
);
UserSchema.index({ inviteCode: 1 }, { unique: true, sparse: true });
UserSchema.index({ guestId: 1 }, { unique: true, sparse: true });
UserSchema.index({ parentId: 1 });
UserSchema.index({ path: 1 });

const UserModel = mongoose.model('users', UserSchema);

module.exports = UserModel;
