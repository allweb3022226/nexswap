'use strict';

const jwt = require('jsonwebtoken');
const { secret } = require('../config/config');
const getTokenFromHeader = require('./getTokenFromHeader');

/** 有合法 JWT 时写入 req.user；无 token 或校验失败不拦截（游客可继续） */
function optionalAuth(req, res, next) {
  const token = getTokenFromHeader(req);
  if (!token) {
    return next();
  }

  jwt.verify(token, secret, (err, data) => {
    if (!err && data) {
      req.user = data;
    }
    next();
  });
}

module.exports = optionalAuth;
