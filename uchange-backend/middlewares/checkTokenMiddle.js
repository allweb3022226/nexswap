'use strict';

const jwt = require('jsonwebtoken');
const { secret } = require('../config/config');
const getTokenFromHeader = require('./getTokenFromHeader');

/**
 * 登录校验中间件：必须带有效 JWT 才能继续
 * 用法：router.get('/me', checkToken, handler)
 * 通过后：req.user = { _id, username, ... }
 */
async function checkToken(req, res, next) {
  try {
    // 步骤 1：从请求头取 token
    const token = getTokenFromHeader(req);
    if (!token) {
      return res.json({
        code: 2001,
        msg: 'token不存在，请使用 Authorization: Bearer <jwt>',
        data: null,
      });
    }

    // 步骤 2：校验 token
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch {
      return res.json({
        code: 2004,
        msg: 'token校验失败',
        data: null,
      });
    }

    // 步骤 3：挂到 req，后续路由用 req.user._id
    req.user = payload;

    // 步骤 4：放行
    next();
  } catch {
    return res.status(500).json({
      code: 500,
      msg: '服务器错误',
      data: null,
    });
  }
}

module.exports = checkToken;
