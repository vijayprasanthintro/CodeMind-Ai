const mongoose = require('mongoose');
const Repository = require('../models/Repository');
const RepositoryFile = require('../models/RepositoryFile');
const CodeChunk = require('../models/CodeChunk');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ArchitectureReport = require('../models/ArchitectureReport');
const ApiError = require('../utils/ApiError');
const { removeRepositoryStorage } = require('./storageService');

function serializeRepository(repository) {
  const object = typeof repository.toObject === 'function' ? repository.toObject() : { ...repository };
  delete object.localPath;
  delete object.nameKey;
  delete object.__v;
  return object;
}

async function findOwnedRepository(userId, repositoryId) {
  if (!mongoose.isValidObjectId(repositoryId)) throw ApiError.badRequest('Invalid repository id');
  const repository = await Repository.findOne({ _id: repositoryId, owner: userId });
  if (!repository) throw ApiError.notFound('Repository not found');
  return repository;
}

async function ensureNameAvailable(userId, name, excludeId = null) {
  const nameKey = String(name).trim().toLowerCase();
  const query = { owner: userId, nameKey };
  if (excludeId) query._id = { $ne: excludeId };
  const existing = await Repository.findOne(query).select('_id name');
  if (existing) {
    throw ApiError.conflict(`You already have a repository named "${name}"`);
  }
}

async function createRepository({ user, name, description = '', source, github }) {
  if (!['zip', 'github'].includes(source)) throw ApiError.badRequest('Source must be zip or github');
  const resolvedName = String(name || github?.repo || '').trim();
  if (!resolvedName) throw ApiError.badRequest('Repository name is required');
  await ensureNameAvailable(user._id, resolvedName);

  const repository = await Repository.create({
    owner: user._id,
    name: resolvedName,
    description,
    source,
    status: 'pending',
    github: github
      ? {
          owner: github.owner,
          repo: github.repo,
          fullName: github.owner && github.repo ? `${github.owner}/${github.repo}` : '',
          url: github.url || '',
          htmlUrl: github.htmlUrl || '',
          branch: github.branch || github.defaultBranch || 'main',
          defaultBranch: github.defaultBranch || github.branch || 'main',
          isPrivate: Boolean(github.isPrivate),
          stars: github.stars || 0,
          description: github.description || description
        }
      : undefined,
    indexProgress: { phase: 'pending', percent: 0, message: 'Waiting for source files' }
  });

  return repository;
}

function buildActivity(repositories, conversations) {
  const items = [];
  for (const repository of repositories) {
    items.push({
      id: `repo-created-${repository._id}`,
      type: 'repository',
      title: `Repository added: ${repository.name}`,
      description: repository.source === 'github' ? `GitHub · ${repository.github?.fullName || ''}` : 'ZIP upload',
      repositoryId: repository._id,
      repositoryName: repository.name,
      at: repository.createdAt
    });
    if (repository.lastIndexedAt) {
      items.push({
        id: `repo-indexed-${repository._id}-${new Date(repository.lastIndexedAt).getTime()}`,
        type: 'indexed',
        title: `Indexing completed: ${repository.name}`,
        description: `${repository.stats?.fileCount || 0} files · ${repository.stats?.chunkCount || 0} chunks`,
        repositoryId: repository._id,
        repositoryName: repository.name,
        at: repository.lastIndexedAt
      });
    }
  }
  for (const conversation of conversations) {
    items.push({
      id: `conversation-${conversation._id}`,
      type: 'conversation',
      title: conversation.title,
      description: conversation.repository?.name ? `Conversation · ${conversation.repository.name}` : 'AI conversation',
      repositoryId: conversation.repository?._id || conversation.repository,
      repositoryName: conversation.repository?.name || '',
      conversationId: conversation._id,
      at: conversation.lastMessageAt || conversation.updatedAt
    });
  }
  return items.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
}

async function listRepositories(userId, options = {}) {
  const page = Math.max(Number(options.page) || 1, 1);
  const limit = Math.min(Math.max(Number(options.limit) || 50, 1), 100);
  const query = { owner: userId };

  if (options.search) {
    const escaped = String(options.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.name = new RegExp(escaped, 'i');
  }
  if (options.status && options.status !== 'all') {
    query.status = options.status;
  }

  const [repositories, total, summaryAgg, conversationCount, recentConversations] = await Promise.all([
    Repository.find(query)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Repository.countDocuments(query),
    Repository.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          repositories: { $sum: 1 },
          indexedFiles: { $sum: '$stats.fileCount' },
          codeChunks: { $sum: '$stats.chunkCount' },
          ready: { $sum: { $cond: [{ $eq: ['$status', 'ready'] }, 1, 0] } },
          totalLines: { $sum: '$stats.totalLines' }
        }
      }
    ]),
    Conversation.countDocuments({ user: userId }),
    Conversation.find({ user: userId })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .limit(5)
      .populate('repository', 'name status')
      .select('title lastMessageAt updatedAt repository messageCount')
      .lean()
  ]);

  const summaryAggregate = summaryAgg[0] || {
    repositories: 0,
    indexedFiles: 0,
    codeChunks: 0,
    ready: 0,
    totalLines: 0
  };

  return {
    repositories: repositories.map(serializeRepository),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    summary: {
      repositories: summaryAggregate.repositories,
      indexedFiles: summaryAggregate.indexedFiles,
      codeChunks: summaryAggregate.codeChunks,
      readyRepositories: summaryAggregate.ready,
      totalLines: summaryAggregate.totalLines,
      conversations: conversationCount
    },
    recentConversations,
    activity: buildActivity(repositories, recentConversations)
  };
}

async function getRepositoryDetail(userId, repositoryId) {
  const repository = await findOwnedRepository(userId, repositoryId);
  const [fileLanguages, recentConversations, report] = await Promise.all([
    RepositoryFile.aggregate([
      { $match: { repository: new mongoose.Types.ObjectId(repositoryId) } },
      { $group: { _id: '$language', files: { $sum: 1 }, lines: { $sum: '$lines' } } },
      { $sort: { files: -1 } }
    ]),
    Conversation.find({ user: userId, repository: repository._id })
      .sort({ updatedAt: -1 })
      .limit(5)
      .select('title messageCount lastMessageAt updatedAt')
      .lean(),
    ArchitectureReport.findOne({ repository: repository._id })
      .sort({ createdAt: -1 })
      .select('_id generatedAt metadata.generatedBy')
      .lean()
  ]);

  return {
    repository: serializeRepository(repository),
    languages: fileLanguages.map((item) => ({ name: item._id, files: item.files, lines: item.lines })),
    recentConversations,
    architectureReportId: report?._id || null
  };
}

async function deleteRepository(userId, repositoryId) {
  const repository = await findOwnedRepository(userId, repositoryId);

  await Promise.all([
    RepositoryFile.deleteMany({ repository: repository._id }),
    CodeChunk.deleteMany({ repository: repository._id }),
    Message.deleteMany({ repository: repository._id }),
    Conversation.deleteMany({ repository: repository._id }),
    ArchitectureReport.deleteMany({ repository: repository._id }),
    removeRepositoryStorage(repository._id)
  ]);

  await Repository.deleteOne({ _id: repository._id });
  return { deleted: true, id: repository._id, name: repository.name };
}

module.exports = {
  serializeRepository,
  findOwnedRepository,
  ensureNameAvailable,
  createRepository,
  listRepositories,
  getRepositoryDetail,
  deleteRepository,
  buildActivity
};
