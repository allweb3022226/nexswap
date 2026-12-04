'use strict';

const { randomUUID } = require('crypto');
const UserModel = require('../../models/UserModel');
const { ensureGuestUser } = require('../user/ensureGuestUser');

/** 从 body / query 读取 ref（仅首次建档时由 ensureGuestUser 使用） */
function pickRef(req) {
  const body = req && req.body ? req.body : {};
  const query = req && req.query ? req.query : {};
  const raw =
    body.ref ||
    body.inviteCode ||
    body.invite_code ||
    query.ref ||
    query.inviteCode;
  if (raw == null || String(raw).trim() === '') return null;
  return String(raw).trim();
}

/**
 * 解析下单身份
 * - 已登录：user_id 取自 JWT
 * - 未登录 + 有 ref：游客建档（绑上级）
 * - 未登录 + 已有 guest_id 档案：复用该用户
 * - 未登录 + 无 ref 且无档案：匿名单（订单入库，不建 user，不参与结算）
 */
async function resolveOrderIdentity(req) {
  const jwtUserId =
    req.user && req.user._id != null ? String(req.user._id).trim() : null;

  if (jwtUserId) {
    return {
      userId: jwtUserId,
      guestId: null,
      identityType: 'user',
    };
  }

  const body = req && req.body ? req.body : {};
  const incomingGuestId = body.guest_id ? String(body.guest_id).trim() : null;
  const ref = pickRef(req);

  if (ref) {
    const guestId = incomingGuestId || randomUUID();
    const guestUser = await ensureGuestUser({ guestId, ref });
    return {
      userId: String(guestUser._id),
      guestId,
      identityType: 'guest',
    };
  }

  if (incomingGuestId) {
    const existing = await UserModel.findOne({ guestId: incomingGuestId })
      .select('_id guestId accountType')
      .lean();
    if (existing) {
      return {
        userId: String(existing._id),
        guestId: incomingGuestId,
        identityType: 'guest',
      };
    }
  }

  return {
    userId: null,
    guestId: null,
    identityType: 'anonymous',
  };
}

module.exports = { resolveOrderIdentity, pickRef };
