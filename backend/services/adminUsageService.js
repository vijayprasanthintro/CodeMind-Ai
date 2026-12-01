const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Repository = require('../models/Repository');
const Message = require('../models/Message');
const TestPlan = require('../models/TestPlan');
const ArchitectureReport = require('../models/ArchitectureReport');
const ActivityEvent = require('../models/ActivityEvent');
const AdminAuditLog = require('../models/AdminAuditLog');
const { rateLimits } = require('../middleware/rateLimiters');
const { cookieOptions } = require('../utils/token');
const { version } = require('../package.json');

const RECENT_LIMIT = 20;
const DEDUP_WINDOW_MS = 10 * 60 * 1000;
const DB_STATES = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
const PROCESSING_STATUSES = ['pending', 'queued', 'extracting', 'scanning', 'indexing'];
const SAFE_AUDIT_METADATA_KEYS = [
  'role',
  'isActive',
  'archived',
  'preset',
  'mode',
  'provider',
  'model',
  'framework',
  'status',
  'fileCount',
  'chunkCount'
];

function positiveNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function tokensFrom(usage = {}) {
  const prompt = positiveNumber(usage.prompt);
  const completion = positiveNumber(usage.completion);
  const total = positiveNumber(usage.total) || prompt + completion;
  return { prompt, completion, total };
}

function providerName(value) {
  const provider = String(value || '').trim().toLowerCase();
  return provider && provider !== 'static' ? provider : '';
}

function modelName(value) {
  return String(value || '').trim().slice(0, 120);
}

function usageRecord(doc, source, provider, model, status, latencyMs, tokens) {
  return {
    id: String(doc._id),
    source,
    user: doc.user,
    repository: doc.repository,
    provider,
    model,
    status,
    latencyMs: positiveNumber(latencyMs),
    tokens,
    createdAt: doc.createdAt
  };
}

function fromMessage(doc) {
  if (doc.role !== 'assistant') return null;
  const provider = providerName(doc.provider);
  const model = modelName(doc.model);
  if (!provider || !model) return null;
  return usageRecord(doc, 'message', provider, model, 'success', doc.latencyMs, tokensFrom(doc.tokenUsage));
}

function fromTestPlan(doc) {
  if (doc.generatedBy !== 'ai') return null;
  const provider = providerName(doc.provider);
  const model = modelName(doc.model);
  if (!provider || !model) return null;
  const status = doc.status === 'failed' ? 'failed' : 'success';
  return usageRecord(doc, 'testPlan', provider, model, status, doc.latencyMs, tokensFrom(doc.tokenUsage));
}

function fromArchitectureReport(doc) {
  if (!String(doc.metadata?.generatedBy || '').includes('ai')) return null;
  const provider = providerName(doc.metadata?.provider);
  const model = modelName(doc.metadata?.model);
  if (!provider || !model) return null;
  const status = doc.status === 'failed' ? 'failed' : 'success';
  // Reports do not persist token or latency fields; never fabricate them.
  return usageRecord(doc, 'architectureReport', provider, model, status, 0, tokensFrom());
}

function fromActivityEvent(doc) {
  const provider = providerName(doc.metadata?.provider);
  const model = modelName(doc.metadata?.model);
  if (!provider || !model) return null;
  const status = doc.status === 'failed' ? 'failed' : 'success';
  const latencyMs = positiveNumber(doc.metadata?.durationMs);
  return usageRecord(doc, 'activity', provider, model, status, latencyMs, tokensFrom());
}

/**
 * AI chat, test generation and architecture events are also written as
 * ActivityEvents. Only count an event when no durable record from the same
 * user/repository/provider/model covers the same operation.
 */
function dedupeEvents(records, events) {
  const durable = records.filter((record) => record.source !== 'activity');
  return events.filter((event) => {
    if (!event) return false;
    return !durable.some(
      (record) =>
        String(record.user) === String(event.user) &&
        String(record.repository) === String(event.repository) &&
        record.provider === event.provider &&
        record.model === event.model &&
        Math.abs(new Date(record.createdAt).getTime() - new Date(event.createdAt).getTime()) <= DEDUP_WINDOW_MS
    );
  });
}

function aggregate(records, usersById, repositoriesById) {
  const totals = {
    requests: records.length,
    successful: 0,
    failed: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    avgLatencyMs: 0
  };
  const byDay = new Map();
  const byProvider = new Map();
  const byModel = new Map();
  const byUser = new Map();
  let latencySum = 0;
  let latencyCount = 0;

  for (const record of records) {
    if (record.status === 'failed') totals.failed += 1;
    else totals.successful += 1;
    totals.promptTokens += record.tokens.prompt;
    totals.completionTokens += record.tokens.completion;
    totals.totalTokens += record.tokens.total;
    if (record.latencyMs > 0) {
      latencySum += record.latencyMs;
      latencyCount += 1;
    }

    const date = new Date(record.createdAt).toISOString().slice(0, 10);
    const day = byDay.get(date) || { date, requests: 0, tokens: 0, failures: 0 };
    day.requests += 1;
    day.tokens += record.tokens.total;
    if (record.status === 'failed') day.failures += 1;
    byDay.set(date, day);

    const provider = byProvider.get(record.provider) || { provider: record.provider, requests: 0, tokens: 0 };
    provider.requests += 1;
    provider.tokens += record.tokens.total;
    byProvider.set(record.provider, provider);

    const modelKey = `${record.provider}|${record.model}`;
    const model = byModel.get(modelKey) || {
      provider: record.provider,
      model: record.model,
      requests: 0,
      tokens: 0
    };
    model.requests += 1;
    model.tokens += record.tokens.total;
    byModel.set(modelKey, model);

    const userId = String(record.user || '');
    const user = byUser.get(userId) || {
      userId,
      name: usersById.get(userId)?.name || '',
      email: usersById.get(userId)?.email || '',
      requests: 0,
      tokens: 0
    };
    user.requests += 1;
    user.tokens += record.tokens.total;
    byUser.set(userId, user);
  }

  totals.avgLatencyMs = latencyCount ? Math.round(latencySum / latencyCount) : 0;

  const recent = [...records]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, RECENT_LIMIT)
    .map((record) => {
      const userId = String(record.user || '');
      const repositoryId = String(record.repository || '');
      return {
        id: record.id,
        source: record.source,
        user: record.user
          ? {
              id: userId,
              name: usersById.get(userId)?.name || '',
              email: usersById.get(userId)?.email || ''
            }
          : null,
        repository: record.repository
          ? { id: repositoryId, name: repositoriesById.get(repositoryId)?.name || '' }
          : null,
        provider: record.provider,
        model: record.model,
        status: record.status,
        latencyMs: record.latencyMs,
        tokens: record.tokens,
        createdAt: record.createdAt
      };
    });

  return {
    totals,
    byDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
    byProvider: [...byProvider.values()].sort((a, b) => b.requests - a.requests),
    byModel: [...byModel.values()].sort((a, b) => b.requests - a.requests),
    byUser: [...byUser.values()].sort((a, b) => b.requests - a.requests),
    recent
  };
}

async function getAiUsage() {
  const [messages, testPlans, reports, events] = await Promise.all([
    Message.find({ role: 'assistant' })
      .select('user repository role provider model latencyMs tokenUsage createdAt')
      .lean(),
    TestPlan.find({ generatedBy: 'ai' })
      .select('user repository generatedBy provider model status latencyMs tokenUsage createdAt')
      .lean(),
    ArchitectureReport.find({})
      .select('user repository status metadata.provider metadata.model metadata.generatedBy createdAt')
      .lean(),
    ActivityEvent.find({})
      .select('user repository status metadata.provider metadata.model metadata.durationMs createdAt')
      .lean()
  ]);

  const durableRecords = [
    ...messages.map(fromMessage).filter(Boolean),
    ...testPlans.map(fromTestPlan).filter(Boolean),
    ...reports.map(fromArchitectureReport).filter(Boolean)
  ];
  const eventRecords = dedupeEvents(durableRecords, events.map(fromActivityEvent).filter(Boolean));
  const records = [...durableRecords, ...eventRecords];

  const userIds = [...new Set(records.map((record) => String(record.user || '')).filter(Boolean))];
  const repositoryIds = [...new Set(records.map((record) => String(record.repository || '')).filter(Boolean))];
  const [users, repositories] = await Promise.all([
    userIds.length ? User.find({ _id: { $in: userIds } }).select('name email').lean() : [],
    repositoryIds.length ? Repository.find({ _id: { $in: repositoryIds } }).select('name').lean() : []
  ]);

  return aggregate(
    records,
    new Map(users.map((user) => [String(user._id), user])),
    new Map(repositories.map((repository) => [String(repository._id), repository]))
  );
}

async function getSystemHealth() {
  const [ready, failed, processing, total] = await Promise.all([
    Repository.countDocuments({ status: 'ready', archived: { $ne: true } }),
    Repository.countDocuments({ status: 'failed', archived: { $ne: true } }),
    Repository.countDocuments({ status: { $in: PROCESSING_STATUSES }, archived: { $ne: true } }),
    Repository.countDocuments({ archived: { $ne: true } })
  ]);

  const readyState = mongoose.connection.readyState;
  const memory = process.memoryUsage();
  const toMb = (bytes) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

  return {
    status: readyState === 1 && failed === 0 ? 'operational' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      status: readyState === 1 ? 'connected' : 'disconnected',
      state: DB_STATES[readyState] || 'unknown',
      host: mongoose.connection.host || ''
    },
    indexing: { ready, failed, processing, total },
    memory: {
      rssMb: toMb(memory.rss),
      heapUsedMb: toMb(memory.heapUsed),
      heapTotalMb: toMb(memory.heapTotal)
    },
    environment: env.nodeEnv,
    version
  };
}

function safeAuditMetadata(metadata = {}) {
  const clean = {};
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return clean;
  for (const key of SAFE_AUDIT_METADATA_KEYS) {
    const value = metadata[key];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      clean[key] = typeof value === 'string' ? value.slice(0, 200) : value;
    }
  }
  return clean;
}

async function getSecurityPosture() {
  const [
    totalAdmins,
    activeAdmins,
    totalUsers,
    activeUsers,
    recentActions
  ] = await Promise.all([
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ role: 'admin', isActive: true }),
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', isActive: true }),
    AdminAuditLog.find({})
      .sort({ createdAt: -1 })
      .limit(RECENT_LIMIT)
      .populate('admin', 'name email role')
      .populate('targetUser', 'name email role')
      .populate('targetRepository', 'name')
      .lean()
  ]);

  const cookies = cookieOptions();

  return {
    passwordHashing: 'bcrypt',
    bcryptRounds: env.bcryptRounds,
    jwt: {
      expiresIn: env.jwtExpiresIn,
      cookieHttpOnly: cookies.httpOnly === true,
      cookieSameSite: cookies.sameSite,
      secureCookies: cookies.secure === true
    },
    rateLimits: { ...rateLimits },
    corsOrigins: { count: env.corsOrigins.length, list: [...env.corsOrigins] },
    adminAccounts: {
      total: totalAdmins,
      active: activeAdmins,
      suspended: totalAdmins - activeAdmins
    },
    userAccounts: {
      total: totalUsers,
      active: activeUsers,
      suspended: totalUsers - activeUsers
    },
    sessionPolicy: {
      remoteRevocation: false,
      note: 'JWT cookies are cleared on logout; copied tokens expire naturally.'
    },
    recentAdminActions: recentActions.map((log) => ({
      id: String(log._id),
      action: log.action,
      summary: log.summary || '',
      admin: log.admin
        ? { id: String(log.admin._id), name: log.admin.name, email: log.admin.email }
        : null,
      targetUser: log.targetUser
        ? { id: String(log.targetUser._id), name: log.targetUser.name, email: log.targetUser.email }
        : null,
      targetRepository: log.targetRepository
        ? { id: String(log.targetRepository._id), name: log.targetRepository.name }
        : null,
      metadata: safeAuditMetadata(log.metadata),
      createdAt: log.createdAt
    }))
  };
}

module.exports = { getAiUsage, getSystemHealth, getSecurityPosture };
