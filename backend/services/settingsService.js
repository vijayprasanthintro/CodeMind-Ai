const UserSettings = require('../models/UserSettings');
const env = require('../config/env');
const { decryptSecret } = require('../utils/crypto');

const defaultAISettings = () => ({
  provider: env.ai.provider === 'ollama' ? 'ollama' : env.ai.provider === 'none' ? 'none' : env.ai.provider === 'custom' ? 'custom' : 'openai',
  baseUrl: env.ai.baseUrl,
  model: env.ai.model,
  embeddingModel: env.ai.embeddingModel,
  temperature: 0.2,
  maxTokens: 1800,
  embeddingEnabled: true
});

async function getOrCreateSettings(userId) {
  let settings = await UserSettings.findOne({ user: userId }).select('+ai.apiKeyEncrypted +github.tokenEncrypted');
  if (!settings) {
    settings = await UserSettings.create({
      user: userId,
      theme: 'light',
      ai: defaultAISettings()
    });
    settings = await UserSettings.findById(settings._id).select('+ai.apiKeyEncrypted +github.tokenEncrypted');
  }
  return settings;
}

function publicSettings(settings) {
  if (!settings) return null;
  const hasUserKey = Boolean(settings.ai?.apiKeyEncrypted);
  const hasServerKey = Boolean(env.ai.apiKey);
  return {
    id: settings._id,
    theme: settings.theme,
    ai: {
      provider: settings.ai?.provider || 'openai',
      baseUrl: settings.ai?.baseUrl || env.ai.baseUrl,
      model: settings.ai?.model || env.ai.model,
      embeddingModel: settings.ai?.embeddingModel || env.ai.embeddingModel,
      temperature: settings.ai?.temperature ?? 0.2,
      maxTokens: settings.ai?.maxTokens ?? 1800,
      embeddingEnabled: settings.ai?.embeddingEnabled !== false,
      apiKeySet: hasUserKey || hasServerKey,
      keySource: hasUserKey ? 'user' : hasServerKey ? 'server' : 'none'
    },
    github: {
      username: settings.github?.username || '',
      connected: Boolean(settings.github?.tokenEncrypted),
      connectedAt: settings.github?.connectedAt || null
    },
    preferences: {
      defaultRepository: settings.preferences?.defaultRepository || null,
      compactSidebar: Boolean(settings.preferences?.compactSidebar)
    },
    notifications: {
      indexingAlerts: settings.notifications?.indexingAlerts !== false,
      productUpdates: Boolean(settings.notifications?.productUpdates),
      weeklyDigest: Boolean(settings.notifications?.weeklyDigest)
    },
    updatedAt: settings.updatedAt
  };
}

async function getGithubToken(userId) {
  const settings = await getOrCreateSettings(userId);
  return decryptSecret(settings.github?.tokenEncrypted) || '';
}

module.exports = { getOrCreateSettings, publicSettings, getGithubToken, defaultAISettings };
