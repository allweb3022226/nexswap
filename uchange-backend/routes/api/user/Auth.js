'use strict'; // 启用严格模式

/**
 * 认证相关路由（挂载前缀 /api/auth）
 *
 * 路由一览：
 *   POST /api/auth/guest-init — 兼容旧客户端（推荐改用 POST /api/invite/bind）
 *   POST /api/auth/register   — 注册账号 / 游客转正
 *   POST /api/auth/login      — 登录并签发 JWT
 *
 * 与邀请绑定的关系：
 *   - 分享链接 ?ref= 应先调 /api/invite/bind 绑上级（游客档案）
 *   - 本文件的 register 负责设用户名密码；有 guest_id 时为转正，不改 parentId
 */

const router = require('express').Router(); // 子路由，在 app.js 挂载到 /api/auth
const { authLimiter } = require('../../../middlewares/rateLimit'); // 登录/注册限流
const bcrypt = require('bcrypt'); // 密码校验
const UserModel = require('../../../models/UserModel'); // 用户表
const { createAccessToken } = require('../../../services/auth/token'); // 签发 JWT
const {
  registerUser,
  InvalidInviteCodeError,
  GuestNotFoundError,
} = require('../../../services/user/register'); // 注册 / 转正事务
const { guestInit } = require('../../../services/user/inviteBind'); // guest-init 共用逻辑

// POST /api/auth/guest-init — 游客初始化（兼容旧版；新前端请用 /api/invite/bind）
router.post('/guest-init', authLimiter, async function (req, res) {
  try {
    // 步骤 1：读取 body 参数
    const incomingGuestId = req.body.guest_id
      ? String(req.body.guest_id).trim()
      : '';
    const ref =
      req.body.ref == null || String(req.body.ref).trim() === ''
        ? null
        : String(req.body.ref).trim();

    // 步骤 2：调用邀请绑定服务（有 ref 才建档；无 ref 只返回 profileReady: false）
    const data = await guestInit({
      ref,
      guestId: incomingGuestId || undefined,
    });

    // 步骤 3：返回成功
    return res.status(200).json({
      code: 200,
      msg: 'success',
      data,
    });
  } catch (error) {
    // 步骤 4：邀请码无效
    if (error instanceof InvalidInviteCodeError) {
      return res.status(400).json({
        code: 400,
        msg: error.message,
        data: null,
      });
    }
    // 步骤 5：其它异常
    return res.status(500).json({
      code: 500,
      msg: '游客初始化失败',
      data: null,
    });
  }
});

// POST /api/auth/register — 注册 / 游客转正
router.post('/register', authLimiter, async function (req, res) {
  try {
    // 步骤 1：读取 body 参数
    const { username, password, ref, guest_id: guestId } = req.body;

    // 步骤 2：校验必填项（用户名、密码不能为空）
    if (!username || !password) {
      return res.status(400).json({
        code: 400,
        msg: '用户名或密码不能为空',
        data: null,
      });
    }

    const trimmedUsername = String(username).trim();
    const trimmedPassword = String(password).trim();

    // 步骤 3：调用注册服务
    //   有 guest_id → 游客转正（保留 invite/bind 时绑定的 parentId）
    //   无 guest_id → 全新用户（ref 为空则绑 DEFAULT_PARENT_INVITE_CODE 默认上级）
    const result = await registerUser({
      username: trimmedUsername,
      password: trimmedPassword,
      ref,
      guestId,
    });

    // 步骤 4：返回新用户信息（不含 password）
    return res.status(201).json({
      code: 201,
      msg: 'success',
      data: {
        id: result.id,
        username: result.username,
        inviteCode: result.inviteCode,
        parentId: result.parentId,
        depth: result.depth,
        rootId: result.rootId,
        accountType: result.accountType,
      },
    });
  } catch (error) {
    // 步骤 5：邀请码无效
    if (error instanceof InvalidInviteCodeError) {
      return res.status(400).json({
        code: 400,
        msg: error.message,
        data: null,
      });
    }
    // 步骤 6：游客档案不存在（须先 invite/bind 或 guest-init）
    if (error instanceof GuestNotFoundError) {
      return res.status(404).json({
        code: 404,
        msg: error.message,
        data: null,
      });
    }
    // 步骤 7：用户名或邀请码重复（MongoDB 唯一索引）
    if (error.code === 11000) {
      const field = error.keyPattern ? Object.keys(error.keyPattern)[0] : 'username';
      const msg =
        field === 'inviteCode' ? '邀请码冲突，请重试' : '用户名已存在';
      return res.status(409).json({
        code: 409,
        msg,
        data: null,
      });
    }
    // 步骤 8：其它异常
    return res.status(500).json({
      code: 500,
      msg: '注册失败，请稍后重试',
      data: null,
    });
  }
});

// POST /api/auth/login — 登录
router.post('/login', authLimiter, async function (req, res) {
  try {
    // 步骤 1：读取 body 参数
    const { username, password } = req.body;

    // 步骤 2：校验必填项
    if (!username || !password) {
      return res.status(400).json({
        code: 400,
        msg: '输入为空',
        data: null,
      });
    }

    const trimmedUsername = String(username).trim();
    const trimmedPassword = String(password).trim();

    // 步骤 3：按用户名查库
    const user = await UserModel.findOne({ username: trimmedUsername });

    if (!user) {
      return res.status(404).json({
        code: 404,
        msg: '用户不存在',
        data: null,
      });
    }

    // 步骤 4：游客须先 register 转正，不能直接登录
    if (user.accountType === 'guest') {
      return res.status(403).json({
        code: 403,
        msg: '请先完成注册（携带 guest_id 调用 /api/auth/register）',
        data: null,
      });
    }

    // 步骤 5：校验密码（与库中 bcrypt 哈希比对）
    const passwordOk = await bcrypt.compare(trimmedPassword, user.password);
    if (!passwordOk) {
      return res.status(401).json({
        code: 401,
        msg: '密码错误',
        data: null,
      });
    }

    // 步骤 6：签发 JWT，返回给前端（Authorization: Bearer <token>）
    const token = createAccessToken(user);

    return res.status(200).json({
      code: 200,
      msg: '登入成功',
      data: {
        id: user.id,
        username: user.username,
        token,
        tokenType: 'Bearer',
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
