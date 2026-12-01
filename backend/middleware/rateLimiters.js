const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const noop = (req, res, next) => next();

const createLimiter = (options) => {
  if (env.isTest) return noop;
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { message: 'Too many requests, please slow down and try again shortly.', code: 'RATE_LIMITED' }
    },
    ...options
  });
};

const globalLimits = { windowMs: 15 * 60 * 1000, limit: 600 };
const authLimits = { windowMs: 15 * 60 * 1000, limit: 40, skipSuccessfulRequests: false };
const aiLimits = { windowMs: 60 * 1000, limit: 30 };

const apiLimiter = createLimiter(globalLimits);
const authLimiter = createLimiter(authLimits);
const aiLimiter = createLimiter(aiLimits);

const rateLimits = {
  global: globalLimits.limit,
  auth: authLimits.limit,
  ai: aiLimits.limit
};

module.exports = { apiLimiter, authLimiter, aiLimiter, rateLimits };
