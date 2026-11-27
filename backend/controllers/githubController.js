const jwt = require('jsonwebtoken');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');
const { getGithubToken, getOrCreateSettings } = require('../services/settingsService');
const {
  listRepositories,
  listBranches,
  getRepository,
  getAuthenticatedUser,
  oauthConfigured,
  getOAuthAuthorizeUrl,
  exchangeOAuthCode
} = require('../github/githubService');
const { encryptSecret } = require('../utils/crypto');
const logger = require('../utils/logger');

function frontendRedirect(res, params) {
  const base = env.frontendUrl.split(',')[0].trim().replace(/\/+$/, '');
  const query = new URLSearchParams(params).toString();
  return res.redirect(`${base}/github?${query}`);
}

async function requireToken(userId) {
  const token = await getGithubToken(userId);
  if (!token) {
    throw new ApiError(400, 'Connect a GitHub token in Settings first', {
      code: 'GITHUB_NOT_CONNECTED'
    });
  }
  return token;
}

const status = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings(req.user._id);
  const token = await getGithubToken(req.user._id);
  let connected = Boolean(token);
  let username = settings.github?.username || '';
  let connectedAt = settings.github?.connectedAt || null;
  let validationError = '';

  if (token) {
    try {
      const githubUser = await getAuthenticatedUser(token);
      username = githubUser.login;
      if (settings.github?.username !== username) {
        settings.github.username = username;
        await settings.save();
      }
    } catch (error) {
      if (error.statusCode === 401) {
        settings.github.tokenEncrypted = '';
        settings.github.username = '';
        settings.github.connectedAt = undefined;
        await settings.save();
        connected = false;
        username = '';
        connectedAt = null;
        validationError = 'GitHub token is invalid or revoked. Reconnect GitHub.';
      } else {
        validationError = error.message || 'Could not verify the GitHub connection.';
      }
    }
  }

  res.json({
    success: true,
    data: {
      connected,
      username,
      connectedAt,
      validationError,
      oauthConfigured: oauthConfigured()
    }
  });
});

const oauthStart = asyncHandler(async (req, res) => {
  if (!oauthConfigured()) {
    throw new ApiError(400, 'GitHub OAuth is not configured on this server. Use a personal access token instead.', {
      code: 'GITHUB_OAUTH_NOT_CONFIGURED'
    });
  }
  const state = jwt.sign(
    { sub: String(req.user._id), purpose: 'github-oauth' },
    env.jwtSecret,
    { expiresIn: '10m' }
  );
  res.json({ success: true, data: { url: getOAuthAuthorizeUrl(state), configured: true } });
});

const oauthCallback = async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;

  if (error) {
    return frontendRedirect(res, {
      github: 'error',
      message: errorDescription || error || 'GitHub authorization was cancelled'
    });
  }

  if (!code || !state) {
    return frontendRedirect(res, { github: 'error', message: 'GitHub did not return an authorization code' });
  }

  let payload;
  try {
    payload = jwt.verify(String(state), env.jwtSecret);
  } catch (verifyError) {
    return frontendRedirect(res, { github: 'error', message: 'GitHub connection state expired. Try again.' });
  }

  if (payload?.purpose !== 'github-oauth' || !payload?.sub) {
    return frontendRedirect(res, { github: 'error', message: 'Invalid GitHub connection state' });
  }

  try {
    const token = await exchangeOAuthCode(String(code));
    const githubUser = await getAuthenticatedUser(token);
    const settings = await getOrCreateSettings(payload.sub);
    settings.github.tokenEncrypted = encryptSecret(token);
    settings.github.username = githubUser.login;
    settings.github.connectedAt = new Date();
    await settings.save();
    logger.info(`GitHub OAuth connected for ${githubUser.login}`);
    return frontendRedirect(res, { github: 'connected', username: githubUser.login });
  } catch (callbackError) {
    logger.warn(`GitHub OAuth callback failed: ${callbackError.message}`);
    return frontendRedirect(res, { github: 'error', message: callbackError.message });
  }
};

const disconnect = asyncHandler(async (req, res) => {
  const settings = await getOrCreateSettings(req.user._id);
  settings.github.tokenEncrypted = '';
  settings.github.username = '';
  settings.github.connectedAt = undefined;
  await settings.save();
  res.json({ success: true, data: { connected: false } });
});

const account = asyncHandler(async (req, res) => {
  const token = await requireToken(req.user._id);
  const user = await getAuthenticatedUser(token);
  res.json({
    success: true,
    data: {
      username: user.login,
      name: user.name,
      avatarUrl: user.avatar_url,
      publicRepos: user.public_repos,
      followers: user.followers
    }
  });
});

const repositories = asyncHandler(async (req, res) => {
  const token = await requireToken(req.user._id);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const repos = await listRepositories(token, page);
  res.json({ success: true, data: { repositories: repos, page } });
});

const branches = asyncHandler(async (req, res) => {
  const token = await requireToken(req.user._id);
  const { owner, repo } = req.params;
  const list = await listBranches(token, owner, repo);
  res.json({ success: true, data: { branches: list } });
});

const repositoryDetail = asyncHandler(async (req, res) => {
  const token = await requireToken(req.user._id);
  const { owner, repo } = req.params;
  const metadata = await getRepository(token, owner, repo);
  res.json({
    success: true,
    data: {
      repository: {
        owner: metadata.owner?.login,
        name: metadata.name,
        fullName: metadata.full_name,
        private: metadata.private,
        defaultBranch: metadata.default_branch,
        description: metadata.description,
        language: metadata.language,
        stars: metadata.stargazers_count,
        htmlUrl: metadata.html_url,
        updatedAt: metadata.updated_at
      }
    }
  });
});

module.exports = {
  status,
  account,
  repositories,
  branches,
  repositoryDetail,
  oauthStart,
  oauthCallback,
  disconnect
};
