'use strict'; // 启用严格模式，避免隐式全局变量等不安全写法

/**
 * 推荐关系与注册相关工具（供 guest-init / ensureGuestUser / Auth 等调用）
 *
 * 主要能力：
 *   - resolveGuestParentByRef：游客建档时按 ref 找上级（无 ref 不绑默认上级）
 *   - resolveParentByRef：注册用户无 ref 时用 DEFAULT_PARENT_INVITE_CODE
 *   - buildReferralTreeFields / incrementTeamCounts：推荐树字段与团队计数
 *   - registerUser / upgradeGuestUser：完整注册事务
 */

const mongoose = require('mongoose'); // MongoDB ODM，用于 startSession / 事务
const bcrypt = require('bcrypt'); // 密码单向哈希，cost factor = 10
const UserModel = require('../../models/UserModel'); // users 集合模型
const { generateUniqueInviteCode } = require('./inviteCode'); // 碰撞重试生成邀请码
const userConfig = require('./config'); // DEFAULT_PARENT_INVITE_CODE 等平台配置

/** 邀请码无效时抛出，供路由层 instanceof 判断后返回 400 */
class InvalidInviteCodeError extends Error {
  constructor(message = '邀请码无效') {
    super(message); // 设置 error.message
    this.name = 'InvalidInviteCodeError'; // 便于日志与路由区分错误类型
  }
}

/** 游客转正时 guest_id 在库中无对应 guest 文档 */
class GuestNotFoundError extends Error {
  constructor(message = '游客账号不存在，请先访问站点') {
    super(message);
    this.name = 'GuestNotFoundError';
  }
}

/**
 * 上级 path 规范化，兼容老用户 path 为空的情况
 * @param {object} parent 上级用户文档
 * @returns {string} 以 / 结尾的祖先路径前缀，供拼接新用户 path
 */
function normalizeParentPath(parent) {
  const parentId = String(parent._id); // ObjectId → 字符串
  if (parent.path && parent.path.length > 0) {
    // 已有 path：统一保证末尾带 /，便于 `${parentPath}${selfId}/` 拼接
    return parent.path.endsWith('/') ? parent.path : `${parent.path}/`;
  }
  return `/${parentId}/`; // 老数据兜底：path 为空时视为仅含上级自身
}

/**
 * 根据上级计算新用户在推荐树中的字段
 * @param {object|null} parent 上级用户；null 表示无上级（根节点）
 * @param {import('mongoose').Types.ObjectId} selfId 新用户 _id
 */
function buildReferralTreeFields(parent, selfId) {
  const selfIdStr = String(selfId); // path 中存字符串 id
  if (!parent) {
    // 无上级：自身为团队根
    return {
      parentId: null, // 无直推上级
      path: `/${selfIdStr}/`, // 祖先链仅自己
      depth: 0, // 根层级为 0
      rootId: selfId, // 自己就是 root
    };
  }
  return {
    parentId: parent._id, // 直推上级 ObjectId
    path: `${normalizeParentPath(parent)}${selfIdStr}/`, // 上级祖先路径 + 自己
    depth: (parent.depth || 0) + 1, // 比上级深一层
    rootId: parent.rootId || parent._id, // 继承团队根（上级无 rootId 则上级即根）
  };
}

/**
 * 游客建档：仅有 ref 时解析上级；无 ref 返回 null（不绑默认上级）
 * @param {string|null|undefined} ref URL 邀请码
 * @param {import('mongoose').ClientSession} [session] 可选事务会话
 */
async function resolveGuestParentByRef(ref, session) {
  // 步骤 1：没有邀请码 → 游客不绑上级，直接返回 null
  const refIsEmpty = ref == null || String(ref).trim() === '';
  if (refIsEmpty) {
    return null;
  }

  // 步骤 2：规范化邀请码（去首尾空格、转大写，与数据库存储格式一致）
  const inviteCode = String(ref).trim().toUpperCase();

  // 步骤 3：按邀请码查找上级用户（不限账号 status，禁用账号也可作邀请人）
  const searchCondition = { inviteCode };
  const selectFields = '_id parentId path depth rootId inviteCode';

  let parent;
  if (session) {
    // 在事务里查，保证和后面的写操作读到同一份数据
    parent = await UserModel.findOne(searchCondition)
      .select(selectFields)
      .session(session);
  } else {
    parent = await UserModel.findOne(searchCondition).select(selectFields); //没开session也能查询
  }

  // 步骤 4：查不到用户 → 邀请码无效
  if (!parent) {
    throw new InvalidInviteCodeError('邀请码无效');
  }

  return parent;
}

/**
 * 注册用户：ref 为空时使用 DEFAULT_PARENT_INVITE_CODE 找默认上级
 * @param {string|null|undefined} ref 邀请码
 * @param {import('mongoose').ClientSession} [session] 可选事务会话
 */
async function resolveParentByRef(ref, session) {
  const explicitRef =
    ref != null && String(ref).trim() !== ''
      ? String(ref).trim().toUpperCase() // 用户显式填写的 ref
      : null;
  const refCode = explicitRef || userConfig.DEFAULT_PARENT_INVITE_CODE; // 无 ref 回落平台默认码（如 UCHANGE）

  if (!refCode) {
    throw new InvalidInviteCodeError('未配置默认邀请码'); // 配置缺失，无法注册
  }

  let query = UserModel.findOne({ inviteCode: refCode }).select(
    '_id parentId path depth rootId inviteCode'
  );
  if (session) query = query.session(session); // 纳入注册事务
  const parent = await query;

  if (!parent) {
    throw new InvalidInviteCodeError(
      explicitRef ? '邀请码无效' : '默认邀请码无效，请联系管理员' // 区分用户 ref 与平台默认码错误文案
    );
  }

  return parent;
}

/**
 * 沿 parentId 向上，每一层上级的 teamCount 都 +1
 * 例：A → B → C，C 注册时 A、B 的 teamCount 各 +1
 */
async function incrementTeamCounts(parent, session) {
  let ancestor = parent; // 当前处理的上级，从直推上级开始

  while (ancestor) {
    // 本层上级：团队总人数 +1
    await UserModel.updateOne(
      { _id: ancestor._id },
      { $inc: { teamCount: 1 } },
      { session }
    );

    // 没有更上级了 → 结束
    if (!ancestor.parentId) {
      break;
    }

    // 查再上一级
    ancestor = await UserModel.findById(ancestor.parentId)
      .select('_id parentId')
      .session(session)
      .lean();

    // parentId 指向已删除用户等异常 → 安全退出
    if (!ancestor) {
      break;
    }
  }
}

/**
 * 游客转正：不改 parentId / inviteCode / path，只补用户名和密码
 */
async function upgradeGuestUser({ guestId, username, password }) {
  const normalizedGuestId = String(guestId).trim();
  const hashedPassword = await bcrypt.hash(password, 10);
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // 步骤 1：按 guest_id 找游客档案
    const guestUser = await UserModel.findOne({
      guestId: normalizedGuestId,
      accountType: 'guest',
    }).session(session);

    if (!guestUser) {
      throw new GuestNotFoundError();
    }

    // 步骤 2：写入登录凭据，标记为正式用户
    guestUser.username = String(username).trim();
    guestUser.password = hashedPassword;
    guestUser.accountType = 'registered';
    await guestUser.save({ session });

    await session.commitTransaction();
    return guestUser;
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw err;
  } finally {
    session.endSession();
  }
}

/**
 * 路径 B：全新用户注册（事务内完成建用户、建树、更新计数）
 */
async function registerNewUser(username, password, ref) {
  const hashedPassword = await bcrypt.hash(password, 10);
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    // 步骤 1：找上级 + 生成自己的邀请码
    const parent = await resolveParentByRef(ref, session);
    const inviteCode = await generateUniqueInviteCode(session);

    // 步骤 2：插入用户基础信息
    const createdUsers = await UserModel.create(
      [
        {
          username,
          password: hashedPassword,
          inviteCode,
          parentId: parent._id,
          accountType: 'registered',
        },
      ],
      { session }
    );
    const user = createdUsers[0];

    // 步骤 3：写入推荐树字段（path / depth / rootId）
    const treeFields = buildReferralTreeFields(parent, user._id);
    user.path = treeFields.path;
    user.depth = treeFields.depth;
    user.rootId = treeFields.rootId;
    user.parentId = treeFields.parentId;
    await user.save({ session });

    // 步骤 4：直推上级 directCount +1，全体上级 teamCount +1
    await UserModel.updateOne(
      { _id: parent._id },
      { $inc: { directCount: 1 } },
      { session }
    );
    await incrementTeamCounts(parent, session);

    await session.commitTransaction();
    return user;
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw err;
  } finally {
    session.endSession();
  }
}

/**
 * 注册入口：有 guest_id → 游客转正；否则 → 新用户注册
 */
async function registerUser({ username, password, ref, guestId }) {
  const trimmedGuestId = guestId != null ? String(guestId).trim() : '';

  if (trimmedGuestId !== '') {
    return upgradeGuestUser({
      guestId: trimmedGuestId,
      username,
      password,
    });
  }

  return registerNewUser(username, password, ref);
}

module.exports = {
  registerUser, // 注册入口（转正 / 新用户）
  upgradeGuestUser, // 仅转正，可供单独调用
  resolveParentByRef, // 注册用户解析上级
  resolveGuestParentByRef, // 游客建档解析上级
  incrementTeamCounts, // 团队计数递增
  InvalidInviteCodeError, // 邀请码错误类
  GuestNotFoundError, // 游客不存在错误类
  buildReferralTreeFields, // 推荐树字段计算
};
