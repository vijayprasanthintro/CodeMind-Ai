const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { createEmbeddings } = require('./aiClient');

const LOCAL_DIMENSION = 384;
const LOCAL_MODEL = 'local-hashing-v1';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'are', 'was', 'were', 'you',
  'your', 'how', 'what', 'where', 'when', 'which', 'does', 'into', 'can', 'not',
  'but', 'has', 'have', 'its', 'our', 'their', 'will', 'would', 'should', 'about'
]);

function tokenize(text) {
  const tokens = [];
  const matches = String(text || '').toLowerCase().match(/[a-z0-9_$]{2,}/g) || [];
  for (const token of matches) {
    if (STOP_WORDS.has(token)) continue;
    tokens.push(token);
    const parts = token.split(/[_$]+/).filter((part) => part.length > 1 && !STOP_WORDS.has(part));
    if (parts.length > 1) tokens.push(...parts);
  }
  return tokens;
}

function fnv1a(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function l2Normalize(vector) {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const norm = Math.sqrt(sum);
  if (!norm) return vector;
  return vector.map((value) => value / norm);
}

/**
 * Deterministic local feature-hashing embedding. This is a real lexical
 * vector representation used when no embedding provider is configured.
 */
function localEmbedding(text, dimension = LOCAL_DIMENSION) {
  const vector = new Array(dimension).fill(0);
  const tokens = tokenize(text);
  if (!tokens.length) return vector;

  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);

  for (const [token, count] of counts.entries()) {
    const hash = fnv1a(token);
    const bucket = hash % dimension;
    const sign = (hash & 0x80000000) === 0 ? 1 : -1;
    vector[bucket] += sign * (1 + Math.log(count));
  }

  // Add light bigram context.
  for (let index = 0; index < tokens.length - 1; index += 1) {
    const bigram = `${tokens[index]} ${tokens[index + 1]}`;
    const hash = fnv1a(bigram);
    vector[hash % dimension] += (hash & 0x80000000) === 0 ? 0.5 : -0.5;
  }

  return l2Normalize(vector);
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Embeds a list of texts, preferring the configured provider and falling back
 * to local deterministic embeddings. All vectors in one call share a model.
 */
async function embedTexts(texts, config, options = {}) {
  const batchSize = options.batchSize || 32;
  if (!texts.length) {
    return { vectors: [], model: LOCAL_MODEL, dim: LOCAL_DIMENSION, provider: 'local', fallback: false };
  }

  if (config?.embeddingConfigured) {
    try {
      const vectors = [];
      let model = config.embeddingModel;
      let dim = 0;
      for (let index = 0; index < texts.length; index += batchSize) {
        const batch = texts.slice(index, index + batchSize);
        const result = await createEmbeddings({ config, input: batch });
        vectors.push(...result.vectors);
        model = result.model;
        dim = result.dim;
        if (typeof options.onProgress === 'function') {
          options.onProgress(Math.min(index + batch.length, texts.length), texts.length);
        }
      }
      return { vectors, model, dim, provider: config.provider, fallback: false };
    } catch (error) {
      if (options.throwOnError) throw error;
      logger.warn(`Embedding provider failed (${error.message}); using local embeddings instead.`);
      const vectors = texts.map((text) => localEmbedding(text));
      return {
        vectors,
        model: LOCAL_MODEL,
        dim: LOCAL_DIMENSION,
        provider: 'local',
        fallback: true,
        warning: 'Embedding provider failed. Local lexical embeddings were used instead.'
      };
    }
  }

  const vectors = texts.map((text) => localEmbedding(text));
  if (typeof options.onProgress === 'function') options.onProgress(texts.length, texts.length);
  return {
    vectors,
    model: LOCAL_MODEL,
    dim: LOCAL_DIMENSION,
    provider: 'local',
    fallback: false,
    warning: config?.embeddingEnabled
      ? 'No embedding provider is configured. Local lexical embeddings were used.'
      : undefined
  };
}

async function embedQuery(text, config, indexedModel) {
  if (indexedModel === LOCAL_MODEL) {
    return { vector: localEmbedding(text), model: LOCAL_MODEL };
  }
  if (config?.embeddingConfigured) {
    try {
      const result = await embedTexts([text], config, { throwOnError: true, batchSize: 1 });
      return { vector: result.vectors[0], model: result.model };
    } catch (error) {
      logger.warn(`Query embedding failed: ${error.message}`);
      return { vector: null, model: indexedModel, warning: 'Query embedding failed; using lexical retrieval only.' };
    }
  }
  return { vector: null, model: indexedModel };
}

function embeddingSignature(text) {
  return crypto.createHash('sha1').update(text).digest('hex');
}

module.exports = {
  LOCAL_MODEL,
  LOCAL_DIMENSION,
  localEmbedding,
  embedTexts,
  embedQuery,
  cosineSimilarity,
  tokenize,
  embeddingSignature
};
