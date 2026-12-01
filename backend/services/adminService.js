const mongoose = require('mongoose');
const User = require('../models/User');
const Repository = require('../models/Repository');
const RepositoryFile = require('../models/RepositoryFile');
const CodeChunk = require('../models/CodeChunk');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const PlatformTheme = require('../models/PlatformTheme');
const ArchitectureReport = require('../models/ArchitectureReport');
const TestPlan = require('../models/TestPlan');
const UserSettings = require('../models/UserSettings');
const ActivityEvent = require('../models/ActivityEvent');
const AdminAuditLog = require('../models/AdminAuditLog');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { removeRepositoryStorage } = require('./storageService');
const { dateRange, queryEvents, getSummary, trackEvent } = require('./activityService');

const USER_FIELDS = 'name email role isActive createdAt lastLoginAt';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countByOwner(model, ids) {
  if (!ids.length) return Promise.resolve(new Map());
  return model
    .aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: '$user', count: { $sum: 1 } } }
    ])
    .then((rows) => new Map(rows.map((row) => [String(row._id), row.count])));
}

function countRepositoriesByOwner(ids) {
  if (!ids.length) return Promise.resolve(new Map());
  return Repository.aggregate([
    { $match: { owner: { $in: ids } } },
    { $group: { _id: '$owner', count: { $sum: 1 } } }
  ]).then((rows) => new Map(rows.map((row) => [String(row._id), row.count])));
}

async function getPlatformSummary() {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

  const [
    totalUsers,
    activeUsers,
    newUsers30d,
    totalRepositories,
    githubRepositories,
    readyRepositories,
    failedRepositories,
    conversations,
    testPlans,
    architectureReports,
    activityEvents
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
    Repository.countDocuments({ archived: { $ne: true } }),
    Repository.countDocuments({ source: 'github', archived: { $ne: true } }),
    Repository.countDocuments({ status: 'ready', archived: { $ne: true } }),
    Repository.countDocuments({ status: 'failed', archived: { $ne: true } }),
    Conversation.countDocuments({}),
    TestPlan.countDocuments({}),
    ArchitectureReport.countDocuments({}),
    ActivityEvent.countDocuments({})
  ]);

  return {
    users: { total: totalUsers, active: activeUsers, new30d: newUsers30d },
    repositories: { total: totalRepositories, github: githubRepositories, ready: readyRepositories, failed: failedRepositories },
    conversations,
    testPlans,
    architectureReports,
    activityEvents,
    generatedAt: now.toISOString()
  };
}

async function listUsers(options = {}) {
  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  const query = {};

  if (options.search && String(options.search).trim()) {
    const pattern = escapeRegex(String(options.search).trim());
    query.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { email: { $regex: pattern, $options: 'i' } }
    ];
  }
  if (options.role && options.role !== 'all') query.role = options.role;
  if (options.status === 'active') query.isActive = true;
  if (options.status === 'inactive') query.isActive = false;

  const [users, total] = await Promise.all([
    User.find(query).select(USER_FIELDS).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(query)
  ]);

  const ids = users.map((user) => user._id);
  const [repoCounts, conversationCounts, activityCounts] = await Promise.all([
    countRepositoriesByOwner(ids),
    countByOwner(Conversation, ids),
    countByOwner(ActivityEvent, ids)
  ]);

  return {
    users: users.map((user) => ({
      ...user,
      id: String(user._id),
      repositoryCount: repoCounts.get(String(user._id)) || 0,
      conversationCount: conversationCounts.get(String(user._id)) || 0,
      activityCount: activityCounts.get(String(user._id)) || 0
    })),
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) }
  };
}

async function getUserDetail(userId) {
  const user = await User.findById(userId).select(USER_FIELDS).lean();
  if (!user) return null;

  const [repositoryCount, conversationCount, testPlanCount, architectureCount, activityCount, recentActivity] = await Promise.all([
    Repository.countDocuments({ owner: user._id }),
    Conversation.countDocuments({ user: user._id }),
    TestPlan.countDocuments({ user: user._id }),
    ArchitectureReport.countDocuments({ user: user._id }),
    ActivityEvent.countDocuments({ user: user._id }),
    ActivityEvent.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate('repository', 'name status')
      .lean()
  ]);

  return {
    ...user,
    id: String(user._id),
    counts: { repositoryCount, conversationCount, testPlanCount, architectureCount, activityCount },
    recentActivity: recentActivity.map((event) => ({
      id: String(event._id),
      category: event.category,
      type: event.type,
      status: event.status,
      message: event.message,
      repository: event.repository ? { id: String(event.repository._id), name: event.repository.name } : null,
      createdAt: event.createdAt
    }))
  };
}

async function updateUser(userId, updates) {
  const user = await User.findById(userId);
  if (!user) return null;
  if (typeof updates.role === 'string' && ['user', 'admin'].includes(updates.role)) user.role = updates.role;
  if (typeof updates.isActive === 'boolean') user.isActive = updates.isActive;
  await user.save();
  return { ...user.toPublicJSON(), isActive: user.isActive };
}

async function listAdminActivity(options = {}) {
  const requested = { ...options, userId: options.userId || undefined };
  const range = dateRange(requested);
  const query = { ...requested, from: range.start, to: range.end };
  const [result, summary] = await Promise.all([queryEvents(query), getSummary(query)]);
  return { ...result, summary };
}

async function recordAudit({ admin, action, targetUser, targetRepository, summary, metadata } = {}) {
  try {
    return await AdminAuditLog.create({
      admin: admin && admin._id ? admin._id : admin,
      action,
      targetUser: mongoose.isValidObjectId(String(targetUser || '')) ? targetUser : undefined,
      targetRepository: mongoose.isValidObjectId(String(targetRepository || '')) ? targetRepository : undefined,
      summary: summary || '',
      metadata: metadata && typeof metadata === 'object' ? metadata : {}
    });
  } catch (error) {
    require('../utils/logger').warn(`Could not record admin audit log: ${error.message}`);
    return null;
  }
}

async function listAuditLogs(options = {}) {
  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  const query = {};

  const action = typeof options.action === 'string' ? options.action.trim() : '';
  if (action) query.action = action;
  if (mongoose.isValidObjectId(String(options.admin || ''))) query.admin = options.admin;
  if (mongoose.isValidObjectId(String(options.targetUser || ''))) query.targetUser = options.targetUser;

  const from = options.from ? new Date(options.from) : null;
  const to = options.to ? new Date(options.to) : null;
  if (from && !Number.isNaN(from.getTime())) query.createdAt = { ...query.createdAt, $gte: from };
  if (to && !Number.isNaN(to.getTime())) query.createdAt = { ...query.createdAt, $lte: to };

  const [logs, total] = await Promise.all([
    AdminAuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('admin', 'name email role')
      .populate('targetUser', 'name email role')
      .populate('targetRepository', 'name')
      .lean(),
    AdminAuditLog.countDocuments(query)
  ]);
  return {
    logs,
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) }
  };
}

function paginationFor(options, total) {
  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  return { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) };
}

async function listPlatformProjects(options = {}) {
  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  const query = { archived: { $ne: true } };
  if (['ready', 'failed', 'pending', 'queued', 'indexing'].includes(options.status)) {
    query.status = options.status;
  }
  if (['zip', 'github'].includes(options.source)) query.source = options.source;
  if (typeof options.search === 'string' && options.search.trim()) {
    const pattern = new RegExp(escapeRegex(options.search.trim()), 'i');
    query.$or = [{ name: pattern }, { 'github.fullName': pattern }, { description: pattern }];
  }

  const [rows, total] = await Promise.all([
    Repository.find(query)
      .select('name description source status stats fileCount owner github createdAt lastIndexedAt errorMessage indexProgress')
      .populate('owner', 'name email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Repository.countDocuments(query)
  ]);

  const projects = rows.map((row) => ({
    id: String(row._id),
    name: row.name,
    description: row.description || '',
    source: row.source,
    status: row.status,
    fileCount: row.stats?.fileCount || 0,
    chunkCount: row.stats?.chunkCount || 0,
    languages: Array.isArray(row.stats?.languages) ? row.stats.languages.slice(0, 6) : [],
    githubName: row.github?.fullName || '',
    isPrivate: Boolean(row.github?.isPrivate),
    owner: row.owner
      ? { id: String(row.owner._id), name: row.owner.name, email: row.owner.email, role: row.owner.role }
      : null,
    progress: row.indexProgress ? { phase: row.indexProgress.phase, percent: row.indexProgress.percent } : null,
    errorMessage: row.errorMessage || '',
    createdAt: row.createdAt,
    lastIndexedAt: row.lastIndexedAt || null
  }));

  return { projects, pagination: paginationFor(options, total) };
}

function analysisItem(doc, type, title, preview, extra = {}) {
  return {
    id: String(doc._id),
    type,
    title,
    preview: preview || '',
    repository: doc.repository
      ? { id: String(doc.repository._id || doc.repository), name: doc.repository.name || 'Repository' }
      : null,
    user: doc.user
      ? { id: String(doc.user._id || doc.user), name: doc.user.name || 'User', email: doc.user.email || '' }
      : null,
    status: doc.status || 'ready',
    createdAt: doc.createdAt || doc.generatedAt || doc.updatedAt,
    ...extra
  };
}

async function listPlatformAnalysis(options = {}) {
  const range = dateRange(options);
  const type = ['conversation', 'architecture', 'test-plan'].includes(options.type) ? options.type : 'all';
  const pattern = typeof options.search === 'string' && options.search.trim()
    ? new RegExp(escapeRegex(options.search.trim()), 'i')
    : null;
  const inRange = { $gte: range.start, $lte: range.end };

  const tasks = [];
  if (type === 'all' || type === 'conversation') {
    tasks.push(
      Conversation.find({ createdAt: inRange })
        .select('title lastMessagePreview repository user createdAt updatedAt')
        .populate('repository', 'name')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean()
        .then((rows) => rows.map((row) => analysisItem(row, 'conversation', row.title || 'AI conversation', row.lastMessagePreview)))
    );
  }
  if (type === 'all' || type === 'architecture') {
    tasks.push(
      ArchitectureReport.find({ createdAt: inRange })
        .select('summary status repository user createdAt generatedAt metadata')
        .populate('repository', 'name')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean()
        .then((rows) => rows.map((row) => analysisItem(
          row,
          'architecture',
          'Architecture analysis',
          row.summary,
          { generatedBy: row.metadata?.generatedBy || 'static-analysis', fileCount: row.metadata?.fileCount || 0 }
        )))
    );
  }
  if (type === 'all' || type === 'test-plan') {
    tasks.push(
      TestPlan.find({ createdAt: inRange })
        .select('title summary status framework generatedBy caseCount repository user createdAt')
        .populate('repository', 'name')
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean()
        .then((rows) => rows.map((row) => analysisItem(
          row,
          'test-plan',
          row.title || `Test plan · ${row.framework}`,
          row.summary,
          { framework: row.framework, generatedBy: row.generatedBy, caseCount: row.caseCount || 0 }
        )))
    );
  }

  const grouped = await Promise.all(tasks);
  let items = grouped.flat().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (pattern) {
    items = items.filter((item) => pattern.test(`${item.title} ${item.preview} ${item.repository?.name || ''}`));
  }

  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 100);
  const total = items.length;
  return {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: paginationFor(options, total),
    range: { from: range.start, to: range.end }
  };
}

async function getPlatformAnalytics(options = {}) {
  const range = dateRange(options);
  const inRange = { $gte: range.start, $lte: range.end };
  const userIds = await User.distinct('_id', {});
  const objectIds = userIds.filter((id) => mongoose.isValidObjectId(String(id)));

  const [
    events,
    newUsers,
    newRepositories,
    conversations,
    testPlans,
    reports,
    activeUsers
  ] = await Promise.all([
    ActivityEvent.find({ createdAt: inRange }).select('category status createdAt').lean(),
    User.countDocuments({ createdAt: inRange }),
    Repository.countDocuments({ createdAt: inRange, archived: { $ne: true } }),
    Conversation.countDocuments({ createdAt: inRange }),
    TestPlan.countDocuments({ createdAt: inRange }),
    ArchitectureReport.countDocuments({ createdAt: inRange }),
    objectIds.length
      ? ActivityEvent.distinct('user', { createdAt: inRange, user: { $in: objectIds } })
      : Promise.resolve([])
  ]);

  const buckets = new Map();
  const categories = {};
  const statuses = {};
  for (const event of events) {
    const day = new Date(event.createdAt).toISOString().slice(0, 10);
    buckets.set(day, (buckets.get(day) || 0) + 1);
    const category = event.category || 'other';
    const status = event.status || 'info';
    categories[category] = (categories[category] || 0) + 1;
    statuses[status] = (statuses[status] || 0) + 1;
  }

  return {
    range: { from: range.start, to: range.end },
    metrics: {
      users: { total: objectIds.length, new: newUsers, active: activeUsers.length },
      repositories: { new: newRepositories },
      conversations,
      testPlans,
      architectureReports: reports,
      events: events.length
    },
    charts: {
      eventsByDay: [...buckets.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count })),
      eventsByCategory: Object.entries(categories)
        .sort((a, b) => b[1] - a[1])
        .map(([category, count]) => ({ category, count })),
      eventsByStatus: Object.entries(statuses)
        .sort((a, b) => b[1] - a[1])
        .map(([status, count]) => ({ status, count }))
    },
    generatedAt: new Date().toISOString()
  };
}

function assertValidObjectId(value, label) {
  if (!mongoose.isValidObjectId(String(value || ''))) {
    throw ApiError.badRequest(`Invalid ${label}`);
  }
  return String(value);
}

async function getAdminProject(projectId) {
  const id = assertValidObjectId(projectId, 'repository id');
  const repository = await Repository.findById(id).populate('owner', 'name email role').lean();
  if (!repository) throw ApiError.notFound('Repository not found');

  const [files, chunks, conversations, messages, testPlans, reports] = await Promise.all([
    RepositoryFile.countDocuments({ repository: id }),
    CodeChunk.countDocuments({ repository: id }),
    Conversation.countDocuments({ repository: id }),
    Message.countDocuments({ repository: id }),
    TestPlan.countDocuments({ repository: id }),
    ArchitectureReport.countDocuments({ repository: id })
  ]);

  const progress = repository.indexProgress;
  return {
    id: String(repository._id),
    name: repository.name,
    description: repository.description || '',
    source: repository.source,
    status: repository.status,
    archived: Boolean(repository.archived),
    owner: repository.owner
      ? {
          id: String(repository.owner._id),
          name: repository.owner.name,
          email: repository.owner.email,
          role: repository.owner.role
        }
      : null,
    counts: { files, chunks, conversations, messages, testPlans, architectureReports: reports },
    indexing: {
      status: repository.status,
      progress: progress
        ? {
            phase: progress.phase || 'pending',
            percent: progress.percent || 0,
            processed: progress.processed || 0,
            total: progress.total || 0,
            message: progress.message || '',
            startedAt: progress.startedAt || null,
            completedAt: progress.completedAt || null
          }
        : null,
      error: repository.errorMessage || '',
      lastIndexedAt: repository.lastIndexedAt || null
    },
    github: repository.github
      ? {
          owner: repository.github.owner || '',
          repo: repository.github.repo || '',
          fullName: repository.github.fullName || '',
          url: repository.github.url || '',
          htmlUrl: repository.github.htmlUrl || '',
          branch: repository.github.branch || '',
          defaultBranch: repository.github.defaultBranch || '',
          isPrivate: Boolean(repository.github.isPrivate),
          stars: repository.github.stars || 0,
          description: repository.github.description || '',
          lastCommitSha: repository.github.lastCommitSha || ''
        }
      : null,
    createdAt: repository.createdAt,
    updatedAt: repository.updatedAt
  };
}

async function setProjectArchived(projectId, archived, admin) {
  const id = assertValidObjectId(projectId, 'repository id');
  const repository = await Repository.findById(id);
  if (!repository) throw ApiError.notFound('Repository not found');

  if (Boolean(repository.archived) === archived) return getAdminProject(id);

  repository.archived = archived;
  await repository.save();

  const action = archived ? 'repository.archived' : 'repository.restored';
  await Promise.all([
    recordAudit({
      admin,
      action,
      targetRepository: id,
      summary: `${archived ? 'Archived' : 'Restored'} ${repository.name}`,
      metadata: { archived }
    }),
    trackEvent({
      user: admin?._id,
      category: 'admin',
      type: `admin.${action}`,
      status: 'success',
      repository: repository._id,
      repositoryName: repository.name,
      message: `${archived ? 'Archived' : 'Restored'} repository ${repository.name}`,
      metadata: { status: String(archived) }
    })
  ]);

  return getAdminProject(id);
}

async function supportsTransactions() {
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    return Boolean(hello.setName);
  } catch (error) {
    logger.warn(`Could not determine transaction support: ${error.message}`);
    return false;
  }
}

async function withOptionalTransaction(work) {
  if (!(await supportsTransactions())) return work(null);

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function deleteUserAccount(admin, userId) {
  const id = assertValidObjectId(userId, 'user id');
  if (String(admin._id) === id) throw ApiError.forbidden('You cannot delete your own account');

  const target = await User.findById(id);
  if (!target) throw ApiError.notFound('User not found');

  if (target.role === 'admin') {
    const activeAdmins = await User.countDocuments({ role: 'admin', isActive: true });
    if (activeAdmins <= 1) throw ApiError.forbidden('Cannot delete the last active administrator');
    throw ApiError.forbidden('Administrator accounts cannot be deleted');
  }

  const repositoryIds = (await Repository.find({ owner: id }).select('_id').lean()).map((item) => String(item._id));
  // Keep the audit trail even after the target account disappears.
  await recordAudit({
    admin,
    action: 'user.deleted',
    targetUser: id,
    summary: `Deleted account ${target.email}`,
    metadata: { email: target.email, deletedUserId: id }
  });

  await withOptionalTransaction(async (session) => {
    const options = session ? { session } : {};
    const repositoryQuery = repositoryIds.length ? { $in: repositoryIds } : { $in: [] };

    await AdminAuditLog.updateMany({ targetUser: id }, { $set: { targetUser: null } }, options);
    await AdminAuditLog.updateMany({ targetRepository: repositoryQuery }, { $set: { targetRepository: null } }, options);
    await UserSettings.updateMany(
      { 'preferences.defaultRepository': repositoryQuery },
      { $set: { 'preferences.defaultRepository': null } },
      options
    );
    await PlatformTheme.updateMany({ updatedBy: id }, { $set: { updatedBy: null } }, options);

    await Message.deleteMany({ repository: repositoryQuery }, options);
    await CodeChunk.deleteMany({ repository: repositoryQuery }, options);
    await RepositoryFile.deleteMany({ repository: repositoryQuery }, options);
    await Conversation.deleteMany({ repository: repositoryQuery }, options);
    await TestPlan.deleteMany({ repository: repositoryQuery }, options);
    await ArchitectureReport.deleteMany({ repository: repositoryQuery }, options);
    await ActivityEvent.deleteMany({ $or: [{ user: id }, { repository: repositoryQuery }] }, options);

    await Message.deleteMany({ user: id }, options);
    await Conversation.deleteMany({ user: id }, options);
    await TestPlan.deleteMany({ user: id }, options);
    await ArchitectureReport.deleteMany({ user: id }, options);
    await UserSettings.deleteMany({ user: id }, options);
    await Repository.deleteMany({ owner: id }, options);
    await User.deleteOne({ _id: id }, options);
  });

  await Promise.all(
    repositoryIds.map(async (repositoryId) => {
      try {
        await removeRepositoryStorage(repositoryId);
      } catch (error) {
        logger.warn(`Could not remove storage for repository ${repositoryId}: ${error.message}`);
      }
    })
  );

  return { deleted: true, id, email: target.email };
}

module.exports = {
  getPlatformSummary,
  listUsers,
  getUserDetail,
  updateUser,
  listAdminActivity,
  recordAudit,
  listAuditLogs,
  listPlatformProjects,
  listPlatformAnalysis,
  getPlatformAnalytics,
  getAdminProject,
  setProjectArchived,
  deleteUserAccount,
  dateRange
};
