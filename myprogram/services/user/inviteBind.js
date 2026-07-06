'use strict';

/**
 * 邀请绑定（接受 ref、建档、绑定 parentId）
 * 供 POST /api/invite/bind 与兼容 POST /api/auth/guest-init 共用
 */

const { randomUUID } = require('crypto');
const UserModel = require('../../models/UserModel');
const { ensureGuestUser } = require('./ensureGuestUser');
const { buildInviteLink, buildShareLink } = require('./inviteCode');
const { InvalidInviteCodeError } = require('./register');

/** 组装绑定成功返回体 */
function buildInviteBindData(guestId, user, ref) {
  const inviteCode = user.inviteCode || '';
  const inviterInviteCode = ref ? String(ref).trim().toUpperCase() : '';
  return {
    bound: Boolean(user.parentId),
    profileReady: true,
    guest_id: guestId,
    userId: user._id,
    inviterInviteCode,
    inviteCode,
    inviteLink: inviteCode ? buildInviteLink(inviteCode) : '',
    shareLink: inviteCode ? buildShareLink(inviteCode) : '',
    accountType: user.accountType || 'guest',
    parentId: user.parentId || null,
  };
}

/**
 * 接受邀请码并绑定上级（ref 必填）
 * @param {{ ref: string, guestId?: string }} params
 */
async function bindInviteByRef({ ref, guestId: incomingGuestId }) {
  const refCode = ref == null || String(ref).trim() === '' ? null : String(ref).trim();
  if (!refCode) {
    const err = new Error('ref 不能为空');
    err.code = 'REF_REQUIRED';
    throw err;
  }

  const incoming = incomingGuestId ? String(incomingGuestId).trim() : '';

  // 已有 guest_id 档案 → 直接返回（不改 parentId）
  if (incoming) {
    const existing = await UserModel.findOne({ guestId: incoming })
      .select('_id guestId inviteCode accountType parentId username status')
      .lean();

    if (existing) {
      return buildInviteBindData(incoming, existing, refCode);
    }
  }

  const guestId = incoming || randomUUID();
  const user = await ensureGuestUser({ guestId, ref: refCode });
  return buildInviteBindData(guestId, user, refCode);
}

/**
 * guest-init 兼容：无 ref 时不建档
 * @param {{ ref?: string|null, guestId?: string }} params
 */
async function guestInit({ ref, guestId: incomingGuestId }) {
  const incoming = incomingGuestId ? String(incomingGuestId).trim() : '';
  const refCode = ref == null || String(ref).trim() === '' ? null : String(ref).trim();

  if (incoming) {
    const existing = await UserModel.findOne({ guestId: incoming })
      .select('_id guestId inviteCode accountType parentId username status')
      .lean();

    if (existing) {
      return buildInviteBindData(incoming, existing, refCode || '');
    }
  }

  if (!refCode) {
    return {
      bound: false,
      profileReady: false,
      guest_id: incoming || null,
    };
  }

  return bindInviteByRef({ ref: refCode, guestId: incoming });
}

module.exports = {
  bindInviteByRef,
  guestInit,
  buildInviteBindData,
  InvalidInviteCodeError,
};
