const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Repository = require('../models/Repository');
const {
  createRepository,
  listRepositories,
  getRepositoryDetail,
  deleteRepository,
  findOwnedRepository,
  ensureNameAvailable,
  serializeRepository
} = require('../services/repositoryService');
const { extractArchiveForRepository, removeFileIfExists } = require('../services/storageService');
const { tempDir } = require('../middleware/upload');
const { startIndexing, isIndexing } = require('../indexing/indexer');
const { getGithubToken } = require('../services/settingsService');
const {
  getRepository: getGithubRepo,
  downloadZipball,
  isValidGitHubSegment
} = require('../github/githubService');
const { trackEvent } = require('../services/activityService');
const logger = require('../utils/logger');

function assertZipSignature(filePath) {
  const buffer = Buffer.alloc(4);
  const descriptor = fs.openSync(filePath, 'r');
  try {
    fs.readSync(descriptor, buffer, 0, 4, 0);
  } finally {
    fs.closeSync(descriptor);
  }
  const signature = buffer.toString('hex');
  if (signature !== '504b0304' && signature !== '504b0506' && signature !== '504b0708') {
    throw ApiError.badRequest('The uploaded file is not a valid ZIP archive');
  }
}

const create = asyncHandler(async (req, res) => {
  const { source, name, description, github } = req.body;

  if (source === 'zip' && (!name || !name.trim())) {
    throw ApiError.badRequest('A repository name is required for ZIP uploads');
  }
  if (source === 'github' && (!github?.owner || !github?.repo)) {
    throw ApiError.badRequest('GitHub owner and repository are required');
  }

  const repository = await createRepository({
    user: req.user,
    name: name || github?.repo,
    description,
    source,
    github
  });

  await trackEvent({
    user: req.user._id,
    category: 'repository',
    type: 'repository.created',
    repository: repository._id,
    repositoryName: repository.name,
    message: `Created ${source} repository ${repository.name}`,
    metadata: { source }
  });

  res.status(201).json({
    success: true,
    data: { repository: serializeRepository(repository) }
  });
});

const list = asyncHandler(async (req, res) => {
  const data = await listRepositories(req.user._id, {
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status
  });
  res.json({ success: true, data });
});

const detail = asyncHandler(async (req, res) => {
  const data = await getRepositoryDetail(req.user._id, req.params.id);
  res.json({ success: true, data });
});

const upload = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  if (!req.file) throw ApiError.badRequest('Attach a .zip archive in the "file" field');
  if (isIndexing(repository._id)) {
    await removeFileIfExists(req.file.path);
    throw ApiError.conflict('Wait for the current indexing job to finish before uploading again');
  }

  try {
    assertZipSignature(req.file.path);
    const extraction = await extractArchiveForRepository(repository._id, req.file.path);

    repository.localPath = extraction.root;
    repository.status = 'pending';
    repository.errorMessage = '';
    repository.warnings = [];
    repository.stats = {
      fileCount: 0,
      chunkCount: 0,
      totalLines: 0,
      totalBytes: 0,
      languages: [],
      embeddingModel: '',
      embeddingProvider: ''
    };
    repository.indexProgress = {
      phase: 'extracted',
      percent: 2,
      processed: 0,
      total: extraction.fileCount,
      message: `Extracted ${extraction.fileCount} archive entries`,
      startedAt: new Date()
    };
    await repository.save();

    startIndexing(repository._id);
    await trackEvent({
      user: req.user._id,
      category: 'indexing',
      type: 'indexing.started',
      repository: repository._id,
      repositoryName: repository.name,
      message: `Started indexing after ZIP upload (${extraction.fileCount} files)`,
      metadata: { source: 'zip', fileCount: extraction.fileCount }
    });

    res.status(202).json({
      success: true,
      data: {
        repository: serializeRepository(repository),
        indexing: true,
        message: 'Archive extracted. Indexing started in the background.'
      }
    });
  } catch (error) {
    await Repository.updateOne(
      { _id: repository._id },
      {
        $set: {
          status: 'failed',
          errorMessage: error.message,
          'indexProgress.phase': 'failed',
          'indexProgress.message': error.message
        }
      }
    );
    throw error;
  } finally {
    await removeFileIfExists(req.file?.path);
  }
});

const connectGithub = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  if (repository.source !== 'github') {
    throw ApiError.badRequest('This repository was created from a ZIP archive, not GitHub');
  }
  if (isIndexing(repository._id)) {
    throw ApiError.conflict('Wait for the current indexing job to finish first');
  }

  const { owner, repo, branch, name } = req.body;
  if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo)) {
    throw ApiError.badRequest('Invalid GitHub owner or repository name');
  }

  const token = await getGithubToken(req.user._id);
  const metadata = await getGithubRepo(token || undefined, owner, repo);
  if (metadata.private && !token) {
    throw ApiError.forbidden('This repository is private. Connect GitHub to import it.');
  }
  const resolvedBranch = branch || metadata.default_branch || 'main';

  if (name && name.trim() !== repository.name) {
    await ensureNameAvailable(req.user._id, name, repository._id);
    repository.name = name.trim();
  }

  const archivePath = path.join(tempDir, `github-${repository._id}-${Date.now()}.zip`);

  try {
    await downloadZipball(token, owner, repo, resolvedBranch, archivePath);
    const extraction = await extractArchiveForRepository(repository._id, archivePath);

    repository.localPath = extraction.root;
    repository.status = 'pending';
    repository.errorMessage = '';
    repository.warnings = [];
    repository.description = repository.description || metadata.description || '';
    repository.github = {
      owner,
      repo,
      fullName: metadata.full_name || `${owner}/${repo}`,
      url: metadata.git_url || '',
      htmlUrl: metadata.html_url || '',
      branch: resolvedBranch,
      defaultBranch: metadata.default_branch || resolvedBranch,
      isPrivate: Boolean(metadata.private),
      stars: metadata.stargazers_count || 0,
      description: metadata.description || '',
      lastCommitSha: metadata.default_branch === resolvedBranch ? metadata.pushed_at : undefined
    };
    repository.stats = {
      fileCount: 0,
      chunkCount: 0,
      totalLines: 0,
      totalBytes: 0,
      languages: [],
      embeddingModel: '',
      embeddingProvider: ''
    };
    repository.indexProgress = {
      phase: 'extracted',
      percent: 2,
      processed: 0,
      total: extraction.fileCount,
      message: `Downloaded ${owner}/${repo}@${resolvedBranch}`,
      startedAt: new Date()
    };
    await repository.save();

    startIndexing(repository._id);
    await trackEvent({
      user: req.user._id,
      category: 'repository',
      type: 'repository.imported',
      repository: repository._id,
      repositoryName: repository.name,
      message: `Imported GitHub repository ${owner}/${repo}`,
      metadata: { source: 'github', branch: resolvedBranch, fileCount: extraction.fileCount }
    });

    res.status(202).json({
      success: true,
      data: {
        repository: serializeRepository(repository),
        indexing: true,
        message: `Downloaded ${owner}/${repo}@${resolvedBranch}. Indexing started.`
      }
    });
  } catch (error) {
    await Repository.updateOne(
      { _id: repository._id },
      {
        $set: {
          status: 'failed',
          errorMessage: error.message,
          'indexProgress.phase': 'failed',
          'indexProgress.message': error.message
        }
      }
    );
    throw error;
  } finally {
    await removeFileIfExists(archivePath);
  }
});

const index = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  if (!repository.localPath || !fs.existsSync(repository.localPath)) {
    const withPath = await Repository.findById(repository._id).select('+localPath');
    if (!withPath?.localPath || !fs.existsSync(withPath.localPath)) {
      throw ApiError.badRequest('Repository source files are missing. Upload the archive again.');
    }
  }
  if (isIndexing(repository._id)) throw ApiError.conflict('Indexing is already running');

  startIndexing(repository._id);
  await trackEvent({
    user: req.user._id,
    category: 'indexing',
    type: 'indexing.started',
    repository: repository._id,
    repositoryName: repository.name,
    message: 'Re-indexing started',
    metadata: { source: repository.source, indexVersion: repository.indexVersion }
  });

  res.status(202).json({
    success: true,
    data: { repositoryId: repository._id, indexing: true, message: 'Indexing started' }
  });
});

const indexStatus = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  res.json({
    success: true,
    data: {
      repositoryId: repository._id,
      status: repository.status,
      active: isIndexing(repository._id),
      progress: repository.indexProgress,
      stats: repository.stats,
      lastIndexedAt: repository.lastIndexedAt,
      indexVersion: repository.indexVersion,
      errorMessage: repository.errorMessage,
      warnings: repository.warnings,
      source: repository.source,
      github: repository.github
    }
  });
});

const remove = asyncHandler(async (req, res) => {
  const repository = await findOwnedRepository(req.user._id, req.params.id);
  if (isIndexing(repository._id)) {
    throw ApiError.conflict('Wait for indexing to finish before deleting this repository');
  }
  const result = await deleteRepository(req.user._id, repository._id);
  await trackEvent({
    user: req.user._id,
    category: 'repository',
    type: 'repository.deleted',
    repositoryName: repository.name,
    message: `Deleted repository ${repository.name}`,
    metadata: { source: repository.source }
  });
  logger.info(`Repository ${repository._id} deleted by user ${req.user._id}`);
  res.json({ success: true, data: result });
});

module.exports = { create, list, detail, upload, connectGithub, index, indexStatus, remove };
