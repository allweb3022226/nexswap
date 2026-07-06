'use strict';

const jwt = require('jsonwebtoken');
const { secret } = require('../config/config');

function extractBearerToken(req) {
  const auth = req.get('Authorization') || req.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

/** 有合法 JWT 时写入 req.user；无 token 或校验失败不拦截（游客可继续） */
module.exports = function optionalAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }

  jwt.verify(token, secret, (err, data) => {
    if (!err && data) {
      req.user = data;
    }
    next();
  });
};
