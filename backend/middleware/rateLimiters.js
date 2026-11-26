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

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 600
});

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  skipSuccessfulRequests: false
});

const aiLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 30
});

module.exports = { apiLimiter, authLimiter, aiLimiter };
