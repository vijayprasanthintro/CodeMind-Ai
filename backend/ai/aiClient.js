const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');

function authHeaders(config) {
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  return headers;
}

async function postJson(url, body, config, timeoutMs = 90000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config),
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch (error) {
      payload = null;
    }

    if (!response.ok) {
      const upstreamMessage =
        payload?.error?.message || payload?.message || text?.slice(0, 300) || response.statusText;
      logger.warn(`AI provider error ${response.status}: ${upstreamMessage}`);
      if (response.status === 401 || response.status === 403) {
        throw ApiError.badGateway('The AI provider rejected the configured API key');
      }
      if (response.status === 429) {
        throw ApiError.serviceUnavailable('The AI provider rate limit was reached. Try again shortly.', 'AI_RATE_LIMITED');
      }
      if (response.status === 404) {
        throw ApiError.badGateway('The configured AI model or endpoint was not found');
      }
      throw ApiError.badGateway(`AI provider error: ${String(upstreamMessage).slice(0, 240)}`);
    }

    return payload;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw ApiError.serviceUnavailable('The AI provider timed out. Please retry.', 'AI_TIMEOUT');
    }
    if (error instanceof ApiError) throw error;
    throw ApiError.badGateway(`Could not reach the AI provider: ${error.message}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * OpenAI-compatible chat completion. Works with OpenAI, OpenRouter, Groq,
 * LM Studio, vLLM and Ollama (/v1).
 */
async function chatCompletion({ config, messages, temperature, maxTokens, timeoutMs }) {
  if (!config?.configured) {
    throw ApiError.serviceUnavailable(
      'No AI provider is configured. Add an API key in Settings or configure the server .env file.',
      'AI_NOT_CONFIGURED'
    );
  }

  const payload = await postJson(
    `${config.baseUrl}/chat/completions`,
    {
      model: config.model,
      messages,
      temperature: typeof temperature === 'number' ? temperature : config.temperature,
      max_tokens: maxTokens || config.maxTokens,
      stream: false
    },
    config,
    timeoutMs
  );

  const content = payload?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw ApiError.badGateway('The AI provider returned an empty response');
  }

  return {
    content: content.trim(),
    model: payload.model || config.model,
    provider: config.provider,
    usage: {
      prompt: payload.usage?.prompt_tokens || 0,
      completion: payload.usage?.completion_tokens || 0,
      total: payload.usage?.total_tokens || 0
    }
  };
}

async function createEmbeddings({ config, input, model }) {
  if (!config?.embeddingConfigured) {
    throw ApiError.serviceUnavailable('Embeddings are not configured', 'EMBEDDINGS_NOT_CONFIGURED');
  }

  const payload = await postJson(
    `${config.baseUrl}/embeddings`,
    { model: model || config.embeddingModel, input },
    config,
    60000
  );

  const vectors = (payload?.data || [])
    .slice()
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((item) => item.embedding);

  if (vectors.length !== input.length || vectors.some((vector) => !Array.isArray(vector) || !vector.length)) {
    throw ApiError.badGateway('The embedding provider returned an invalid response');
  }

  return {
    vectors,
    model: payload.model || model || config.embeddingModel,
    dim: vectors[0].length,
    provider: config.provider
  };
}

async function testConnection(config) {
  const startedAt = Date.now();
  const result = await chatCompletion({
    config,
    messages: [
      { role: 'system', content: 'You are a connection test. Reply with exactly: OK' },
      { role: 'user', content: 'Reply with OK.' }
    ],
    temperature: 0,
    maxTokens: 8,
    timeoutMs: 30000
  });
  return {
    ok: true,
    model: result.model,
    provider: result.provider,
    latencyMs: Date.now() - startedAt,
    sample: result.content.slice(0, 40)
  };
}

module.exports = { chatCompletion, createEmbeddings, testConnection };
