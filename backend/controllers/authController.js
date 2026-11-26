const User = require('../models/User');
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { signAccessToken, cookieName, cookieOptions } = require('../utils/token');
const { sha256, randomToken } = require('../utils/crypto');
const { getOrCreateSettings, publicSettings } = require('../services/settingsService');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { getGithubToken } = require('../services/settingsService');

function authPayload(user, token) {
  return {
    user: user.toPublicJSON ? user.toPublicJSON() : user,
    token
  };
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

  const token = signAccessToken(user);
  res.cookie(cookieName, token, cookieOptions());

  res.status(201).json({
    success: true,
    data: authPayload(user, token)
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) throw ApiError.unauthorized('Invalid email or password');

  const matches = await user.comparePassword(password);
  if (!matches) throw ApiError.unauthorized('Invalid email or password');

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken(user);
  res.cookie(cookieName, token, cookieOptions());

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

  res.json({
    success: true,
    data: { message: 'Password updated. You can now sign in with your new password.' }
  });
});

module.exports = {
  register,
  login,
  me,
  logout,
  forgotPassword,
  resetPassword
};
