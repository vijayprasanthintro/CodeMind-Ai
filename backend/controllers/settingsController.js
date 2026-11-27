const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const User = require('../models/User');
const { getOrCreateSettings, publicSettings, getGithubToken } = require('../services/settingsService');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { testConnection } = require('../ai/aiClient');
const { encryptSecret } = require('../utils/crypto');
const { getAuthenticatedUser } = require('../github/githubService');
const { trackEvent } = require('../services/activityService');

const getSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings(req.user._id);
  const aiConfig = await resolveAIConfig(req.user._id);
  res.json({
    success: true,
    data: {
      settings: publicSettings(settings),
      aiConfigured: aiConfig.configured,
      githubConnected: Boolean(await getGithubToken(req.user._id))
    }
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings(req.user._id);
  const user = await User.findById(req.user._id).select('+passwordHash');

  const {
    name,
    email,
    theme,
    currentPassword,
    newPassword,
    ai,
    githubToken,
    disconnectGithub,
    notifications
  } = req.body;

  if (name) user.name = name;
  if (email && email.toLowerCase() !== user.email) {
    const existing = await User.findOne({ email: email.toLowerCase(), _id: { $ne: user._id } });
    if (existing) throw ApiError.conflict('That email is already in use');
    user.email = email.toLowerCase();
  }

  if (newPassword) {
    if (!currentPassword) throw ApiError.badRequest('Current password is required to set a new password');
    const matches = await user.comparePassword(currentPassword);
    if (!matches) throw ApiError.badRequest('Current password is incorrect');
    user.passwordHash = newPassword;
  }

  if (theme) settings.theme = theme;

  if (notifications && typeof notifications === 'object') {
    if (typeof notifications.indexingAlerts === 'boolean') {
      settings.notifications.indexingAlerts = notifications.indexingAlerts;
    }
    if (typeof notifications.productUpdates === 'boolean') {
      settings.notifications.productUpdates = notifications.productUpdates;
    }
    if (typeof notifications.weeklyDigest === 'boolean') {
      settings.notifications.weeklyDigest = notifications.weeklyDigest;
    }
  }

  if (ai && typeof ai === 'object') {
    if (ai.provider) settings.ai.provider = ai.provider;
    if (ai.baseUrl) settings.ai.baseUrl = ai.baseUrl.replace(/\/+$/, '');
    if (ai.model) settings.ai.model = ai.model;
    if (ai.embeddingModel) settings.ai.embeddingModel = ai.embeddingModel;
    if (typeof ai.temperature === 'number') settings.ai.temperature = ai.temperature;
    if (typeof ai.maxTokens === 'number') settings.ai.maxTokens = ai.maxTokens;
    if (typeof ai.embeddingEnabled === 'boolean') settings.ai.embeddingEnabled = ai.embeddingEnabled;
    if (ai.clearApiKey) settings.ai.apiKeyEncrypted = '';
    else if (typeof ai.apiKey === 'string' && ai.apiKey.trim()) {
      settings.ai.apiKeyEncrypted = encryptSecret(ai.apiKey.trim());
    }
  }

  if (disconnectGithub) {
    settings.github.tokenEncrypted = '';
    settings.github.username = '';
    settings.github.connectedAt = undefined;
  } else if (githubToken && githubToken.trim()) {
    const token = githubToken.trim();
    try {
      const githubUser = await getAuthenticatedUser(token);
      settings.github.tokenEncrypted = encryptSecret(token);
      settings.github.username = githubUser.login;
      settings.github.connectedAt = new Date();
    } catch (error) {
      throw new ApiError(400, `GitHub token validation failed: ${error.message}`, {
        code: 'INVALID_GITHUB_TOKEN'
      });
    }
  }

  await Promise.all([user.save(), settings.save()]);

  const changes = [];
  if (name || email || newPassword) changes.push('profile');
  if (theme) changes.push('theme');
  if (ai && Object.keys(ai).length) changes.push('ai');
  if (disconnectGithub || githubToken) changes.push('github');
  if (notifications && Object.keys(notifications).length) changes.push('notifications');

  await trackEvent({
    user: req.user._id,
    category: 'account',
    type: 'account.settings.updated',
    message: changes.length ? `Updated ${changes.join(', ')} settings` : 'Settings reviewed',
    metadata: { provider: ai?.provider || '', method: githubToken ? 'pat' : '' }
  });

  const refreshed = await getOrCreateSettings(req.user._id);
  const aiConfig = await resolveAIConfig(req.user._id);

  res.json({
    success: true,
    data: {
      settings: publicSettings(refreshed),
      user: user.toPublicJSON(),
      aiConfigured: aiConfig.configured,
      githubConnected: Boolean(refreshed.github?.tokenEncrypted)
    }
  });
});

const testAI = asyncHandler(async (req, res) => {
  const config = await resolveAIConfig(req.user._id);
  if (!config.configured) {
    throw new ApiError(400, 'AI provider is not configured yet. Save an API key and model first.', {
      code: 'AI_NOT_CONFIGURED'
    });
  }
  const result = await testConnection(config);
  res.json({ success: true, data: result });
});

module.exports = { getSettings, updateSettings, testAI };
