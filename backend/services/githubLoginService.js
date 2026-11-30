const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const USER_URL = 'https://api.github.com/user';
const EMAILS_URL = 'https://api.github.com/user/emails';
const API_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'CodeMind-AI'
};

function isConfigured() {
  return Boolean(env.githubLogin.clientId && env.githubLogin.clientSecret);
}

function requireConfig() {
  if (!isConfigured()) {
    throw ApiError.serviceUnavailable(
      'GitHub sign-in is not configured on this server',
      'GITHUB_LOGIN_NOT_CONFIGURED'
    );
  }
}

function safeError(value, fallback) {
  return String(value || fallback)
    .replace(/[^\w.\- ]/g, '')
    .slice(0, 80);
}

function buildGitHubAuthorizeUrl(state) {
  requireConfig();
  const params = new URLSearchParams({
    client_id: env.githubLogin.clientId,
    redirect_uri: env.githubLogin.callbackUrl,
    scope: env.githubLogin.scopes,
    state,
    allow_signup: 'true'
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

async function exchangeGitHubCode(code) {
  requireConfig();
  if (!code) throw ApiError.badRequest('Missing GitHub authorization code');

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.githubLogin.clientId,
      client_secret: env.githubLogin.clientSecret,
      code,
      redirect_uri: env.githubLogin.callbackUrl
    })
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch (error) {
    payload = null;
  }

  if (!response.ok || payload?.error || !payload?.access_token) {
    throw ApiError.badGateway(
      `GitHub sign-in exchange failed (${safeError(payload?.error_description || payload?.error, response.status)})`
    );
  }

  return payload.access_token;
}

/**
 * GitHub email addresses can be private. Never treat a @users.noreply.github.com
 * address as a verified identity, even if the API marks it verified.
 */
function selectVerifiedEmail(emails) {
  if (!Array.isArray(emails)) return null;
  const verified = emails
    .filter((entry) => {
      const email = String(entry?.email || '')
        .trim()
        .toLowerCase();
      return entry?.verified === true && email && !email.endsWith('@users.noreply.github.com');
    })
    .map((entry) => ({
      email: String(entry.email).trim().toLowerCase(),
      primary: entry.primary === true
    }));
  const chosen = verified.find((entry) => entry.primary) || verified[0];
  return chosen?.email || null;
}

async function fetchGitHubLoginProfile(accessToken) {
  if (!accessToken) throw ApiError.badRequest('Missing GitHub access token');

  const authHeaders = { ...API_HEADERS, Authorization: `Bearer ${accessToken}` };
  const [userResponse, emailResponse] = await Promise.all([
    fetch(USER_URL, { headers: authHeaders }),
    fetch(EMAILS_URL, { headers: authHeaders })
  ]);

  if (!userResponse.ok || !emailResponse.ok) {
    throw ApiError.badGateway(
      `GitHub profile request failed (${!userResponse.ok ? userResponse.status : emailResponse.status})`
    );
  }

  let user = null;
  let emails = null;
  try {
    user = await userResponse.json();
    emails = await emailResponse.json();
  } catch (error) {
    throw ApiError.badGateway('GitHub returned an invalid profile');
  }

  const id = String(user?.id || '');
  if (!id) throw ApiError.badRequest('GitHub profile is missing an identity');

  const email = selectVerifiedEmail(emails);
  if (!email) {
    throw ApiError.badRequest('GitHub account has no verified email address to use for sign-in');
  }

  const name = String(user.name || user.login || '')
    .trim()
    .slice(0, 60);

  return {
    id,
    email,
    emailVerified: true,
    name,
    username: String(user.login || '').trim(),
    avatarUrl: String(user.avatar_url || '')
      .trim()
      .slice(0, 2048)
  };
}

module.exports = {
  AUTHORIZE_URL,
  TOKEN_URL,
  USER_URL,
  EMAILS_URL,
  isConfigured,
  buildGitHubAuthorizeUrl,
  exchangeGitHubCode,
  fetchGitHubLoginProfile,
  selectVerifiedEmail
};
