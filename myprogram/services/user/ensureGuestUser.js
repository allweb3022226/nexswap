'use strict';

/**
 * 游客懒建档（仅在 guest-init 带 ref、或下单时触发）
 *
 * 规则：
 * - 每个 guest_id 对应唯一 users 记录
 * - ref 仅在首次建档时绑定 parentId，之后忽略
 * - 无 ref 时 parentId = null（不绑 DEFAULT_PARENT_INVITE_CODE）
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const UserModel = require('../../models/UserModel');
const { generateUniqueInviteCode } = require('./inviteCode');
const {
  resolveGuestParentByRef,
  buildReferralTreeFields,
  incrementTeamCounts,
  InvalidInviteCodeError,
} = require('./register');

function buildGuestUsername(guestId) {
  const slug = String(guestId).replace(/-/g, '').slice(0, 20).toLowerCase();
  return `g_${slug}`;
}

/**
 * 确保游客账号存在（幂等；已存在则直接返回，不改 parentId）
 * @param {{ guestId: string, ref?: string|null }} params
 */
async function ensureGuestUser({ guestId, ref }) {
  const normalizedGuestId = String(guestId || '').trim();
  if (!normalizedGuestId) {
    throw new Error('guest_id 不能为空');
  }

  const existing = await UserModel.findOne({ guestId: normalizedGuestId })
    .select('_id guestId inviteCode accountType parentId username status')
    .lean();
  if (existing) {
    return existing;
  }

  const session = await mongoose.startSession();
  let createdUser = null;

  try {
    await session.withTransaction(async () => {
      const dup = await UserModel.findOne({ guestId: normalizedGuestId })
        .select('_id guestId inviteCode accountType parentId username status')
        .session(session)
        .lean();
      if (dup) {
        createdUser = dup;
        return;
      }

      const parent = await resolveGuestParentByRef(ref, session);
      const inviteCode = await generateUniqueInviteCode(session);
      const randomPassword = crypto.randomBytes(24).toString('hex');
      const hashedpassword = await bcrypt.hash(randomPassword, 10);

      const [user] = await UserModel.create(
        [
          {
            username: buildGuestUsername(normalizedGuestId),
            password: hashedpassword,
            inviteCode,
            guestId: normalizedGuestId,
            accountType: 'guest',
            parentId: parent ? parent._id : null,
          },
        ],
        { session }
      );

      const treeFields = buildReferralTreeFields(parent, user._id);
      user.path = treeFields.path;
      user.depth = treeFields.depth;
      user.rootId = treeFields.rootId;
      user.parentId = treeFields.parentId;
      await user.save({ session });

      if (parent) {
        await UserModel.updateOne(
          { _id: parent._id },
          { $inc: { directCount: 1 } },
          { session }
        );
        await incrementTeamCounts(parent, session);
      }

      createdUser = user.toObject();
    });
  } catch (err) {
    if (err.code === 11000) {
      const retry = await UserModel.findOne({ guestId: normalizedGuestId })
        .select('_id guestId inviteCode accountType parentId username status')
        .lean();
      if (retry) return retry;
    }
    throw err;
  } finally {
    session.endSession();
  }

  if (createdUser) {
    return createdUser;
  }

  const finalUser = await UserModel.findOne({ guestId: normalizedGuestId })
    .select('_id guestId inviteCode accountType parentId username status')
    .lean();
  if (!finalUser) {
    throw new Error('创建游客账号失败');
  }
  return finalUser;
}

module.exports = {
  ensureGuestUser,
  buildGuestUsername,
  InvalidInviteCodeError,
};
