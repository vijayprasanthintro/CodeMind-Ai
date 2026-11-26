const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      role: user.role || 'user'
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn, issuer: 'codemind-ai' }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, { issuer: 'codemind-ai' });
}

const cookieName = 'cm_token';

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/'
});

module.exports = { signAccessToken, verifyAccessToken, cookieName, cookieOptions };
