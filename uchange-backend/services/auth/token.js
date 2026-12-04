'use strict';

const jwt = require('jsonwebtoken');
const { secret } = require('../../config/config');

const ACCESS_TOKEN_TTL = 60 * 60 * 10000;

function createAccessToken(user) {
  const id = user._id || user.id;
  return jwt.sign(
    { _id: id, username: user.username },
    secret,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
}

module.exports = { createAccessToken, ACCESS_TOKEN_TTL };
