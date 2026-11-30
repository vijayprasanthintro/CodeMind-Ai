const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

function isConfigured() {
  return Boolean(env.google.clientId && env.google.clientSecret);
}

function requireConfig() {
  if (!isConfigured()) {
    throw ApiError.serviceUnavailable(
      'Google sign-in is not configured on this server',
      'GOOGLE_LOGIN_NOT_CONFIGURED'
    );
  }
}

function safeError(value, fallback) {
  return String(value || fallback)
    .replace(/[^\w.\- ]/g, '')
    .slice(0, 80);
}

function buildGoogleAuthorizeUrl(state) {
  requireConfig();
  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.callbackUrl,
    response_type: 'code',
    scope: env.google.scopes,
    state,
    access_type: 'online',
    prompt: 'select_account'
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

async function exchangeGoogleCode(code) {
  requireConfig();
  if (!code) throw ApiError.badRequest('Missing Google authorization code');

  const body = new URLSearchParams({
    code,
    client_id: env.google.clientId,
    client_secret: env.google.clientSecret,
    redirect_uri: env.google.callbackUrl,
    grant_type: 'authorization_code'
  });

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch (error) {
    payload = null;
  }

  if (!response.ok || payload?.error || !payload?.access_token) {
    throw ApiError.badGateway(
      `Google token exchange failed (${safeError(payload?.error, response.status)})`
    );
  }

  return payload.access_token;
}

async function fetchGoogleProfile(accessToken) {
  if (!accessToken) throw ApiError.badRequest('Missing Google access token');

  const response = await fetch(USERINFO_URL, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) {
    throw ApiError.badGateway(`Google profile request failed (${response.status})`);
  }

  let profile = null;
  try {
    profile = await response.json();
  } catch (error) {
    profile = null;
  }

  if (profile?.email_verified !== true) {
    throw ApiError.badRequest('Google email is not verified');
  }

  const id = String(profile.sub || '');
  const email = String(profile.email || '')
    .trim()
    .toLowerCase();
  if (!id || !email) throw ApiError.badRequest('Google profile is missing an identity or email');

  return {
    id,
    email,
    emailVerified: true,
    name: String(profile.name || '').trim(),
    avatarUrl: String(profile.picture || '')
      .trim()
      .slice(0, 2048)
  };
}

module.exports = {
  AUTHORIZE_URL,
  TOKEN_URL,
  USERINFO_URL,
  isConfigured,
  buildGoogleAuthorizeUrl,
  exchangeGoogleCode,
  fetchGoogleProfile
};
