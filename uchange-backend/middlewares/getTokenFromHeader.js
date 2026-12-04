'use strict';

/**
 * 从请求头取出 Bearer Token
 * 例如：Authorization: Bearer eyJhbGciOi...
 */
function getTokenFromHeader(req) {
  const authHeader = req.get('Authorization') || req.get('authorization') || '';
  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) {
    return null;
  }
  const token = authHeader.slice(prefix.length).trim();
  return token || null;
}

module.exports = getTokenFromHeader;
