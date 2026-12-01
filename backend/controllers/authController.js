const User = require('../models/User');
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { signAccessToken, cookieName, cookieOptions } = require('../utils/token');
const { sha256, randomToken } = require('../utils/crypto');
const { getOrCreateSettings, publicSettings } = require('../services/settingsService');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { getGithubToken } = require('../services/settingsService');
const { trackEvent } = require('../services/activityService');

function authPayload(user, token) {
  return {
    user: user.toPublicJSON ? user.toPublicJSON() : user,
    token
  };
}

async function verifyPasswordUser(email, password, messages) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  const reject = async () => {
    await trackEvent({
      user: user?._id,
      category: 'auth',
      type: messages.failureType,
      status: 'failed',
      message: messages.failureMessage
    });
    throw ApiError.unauthorized(messages.errorMessage);
  };

  if (!user || !user.isActive) await reject();

  const matches = await user.comparePassword(password);
  if (!matches) await reject();

  return user;
}

async function issueSession(user, req, res, event) {
  user.lastLoginAt = new Date();
  await user.save();
  await trackEvent({
    user: user._id,
    category: 'auth',
    type: event.type,
    message: event.message
  });

  const token = signAccessToken(user);
  // Absent rememberMe keeps the original 7-day cookie for existing API clients;
  // the login UI always sends an explicit boolean for its Remember me control.
  res.cookie(cookieName, token, cookieOptions({ rememberMe: req.body.rememberMe }));
  return token;
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({
    name,
    email,
    passwordHash: password
  });

  await getOrCreateSettings(user._id);
  await trackEvent({
    user: user._id,
    category: 'auth',
    type: 'auth.registered',
    message: 'Account created'
  });

  const token = signAccessToken(user);
  res.cookie(cookieName, token, cookieOptions());

  res.status(201).json({
    success: true,
    data: authPayload(user, token)
  });
});

const login = asyncHandler(async (req, res) => {
  const user = await verifyPasswordUser(req.body.email, req.body.password, {
    failureType: 'auth.login.failed',
    failureMessage: 'Sign-in attempt failed',
    errorMessage: 'Invalid email or password'
  });

  const token = await issueSession(user, req, res, {
    type: 'auth.login',
    message: 'Signed in'
  });

  res.json({
    success: true,
    data: authPayload(user, token)
  });
});

const adminLogin = asyncHandler(async (req, res) => {
  const user = await verifyPasswordUser(req.body.email, req.body.password, {
    failureType: 'auth.admin.login.failed',
    failureMessage: 'Administrator sign-in attempt failed',
    errorMessage: 'Invalid administrator credentials'
  });

  if (user.role !== 'admin') {
    await trackEvent({
      user: user._id,
      category: 'auth',
      type: 'auth.admin.login.failed',
      status: 'failed',
      message: 'Administrator sign-in attempt failed',
      metadata: { reason: 'not_admin' }
    });
    throw ApiError.unauthorized('Invalid administrator credentials');
  }

  const token = await issueSession(user, req, res, {
    type: 'auth.admin.login',
    message: 'Signed in to admin console'
  });

  res.json({
    success: true,
    data: authPayload(user, token)
  });
});

const me = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings(req.user._id);
  const [aiConfig, githubToken] = await Promise.all([
    resolveAIConfig(req.user._id),
    getGithubToken(req.user._id)
  ]);

  res.json({
    success: true,
    data: {
      user: req.user.toPublicJSON(),
      settings: publicSettings(settings),
      aiConfigured: aiConfig.configured,
      githubConnected: Boolean(githubToken)
    }
  });
});

const logout = asyncHandler(async (req, res) => {
  const options = cookieOptions();
  delete options.maxAge;
  res.clearCookie(cookieName, options);
  if (req.user) {
    await trackEvent({
      user: req.user._id,
      category: 'auth',
      type: 'auth.logout',
      message: 'Signed out'
    });
  }
  res.json({ success: true, data: { message: 'Signed out' } });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  let devPayload = {};
  if (user) {
    const token = randomToken(32);
    user.resetPasswordTokenHash = sha256(token);
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    await trackEvent({
      user: user._id,
      category: 'account',
      type: 'account.password.reset.requested',
      status: 'info',
      message: 'Password reset requested'
    });

    if (!env.isProduction) {
      devPayload = {
        resetToken: token,
        resetUrl: `${env.frontendUrl}/reset-password?token=${token}`
      };
    }
  }

  res.json({
    success: true,
    data: {
      message: 'If an account with that email exists, a password reset link has been created.',
      ...devPayload
    }
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = sha256(token);

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpires: { $gt: new Date() }
  });

  if (!user) throw ApiError.badRequest('This password reset link is invalid or has expired');

  user.passwordHash = password;
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  await trackEvent({
    user: user._id,
    category: 'account',
    type: 'account.password.changed',
    message: 'Password reset completed'
  });

  res.json({
    success: true,
    data: { message: 'Password updated. You can now sign in with your new password.' }
  });
});

module.exports = {
  register,
  login,
  adminLogin,
  me,
  logout,
  forgotPassword,
  resetPassword
};
