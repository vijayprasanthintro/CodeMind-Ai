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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Builds the auth cookie options.
 * - no rememberMe argument: 7 days (backwards compatible)
 * - rememberMe: true: 30 days
 * - rememberMe: false: 12 hours
 * A Domain attribute is only emitted when COOKIE_DOMAIN is explicitly set.
 */
function cookieOptions(options = {}) {
  const { rememberMe, ...overrides } = options || {};
  const maxAge =
    rememberMe === true ? 30 * DAY_MS : rememberMe === false ? 12 * 60 * 60 * 1000 : 7 * DAY_MS;

  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    maxAge,
    path: '/',
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
    ...overrides
  };
}

module.exports = { signAccessToken, verifyAccessToken, cookieName, cookieOptions };
