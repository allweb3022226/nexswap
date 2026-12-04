'use strict';

/**
 * 邀请码生成与分享链接
 * - 注册时：generateUniqueInviteCode
 * - 查询邀请页：ensureInviteCode（兼容老用户懒生成）
 */

const UserModel = require('../../models/UserModel');

// 去掉易混淆字符 0/O/1/I
const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_CODE_LEN = 6;
const MAX_RETRIES = 8;

function generateInviteCode() {
  let code = '';
  for (let i = 0; i < INVITE_CODE_LEN; i++) {
    code += INVITE_CHARS[Math.floor(Math.random() * INVITE_CHARS.length)];
  }
  return code;
}

/** 生成全局唯一邀请码，冲突时重试（可在事务 session 内调用） */
async function generateUniqueInviteCode(session) {
  for (let i = 0; i < MAX_RETRIES; i++) {
    const inviteCode = generateInviteCode();
    let existsQuery = UserModel.exists({ inviteCode });
    if (session) existsQuery = existsQuery.session(session);
    const exists = await existsQuery;
    if (!exists) return inviteCode;
  }
  throw new Error('生成邀请码失败');
}

/** 分享链接（主）：打开首页即可交易并 guest-init 建档 */
function buildShareLink(inviteCode) {
  const base = (process.env.APP_WEB_URL || 'https://www.uchange.cc').replace(/\/$/, '');
  return `${base}/?ref=${encodeURIComponent(inviteCode)}`;
}

/** 兼容旧字段名，与 shareLink 相同 */
function buildInviteLink(inviteCode) {
  return buildShareLink(inviteCode);
}

/** 确保用户已有邀请码；无则写入（供 /api/user/invite 及历史用户补全） */
async function ensureInviteCode(userId) {
  const existing = await UserModel.findById(userId)
    .select('inviteCode directCount teamCount username status')
    .lean();

  if (!existing) return null;
  if (existing.inviteCode) return existing;

  for (let i = 0; i < MAX_RETRIES; i++) {
    const inviteCode = generateInviteCode();
    try {
      const updated = await UserModel.findOneAndUpdate(
        {
          _id: userId,
          $or: [
            { inviteCode: { $exists: false } },
            { inviteCode: null },
            { inviteCode: '' },
          ],
        },
        { $set: { inviteCode } },
        { new: true }
      )
        .select('inviteCode directCount teamCount username status')
        .lean();

      if (updated) return updated;

      const refetched = await UserModel.findById(userId)
        .select('inviteCode directCount teamCount username status')
        .lean();
      if (refetched && refetched.inviteCode) return refetched;
    } catch (err) {
      if (err.code === 11000) continue;
      throw err;
    }
  }

  throw new Error('生成邀请码失败');
}

module.exports = {
  generateInviteCode,
  generateUniqueInviteCode,
  buildInviteLink,
  buildShareLink,
  ensureInviteCode,
};
