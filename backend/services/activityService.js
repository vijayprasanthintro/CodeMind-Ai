const mongoose = require('mongoose');
const ActivityEvent = require('../models/ActivityEvent');
const logger = require('../utils/logger');

const ALLOWED_METADATA_KEYS = [
  'branch',
  'provider',
  'model',
  'framework',
  'source',
  'fileName',
  'fileCount',
  'chunkCount',
  'durationMs',
  'indexVersion',
  'role',
  'method',
  'status'
];

function scalar(value) {
  if (typeof value === 'string') return value.slice(0, 200);
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'boolean') return value;
  return undefined;
}

function cleanMetadata(metadata = {}) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return {};
  const clean = {};
  for (const key of ALLOWED_METADATA_KEYS) {
    const value = scalar(metadata[key]);
    if (value !== undefined) clean[key] = value;
  }
  return clean;
}

function objectId(value) {
  if (!value) return undefined;
  if (value instanceof mongoose.Types.ObjectId) return value;
  if (typeof value === 'object' && value._id) return objectId(value._id);
  if (mongoose.isValidObjectId(String(value))) return new mongoose.Types.ObjectId(String(value));
  return undefined;
}

/**
 * Activity tracking must never break the operation it observes.
 */
async function trackEvent(event = {}) {
  try {
    const user = objectId(event.user || event.userId);
    const repository = objectId(event.repository || event.repositoryId);
    if (!event.category || !event.type) return null;

    return await ActivityEvent.create({
      user,
      category: event.category,
      type: String(event.type).slice(0, 80),
      status: event.status || 'success',
      repository,
      repositoryName: event.repositoryName ? String(event.repositoryName).slice(0, 120) : '',
      message: event.message ? String(event.message).slice(0, 300) : '',
      metadata: cleanMetadata(event.metadata)
    });
  } catch (error) {
    logger.warn(`Could not record activity event: ${error.message}`);
    return null;
  }
}

function parseDate(value, fallback) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function dateRange({ days, from, to } = {}) {
  const end = parseDate(to, new Date());
  const requestedDays = Math.min(Math.max(Number(days) || 30, 1), 365);
  const start = from
    ? parseDate(from, new Date(end.getTime() - requestedDays * 86400000))
    : new Date(end.getTime() - requestedDays * 86400000);

  if (end.getTime() < start.getTime()) {
    return { start: new Date(end.getTime() - 86400000), end };
  }
  return { start, end };
}

function buildQuery({ category, status, repositoryId, userId, start, end, search } = {}) {
  const query = { createdAt: { $gte: start, $lte: end } };
  if (category && category !== 'all') query.category = category;
  if (status && status !== 'all') query.status = status;
  const user = objectId(userId);
  if (user) query.user = user;
  const repository = objectId(repositoryId);
  if (repository) query.repository = repository;
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { type: { $regex: escaped, $options: 'i' } },
      { message: { $regex: escaped, $options: 'i' } },
      { repositoryName: { $regex: escaped, $options: 'i' } }
    ];
  }
  return query;
}

async function queryEvents(options = {}) {
  const page = Math.min(Math.max(Number(options.page) || 1, 1), 10000);
  const limit = Math.min(Math.max(Number(options.limit) || 30, 1), 100);
  const { start, end } = dateRange(options);
  const query = buildQuery({ ...options, start, end });

  const [events, total] = await Promise.all([
    ActivityEvent.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', 'name email role')
      .populate('repository', 'name source status')
      .lean(),
    ActivityEvent.countDocuments(query)
  ]);

  return {
    events: events.map((event) => ({
      ...event,
      user: event.user
        ? { id: String(event.user._id), name: event.user.name, email: event.user.email, role: event.user.role }
        : null,
      repository: event.repository
        ? { id: String(event.repository._id), name: event.repository.name, status: event.repository.status }
        : null
    })),
    pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
    range: { from: start.toISOString(), to: end.toISOString() }
  };
}

async function getSummary(options = {}) {
  const { start, end } = dateRange(options);
  const query = buildQuery({ ...options, start, end });
  const [total, categories, failures] = await Promise.all([
    ActivityEvent.countDocuments(query),
    ActivityEvent.aggregate([
      { $match: query },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]),
    ActivityEvent.countDocuments({ ...query, status: 'failed' })
  ]);

  return {
    total,
    failures,
    categories: categories.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {}),
    range: { from: start.toISOString(), to: end.toISOString() }
  };
}

module.exports = {
  trackEvent,
  queryEvents,
  getSummary,
  dateRange
};
