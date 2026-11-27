const mongoose = require('mongoose');
const Repository = require('../models/Repository');
const RepositoryFile = require('../models/RepositoryFile');
const Conversation = require('../models/Conversation');
const ArchitectureReport = require('../models/ArchitectureReport');
const TestPlan = require('../models/TestPlan');
const ActivityEvent = require('../models/ActivityEvent');
const { dateRange } = require('./activityService');

const DAY_MS = 86400000;

function objectId(value) {
  if (!value) return undefined;
  if (value instanceof mongoose.Types.ObjectId) return value;
  if (typeof value === 'object' && value._id) return objectId(value._id);
  if (mongoose.isValidObjectId(String(value))) return new mongoose.Types.ObjectId(String(value));
  return undefined;
}

function startOfUtcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function labelForDate(date, weekly) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(weekly ? {} : {}),
    timeZone: 'UTC'
  });
}

function buildBuckets(start, end) {
  const weekly = end.getTime() - start.getTime() > 92 * DAY_MS;
  const buckets = [];
  let cursor = startOfUtcDay(start);
  const last = startOfUtcDay(end);

  while (cursor <= last) {
    const bucketStart = new Date(cursor);
    const bucketEnd = new Date(cursor.getTime() + (weekly ? 7 : 1) * DAY_MS);
    buckets.push({
      key: bucketStart.toISOString().slice(0, 10),
      label: labelForDate(bucketStart, weekly),
      start: bucketStart,
      end: bucketEnd
    });
    cursor = new Date(cursor.getTime() + (weekly ? 7 : 1) * DAY_MS);
  }

  return { buckets, weekly };
}

function bucketIndex(date, buckets) {
  const time = date instanceof Date ? date.getTime() : new Date(date).getTime();
  if (!Number.isFinite(time)) return -1;
  for (let i = 0; i < buckets.length; i += 1) {
    if (time >= buckets[i].start.getTime() && time < buckets[i].end.getTime()) return i;
  }
  return -1;
}

function seriesFromDates(dates, buckets, valueFormatter) {
  const counts = new Array(buckets.length).fill(0);
  let hasData = false;
  for (const item of dates) {
    const date = typeof item === 'object' && item.date ? item.date : item;
    const index = bucketIndex(date, buckets);
    if (index === -1) continue;
    hasData = true;
    counts[index] += typeof item === 'object' && item.value ? item.value : 1;
  }
  if (!hasData) return [];
  return buckets.map((bucket, index) => ({
    name: bucket.label,
    key: bucket.key,
    value: valueFormatter ? valueFormatter(counts[index]) : counts[index]
  }));
}

function stackedSeries(events, buckets) {
  const categories = ['auth', 'repository', 'indexing', 'ai', 'testing', 'architecture', 'github', 'account'];
  const rows = buckets.map((bucket) => ({
    name: bucket.label,
    key: bucket.key,
    total: 0,
    ...categories.reduce((acc, key) => ({ ...acc, [key]: 0 }), {})
  }));

  let hasData = false;
  for (const event of events) {
    const index = bucketIndex(event.createdAt, buckets);
    if (index === -1) continue;
    hasData = true;
    rows[index].total += 1;
    if (categories.includes(event.category)) rows[index][event.category] += 1;
  }
  return hasData ? rows : [];
}

function trend(current, previous) {
  if (!previous) return { current, previous, percent: null, direction: current ? 'new' : 'flat' };
  const percent = Math.round(((current - previous) / previous) * 100);
  return {
    current,
    previous,
    percent,
    direction: percent > 0 ? 'up' : percent < 0 ? 'down' : 'flat'
  };
}

async function getWorkspaceAnalytics(options = {}) {
  const owner = objectId(options.userId);
  if (!owner) throw new Error('Workspace analytics requires an authenticated user');

  const { start, end } = dateRange(options);
  const previousStart = new Date(start.getTime() - (end.getTime() - start.getTime()));
  const inRange = { $gte: start, $lte: end };
  const inPrevious = { $gte: previousStart, $lt: start };
  const activeRepositoryQuery = { owner, archived: { $ne: true } };

  // Files and dependencies belong to repositories, not directly to users.
  const ownedRepositoryIds = (await Repository.find({ owner }).select('_id').lean()).map((item) => item._id);
  const ownedFilesQuery = { repository: { $in: ownedRepositoryIds } };

  const [
    repositories,
    totalRepositories,
    fileStats,
    conversationsTotal,
    conversationsCurrent,
    conversationsPrevious,
    testPlansTotal,
    testPlansCurrent,
    testPlansPrevious,
    reportsTotal,
    reportsCurrent,
    reportsPrevious,
    indexedCurrent,
    indexedPrevious,
    filesInRange,
    events,
    eventsCurrent,
    eventsPrevious,
    dependencyAgg,
    reposCurrent,
    reposPrevious
  ] = await Promise.all([
    Repository.find(activeRepositoryQuery)
      .select('name status stats languages lastIndexedAt createdAt github.fullName source')
      .lean(),
    Repository.countDocuments(activeRepositoryQuery),
    Repository.aggregate([
      { $match: activeRepositoryQuery },
      {
        $group: {
          _id: null,
          files: { $sum: { $ifNull: ['$stats.fileCount', 0] } },
          chunks: { $sum: { $ifNull: ['$stats.chunkCount', 0] } },
          lines: { $sum: { $ifNull: ['$stats.totalLines', 0] } },
          bytes: { $sum: { $ifNull: ['$stats.totalBytes', 0] } }
        }
      }
    ]),
    Conversation.countDocuments({ user: owner }),
    Conversation.countDocuments({ user: owner, createdAt: inRange }),
    Conversation.countDocuments({ user: owner, createdAt: inPrevious }),
    TestPlan.countDocuments({ user: owner }),
    TestPlan.countDocuments({ user: owner, createdAt: inRange }),
    TestPlan.countDocuments({ user: owner, createdAt: inPrevious }),
    ArchitectureReport.countDocuments({ user: owner }),
    ArchitectureReport.countDocuments({ user: owner, createdAt: inRange }),
    ArchitectureReport.countDocuments({ user: owner, createdAt: inPrevious }),
    Repository.countDocuments({ ...activeRepositoryQuery, lastIndexedAt: inRange }),
    Repository.countDocuments({ ...activeRepositoryQuery, lastIndexedAt: inPrevious }),
    RepositoryFile.find({ ...ownedFilesQuery, createdAt: inRange }).select('createdAt').lean(),
    ActivityEvent.find({ user: owner, createdAt: inRange })
      .sort({ createdAt: -1, _id: -1 })
      .select('createdAt category status type repositoryName')
      .lean(),
    ActivityEvent.countDocuments({ user: owner, createdAt: inRange }),
    ActivityEvent.countDocuments({ user: owner, createdAt: inPrevious }),
    RepositoryFile.aggregate([
      { $match: ownedFilesQuery },
      {
        $project: {
          dependencyCount: {
            $size: { $ifNull: ['$resolvedImports', []] }
          }
        }
      },
      { $group: { _id: null, count: { $sum: '$dependencyCount' } } }
    ]),
    Repository.countDocuments({ ...activeRepositoryQuery, createdAt: inRange }),
    Repository.countDocuments({ ...activeRepositoryQuery, createdAt: inPrevious })
  ]);

  const { buckets } = buildBuckets(start, end);
  const languageMap = new Map();
  for (const repository of repositories) {
    for (const language of repository.stats?.languages || []) {
      const name = language.name || language.language || 'Unknown';
      languageMap.set(name, (languageMap.get(name) || 0) + (language.files || language.count || 0));
    }
  }

  const languages = [...languageMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  const repoSizes = repositories
    .filter((repository) => (repository.stats?.fileCount || 0) > 0)
    .sort((a, b) => (b.stats?.fileCount || 0) - (a.stats?.fileCount || 0))
    .slice(0, 8)
    .map((repository) => ({
      name: repository.name,
      files: repository.stats?.fileCount || 0,
      chunks: repository.stats?.chunkCount || 0,
      bytes: repository.stats?.totalBytes || 0
    }));

  const indexedDates = repositories
    .filter((repository) => repository.lastIndexedAt && new Date(repository.lastIndexedAt) >= start && new Date(repository.lastIndexedAt) <= end)
    .map((repository) => ({ date: repository.lastIndexedAt, value: 1 }))
    .concat(
      events
        .filter((event) => event.category === 'indexing' && event.status === 'success')
        .map((event) => ({ date: event.createdAt, value: 1 }))
    );

  const stats = fileStats[0] || {};
  const metrics = [
    { key: 'repositories', label: 'Total repositories', value: totalRepositories, trend: trend(reposCurrent, reposPrevious) },
    {
      key: 'indexed',
      label: 'Indexed repositories',
      value: repositories.filter((repository) => repository.status === 'ready').length,
      trend: trend(indexedCurrent, indexedPrevious)
    },
    { key: 'files', label: 'Indexed files', value: stats.files || 0, trend: null },
    { key: 'chunks', label: 'Code chunks', value: stats.chunks || 0, trend: null },
    { key: 'languages', label: 'Languages', value: languageMap.size, trend: null },
    { key: 'conversations', label: 'AI conversations', value: conversationsTotal, trend: trend(conversationsCurrent, conversationsPrevious) },
    { key: 'testPlans', label: 'Test plans', value: testPlansTotal, trend: trend(testPlansCurrent, testPlansPrevious) },
    { key: 'architecture', label: 'Architecture reports', value: reportsTotal, trend: trend(reportsCurrent, reportsPrevious) },
    { key: 'dependencies', label: 'Dependency records', value: dependencyAgg[0]?.count || 0, trend: null },
    { key: 'activity', label: 'Workspace events', value: eventsCurrent, trend: trend(eventsCurrent, eventsPrevious) }
  ];

  return {
    period: { from: start.toISOString(), to: end.toISOString(), days: Math.max(1, Math.round((end - start) / DAY_MS)) },
    metrics,
    charts: {
      indexingActivity: seriesFromDates(indexedDates, buckets),
      filesOverTime: seriesFromDates(filesInRange.map((file) => file.createdAt), buckets),
      languageDistribution: languages,
      repositorySizes: repoSizes,
      conversationActivity: seriesFromDates(
        (await Conversation.find({ user: owner, createdAt: inRange }).select('createdAt').lean()).map((item) => item.createdAt),
        buckets
      ),
      testActivity: seriesFromDates(
        (await TestPlan.find({ user: owner, createdAt: inRange }).select('createdAt').lean()).map((item) => item.createdAt),
        buckets
      ),
      architectureActivity: seriesFromDates(
        (await ArchitectureReport.find({ user: owner, createdAt: inRange }).select('createdAt').lean()).map((item) => item.createdAt),
        buckets
      ),
      usageTrends: stackedSeries(events, buckets)
    },
    recentActivity: events
      .slice(0, 6)
      .map((event) => ({
        id: String(event._id),
        category: event.category,
        type: event.type,
        status: event.status,
        repositoryName: event.repositoryName || '',
        createdAt: event.createdAt
      }))
  };
}

module.exports = { getWorkspaceAnalytics, buildBuckets };
