const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const ISSUER = 'codemind-oauth';
const PURPOSE = 'provider-login';
const SUPPORTED_PROVIDERS = new Set(['google', 'github']);
const STATE_TTL_SECONDS = 10 * 60;
const MAX_TRACKED_STATES = 10000;

// nonce -> expiry timestamp (ms). Single-process, in-memory one-time state store.
const issuedNonces = new Map();

function prune(now = Date.now()) {
  for (const [nonce, expiresAt] of issuedNonces) {
    if (expiresAt <= now) issuedNonces.delete(nonce);
  }

  if (issuedNonces.size > MAX_TRACKED_STATES) {
    let toRemove = issuedNonces.size - MAX_TRACKED_STATES;
    for (const nonce of issuedNonces.keys()) {
      issuedNonces.delete(nonce);
      toRemove -= 1;
      if (toRemove <= 0) break;
    }
  }
}

function createOAuthState(provider) {
  if (!SUPPORTED_PROVIDERS.has(provider)) {
    throw ApiError.badRequest('Unsupported OAuth provider');
  }

  const nonce = crypto.randomBytes(24).toString('hex');
  const state = jwt.sign(
    { nonce, provider, purpose: PURPOSE },
    env.jwtSecret,
    { expiresIn: STATE_TTL_SECONDS, issuer: ISSUER }
  );
  const decoded = jwt.decode(state);
  issuedNonces.set(nonce, (decoded?.exp || Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS) * 1000);
  prune();
  return state;
}

function verifyOAuthState(state, provider) {
  if (typeof state !== 'string' || !state) {
    throw ApiError.badRequest('Invalid sign-in state');
  }

  let payload;
  try {
    payload = jwt.verify(state, env.jwtSecret, { issuer: ISSUER });
  } catch (error) {
    throw ApiError.badRequest('Invalid or expired sign-in state');
  }

  if (
    !payload ||
    payload.purpose !== PURPOSE ||
    payload.provider !== provider ||
    typeof payload.nonce !== 'string' ||
    !payload.nonce
  ) {
    throw ApiError.badRequest('Invalid sign-in state');
  }

  prune();
  const expiresAt = issuedNonces.get(payload.nonce);
  if (!expiresAt || expiresAt <= Date.now()) {
    issuedNonces.delete(payload.nonce);
    throw ApiError.badRequest('Sign-in state is expired or has already been used');
  }

  // Consume the nonce before any provider exchange so a state works exactly once.
  issuedNonces.delete(payload.nonce);
  return true;
}

module.exports = { createOAuthState, verifyOAuthState };
