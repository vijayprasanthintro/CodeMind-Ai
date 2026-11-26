const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { getGithubToken, getOrCreateSettings } = require('../services/settingsService');
const { listRepositories, listBranches, getRepository, getAuthenticatedUser } = require('../github/githubService');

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
  res.json({
    success: true,
    data: {
      connected: Boolean(token),
      username: settings.github?.username || '',
      connectedAt: settings.github?.connectedAt || null
    }
  });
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

module.exports = { status, account, repositories, branches, repositoryDetail };
