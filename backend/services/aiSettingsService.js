const UserSettings = require('../models/UserSettings');
const env = require('../config/env');
const { decryptSecret } = require('../utils/crypto');

function isLocalBaseUrl(baseUrl) {
  try {
    const url = new URL(baseUrl);
    return ['localhost', '127.0.0.1', '0.0.0.0', '::1', 'host.docker.internal'].includes(url.hostname);
  } catch (error) {
    return false;
  }
}

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || '').trim().replace(/\/+$/, '');
}

/**
 * Resolves the effective AI configuration for a user.
 * User settings override server defaults; keys are decrypted server-side only.
 */
async function resolveAIConfig(userId) {
  const settings = await UserSettings.findOne({ user: userId }).select('+ai.apiKeyEncrypted');
  const ai = settings?.ai || {};

  const provider = ai.provider || env.ai.provider || 'openai';
  const baseUrl = normalizeBaseUrl(ai.baseUrl || env.ai.baseUrl);
  const apiKey = decryptSecret(ai.apiKeyEncrypted) || env.ai.apiKey || '';
  const model = ai.model || env.ai.model;
  const embeddingModel = ai.embeddingModel || env.ai.embeddingModel;
  const temperature = typeof ai.temperature === 'number' ? ai.temperature : 0.2;
  const maxTokens = ai.maxTokens || 1800;
  const embeddingEnabled = ai.embeddingEnabled !== false;

  const localProvider = provider === 'ollama' || isLocalBaseUrl(baseUrl);
  const configured =
    provider !== 'none' && Boolean(baseUrl) && Boolean(model) && (Boolean(apiKey) || localProvider);

  const embeddingConfigured =
    embeddingEnabled && configured && Boolean(embeddingModel) && (Boolean(apiKey) || localProvider);

  return {
    provider,
    baseUrl,
    apiKey,
    model,
    embeddingModel,
    temperature,
    maxTokens,
    embeddingEnabled,
    embeddingConfigured,
    configured,
    keySource: decryptSecret(ai.apiKeyEncrypted) ? 'user' : env.ai.apiKey ? 'server' : 'none'
  };
}

module.exports = { resolveAIConfig, isLocalBaseUrl, normalizeBaseUrl };
