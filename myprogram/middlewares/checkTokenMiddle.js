'use strict';

const jwt = require('jsonwebtoken');
const { secret } = require('../config/config');

function extractBearerToken(req) {
  const auth = req.get('Authorization') || req.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

module.exports = (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.json({
      code: 2001,
      msg: 'token不存在，请使用 Authorization: Bearer <jwt>',
      data: null,
    });
  }

  jwt.verify(token, secret, (err, data) => {
    if (err) {
      return res.json({
        code: '2004',
        msg: 'token校验失败',
        data: null,
      });
    }
    req.user = data;
    next();
  });
};
