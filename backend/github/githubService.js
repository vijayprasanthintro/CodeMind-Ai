const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const env = require('../config/env');

const API_BASE = 'https://api.github.com';
const OAUTH_BASE = 'https://github.com/login/oauth';

function headers(token) {
  const result = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'CodeMind-AI'
  };
  if (token) result.Authorization = `Bearer ${token}`;
  return result;
}

async function githubRequest(endpoint, token, options = {}) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: options.method || 'GET',
    headers: { ...headers(token), ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const remaining = response.headers.get('x-ratelimit-remaining');
  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      payload = null;
    }
    const message = payload?.message || response.statusText;
    if (response.status === 401) throw ApiError.unauthorized('GitHub token is invalid or expired');
    if (response.status === 404) throw ApiError.notFound('GitHub repository, branch or token scope was not found');
    if (response.status === 403 && remaining === '0') {
      const reset = response.headers.get('x-ratelimit-reset');
      const resetText = reset ? new Date(Number(reset) * 1000).toISOString() : 'later';
      throw ApiError.tooManyRequests(`GitHub API rate limit exceeded. Try again after ${resetText}.`);
    }
    if (response.status === 403) throw ApiError.forbidden(`GitHub denied access: ${message}`);
    throw ApiError.badGateway(`GitHub API error: ${message}`);
  }

  if (options.raw) return response;
  return response.json();
}

async function getAuthenticatedUser(token) {
  return githubRequest('/user', token);
}

async function listRepositories(token, page = 1, perPage = 50) {
  if (!token) {
    throw new ApiError(400, 'Connect a GitHub token in Settings to list repositories', {
      code: 'GITHUB_NOT_CONNECTED'
    });
  }
  const repos = await githubRequest(
    `/user/repos?sort=updated&direction=desc&per_page=${perPage}&page=${page}&affiliation=owner,collaborator,organization_member`,
    token
  );
  return repos.map((repo) => ({
    id: repo.id,
    name: repo.name,
    fullName: repo.full_name,
    owner: repo.owner?.login,
    private: repo.private,
    defaultBranch: repo.default_branch,
    description: repo.description,
    language: repo.language,
    stars: repo.stargazers_count,
    updatedAt: repo.updated_at,
    htmlUrl: repo.html_url
  }));
}

function isValidGitHubSegment(value) {
  return /^[A-Za-z0-9_.-]{1,100}$/.test(String(value || ''));
}

function parseRepositoryUrl(input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  const raw = input.trim();
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

  let url;
  try {
    url = new URL(withProtocol);
  } catch (error) {
    return null;
  }

  if (!['github.com', 'www.github.com'].includes(url.hostname.toLowerCase())) return null;
  const segments = url.pathname.split('/').filter(Boolean).map((segment) => {
    try {
      return decodeURIComponent(segment);
    } catch (error) {
      return segment;
    }
  });
  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo)) return null;

  let branch = '';
  if (segments[2] === 'tree' && segments[3]) {
    branch = segments.slice(3).join('/').slice(0, 200);
  }

  return { owner, repo, branch };
}

function serializeRepositoryMetadata(metadata) {
  return {
    owner: metadata.owner?.login || '',
    name: metadata.name || '',
    fullName: metadata.full_name || '',
    private: Boolean(metadata.private),
    visibility: metadata.visibility || (metadata.private ? 'private' : 'public'),
    defaultBranch: metadata.default_branch || 'main',
    description: metadata.description || '',
    language: metadata.language || '',
    stars: metadata.stargazers_count || 0,
    htmlUrl: metadata.html_url || `https://github.com/${metadata.full_name || ''}`,
    updatedAt: metadata.updated_at || null
  };
}

async function getRepository(token, owner, repo) {
  return githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, token);
}

async function listBranches(token, owner, repo) {
  const branches = await githubRequest(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=100`,
    token
  );
  return branches.map((branch) => ({
    name: branch.name,
    sha: branch.commit?.sha,
    protected: branch.protected
  }));
}

async function downloadZipball(token, owner, repo, branch, destination) {
  const url = `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zipball/${encodeURIComponent(branch)}`;
  const response = await fetch(url, {
    headers: headers(token),
    redirect: 'follow'
  });

  if (!response.ok) {
    if (response.status === 404) throw ApiError.notFound('GitHub repository or branch was not found');
    if (response.status === 401) throw ApiError.unauthorized('GitHub token is invalid');
    if (response.status === 403) throw ApiError.forbidden('GitHub denied access to this repository');
    throw ApiError.badGateway(`Could not download GitHub archive (${response.status})`);
  }

  if (!response.body) throw ApiError.badGateway('GitHub returned an empty archive');

  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(destination));
  const stat = fs.statSync(destination);
  if (!stat.size) throw ApiError.badGateway('Downloaded GitHub archive is empty');
  logger.info(`Downloaded GitHub archive for ${owner}/${repo}@${branch} (${stat.size} bytes)`);
  return { size: stat.size };
}

function oauthConfigured() {
  return Boolean(env.github.clientId && env.github.clientSecret);
}

function getOAuthAuthorizeUrl(state) {
  if (!oauthConfigured()) {
    throw new ApiError(400, 'GitHub OAuth is not configured on this server', {
      code: 'GITHUB_OAUTH_NOT_CONFIGURED'
    });
  }
  const params = new URLSearchParams({
    client_id: env.github.clientId,
    redirect_uri: env.github.callbackUrl,
    scope: env.github.scopes,
    state,
    allow_signup: 'true'
  });
  return `${OAUTH_BASE}/authorize?${params.toString()}`;
}

async function exchangeOAuthCode(code) {
  if (!oauthConfigured()) {
    throw new ApiError(400, 'GitHub OAuth is not configured on this server', {
      code: 'GITHUB_OAUTH_NOT_CONFIGURED'
    });
  }
  const response = await fetch(`${OAUTH_BASE}/access_token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.github.clientId,
      client_secret: env.github.clientSecret,
      code,
      redirect_uri: env.github.callbackUrl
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
      `GitHub OAuth exchange failed: ${payload?.error_description || payload?.error || response.status}`
    );
  }

  return payload.access_token;
}

function resolveToken(userSettings) {
  const { decryptSecret } = require('../utils/crypto');
  return decryptSecret(userSettings?.github?.tokenEncrypted) || '';
}

module.exports = {
  githubRequest,
  getAuthenticatedUser,
  listRepositories,
  getRepository,
  parseRepositoryUrl,
  isValidGitHubSegment,
  serializeRepositoryMetadata,
  listBranches,
  downloadZipball,
  resolveToken,
  oauthConfigured,
  getOAuthAuthorizeUrl,
  exchangeOAuthCode,
  API_BASE
};
