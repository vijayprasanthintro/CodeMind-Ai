import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  BrainCircuit,
  CheckCircle2,
  CircleAlert,
  Code2,
  FileCode2,
  FolderGit2,
  Github,
  Layers3,
  MessageSquare,
  Network,
  Plus,
  RefreshCw,
  Server,
  Settings,
  Sparkles,
  UploadCloud,
  Users
} from 'lucide-react';
import { CountUp, FadeItem, GlowOrb, GradientMesh, Magnetic, Reveal, Stagger } from '../motion/MotionSystem';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import IndexingProgress from '../components/ui/IndexingProgress';
import {
  ActivityAreaChart,
  AnalyticsAreaChart,
  AnalyticsBarChart,
  AnalyticsLanguageChart,
  AnalyticsRepositorySizeChart,
  AnalyticsUsageTrendChart,
  LanguageBarChart,
  RepositoryStatusChart,
  RepositoryStatusLegend
} from '../components/charts/Charts';
import { useAuth } from '../context/AuthContext';
import { adminService } from '../services/adminService';
import { analyticsService } from '../services/analyticsService';
import { dashboardService } from '../services/dashboardService';
import { repositoryService } from '../services/repositoryService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePolling } from '../hooks/usePolling';
import { INDEX_ACTIVE_STATUSES, STATUS_META } from '../utils/constants';
import { formatDate, formatNumber, formatRelativeTime, getErrorMessage } from '../utils/format';
import { useToast } from '../context/ToastContext';
import '../styles/analytics.css';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatUptime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

const ACTIVITY_ICONS = {
  repository: FolderGit2,
  indexed: Layers3,
  conversation: MessageSquare
};

const ANALYTICS_RANGES = [7, 30, 90, 365];

function trendLabel(trend) {
  if (!trend) return null;
  if (trend.direction === 'new') return 'New in period';
  if (trend.direction === 'flat' || trend.percent === 0) return 'No change';
  return `${trend.percent > 0 ? '+' : ''}${trend.percent}% vs previous`;
}

function AnalyticsPanel({ title, description, icon: Icon, wide = false, children }) {
  return (
    <Reveal className={`analytics-panel aurora-analytics-panel${wide ? ' analytics-panel-wide' : ''}`}>
      <div className="analytics-panel-head">
        <div className="analytics-panel-title">
          {Icon ? (
            <span className="analytics-panel-icon">
              <Icon size={15} />
            </span>
          ) : null}
          <div>
            <h3>{title}</h3>
            {description ? <p>{description}</p> : null}
          </div>
        </div>
      </div>
      <div className="analytics-panel-body">{children}</div>
    </Reveal>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="analytics-grid" aria-busy="true" aria-label="Loading workspace analytics">
      {Array.from({ length: 8 }).map((_, index) => (
        <div className="analytics-panel analytics-skeleton" key={index}>
          <div className="analytics-skeleton-head">
            <Skeleton width="54%" height={14} />
            <Skeleton width={26} height={26} circle />
          </div>
          <Skeleton width="100%" height={178} className="analytics-skeleton-chart" />
          <Skeleton width="66%" height={11} />
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { user, aiConfigured, githubConnected } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState('');
  const [rangeDays, setRangeDays] = useState(30);
  const [analyticsReload, setAnalyticsReload] = useState(0);
  const [health, setHealth] = useState(null);
  const [platformSummary, setPlatformSummary] = useState(null);
  const wasIndexingRef = useRef(false);

  useDocumentTitle('Dashboard');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const result = await repositoryService.list({ limit: 100 });
      setData(result);
      setError('');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load your workspace'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;

    const loadAnalytics = async () => {
      setAnalyticsLoading(true);
      setAnalyticsError('');
      try {
        const result = await analyticsService.workspace({ days: rangeDays });
        if (active) setAnalytics(result || null);
      } catch (requestError) {
        if (!active) return;
        setAnalytics(null);
        setAnalyticsError(getErrorMessage(requestError, 'Could not load workspace analytics'));
      } finally {
        if (active) setAnalyticsLoading(false);
      }
    };

    loadAnalytics();
    return () => {
      active = false;
    };
  }, [rangeDays, analyticsReload]);

  useEffect(() => {
    let active = true;
    const loadWorkspaceFacts = async () => {
      try {
        const result = await dashboardService.health();
        if (active) setHealth(result || null);
      } catch (error) {
        if (active) setHealth(null);
      }
      if (user?.role === 'admin') {
        try {
          const result = await adminService.summary();
          if (active) setPlatformSummary(result || null);
        } catch (error) {
          if (active) setPlatformSummary(null);
        }
      }
    };
    loadWorkspaceFacts();
    return () => {
      active = false;
    };
  }, [user?.role]);

  const activeIndexing = useMemo(
    () => (data?.repositories || []).some((repository) => INDEX_ACTIVE_STATUSES.includes(repository.status)),
    [data]
  );

  usePolling(() => load(true), 3500, activeIndexing);

  useEffect(() => {
    if (wasIndexingRef.current && !activeIndexing) setAnalyticsReload((value) => value + 1);
    wasIndexingRef.current = activeIndexing;
  }, [activeIndexing]);

  const summary = data?.summary || {
    repositories: 0,
    indexedFiles: 0,
    codeChunks: 0,
    readyRepositories: 0,
    totalLines: 0,
    conversations: 0
  };

  const repositories = data?.repositories || [];
  const indexingTarget = useMemo(
    () =>
      repositories.find((repository) => INDEX_ACTIVE_STATUSES.includes(repository.status)) ||
      repositories.find((repository) => repository.status === 'failed') ||
      repositories.find((repository) => repository.status === 'ready'),
    [repositories]
  );
  const activity = data?.activity || [];
  const recentConversations = data?.recentConversations || [];
  const analyticsCharts = analytics?.charts || {};
  const analyticsPeriod = analytics?.period;
  const periodLabel = analyticsPeriod
    ? `${formatDate(analyticsPeriod.from, { hour: '2-digit', minute: '2-digit' })} – ${formatDate(
        analyticsPeriod.to,
        { hour: '2-digit', minute: '2-digit' }
      )} · ${analyticsPeriod.days} days`
    : analyticsLoading
      ? 'Loading the reporting period…'
      : 'Period unavailable';

  const insights = useMemo(() => {
    const items = [];
    const failed = repositories.filter((repository) => repository.status === 'failed');
    const indexing = repositories.filter((repository) => INDEX_ACTIVE_STATUSES.includes(repository.status));
    const ready = repositories.filter((repository) => repository.status === 'ready');

    if (failed.length) {
      items.push({
        tone: 'danger',
        icon: CircleAlert,
        title: `${failed.length} repositor${failed.length === 1 ? 'y' : 'ies'} failed to index`,
        detail: `Open ${failed[0].name} to review the error and retry the import.`
      });
    }
    if (indexing.length) {
      items.push({
        tone: 'warning',
        icon: Activity,
        title: `${indexing.length} repositor${indexing.length === 1 ? 'y' : 'ies'} indexing`,
        detail: 'Metrics and AI answers update automatically as chunks are embedded.'
      });
    }
    if (!aiConfigured) {
      items.push({
        tone: 'warning',
        icon: Sparkles,
        title: 'Grounded AI chat is not configured',
        detail: 'Add an OpenAI-compatible key in Settings to enable cited answers.'
      });
    } else if (ready.length) {
      items.push({
        tone: 'success',
        icon: CheckCircle2,
        title: 'AI retrieval is ready',
        detail: `Ask questions across ${ready.length} indexed repositor${ready.length === 1 ? 'y' : 'ies'}.`
      });
    }

    const largest = [...repositories].sort(
      (a, b) => (b.stats?.totalLines || 0) - (a.stats?.totalLines || 0)
    )[0];
    if (largest?.stats?.totalLines) {
      items.push({
        tone: 'neutral',
        icon: Code2,
        title: `Largest codebase: ${largest.name}`,
        detail: `${formatNumber(largest.stats.totalLines)} lines across ${formatNumber(
          largest.stats.fileCount || 0
        )} files.`
      });
    }

    const privateRepos = repositories.filter((repository) => repository.github?.isPrivate);
    if (privateRepos.length) {
      items.push({
        tone: 'neutral',
        icon: Github,
        title: `${privateRepos.length} private GitHub import${privateRepos.length === 1 ? '' : 's'}`,
        detail: 'Tokens stay encrypted server-side and are never exposed to the browser.'
      });
    }

    return items.slice(0, 4);
  }, [repositories, aiConfigured]);

  const firstReady = repositories.find((repository) => repository.status === 'ready');
  const languageCount = useMemo(() => {
    const names = new Set();
    for (const repository of repositories) {
      for (const language of repository.stats?.languages || []) {
        if (language.language) names.add(language.language);
      }
    }
    return names.size;
  }, [repositories]);

  const handleDelete = async (repository) => {
    if (!window.confirm(`Delete "${repository.name}" and its index? This cannot be undone.`)) return;
    try {
      await repositoryService.remove(repository._id);
      toast.success('Repository deleted', `${repository.name} and its index were removed.`);
      load(true);
    } catch (requestError) {
      toast.error('Could not delete repository', getErrorMessage(requestError));
    }
  };

  return (
    <div className="page dashboard-page">
      <section className="dash-hero animated-surface aurora-hero aurora-dash-hero">
        <GradientMesh />
        <GlowOrb className="aurora-dash-orb" size={140} />
        <Reveal className="dash-hero-text">
          <span className="eyebrow aurora-kicker">Workspace overview</span>
          <h1>
            {greeting()}, <span className="aurora-gradient-text">{user?.name?.split(' ')[0] || 'engineer'}</span>
          </h1>
          <p>
            {summary.repositories
              ? `${summary.readyRepositories} of ${summary.repositories} repositories are fully indexed. Track architecture, dependencies and AI answers from one place.`
              : 'Import a repository to build an index, generate architecture diagrams and ask grounded questions.'}
          </p>
        </Reveal>
        <Reveal className="dash-hero-actions" delay={0.1}>
          <Link to="/repositories" className="btn btn-secondary">
            <FolderGit2 size={15} />
            All repositories
          </Link>
          <Magnetic>
            <Link to="/repositories/new" className="btn btn-primary">
              <Plus size={16} />
              Import repository
            </Link>
          </Magnetic>
        </Reveal>
      </section>

      <Stagger className="dash-metrics premium-metrics aurora-stats-grid" gap={0.08}>
        <FadeItem className="metric-card aurora-stat">
          <div className="metric-card-top">
            <span className="metric-card-label">Total repositories</span>
            <span className="metric-icon">
              <FolderGit2 size={15} />
            </span>
          </div>
          <strong className="metric-value"><CountUp value={loading ? '—' : formatNumber(summary.repositories)} /></strong>
          <span className="metric-hint">{languageCount} languages indexed</span>
        </FadeItem>
        <FadeItem className="metric-card aurora-stat">
          <div className="metric-card-top">
            <span className="metric-card-label">Active projects</span>
            <span className="metric-icon">
              <Layers3 size={15} />
            </span>
          </div>
          <strong className="metric-value"><CountUp value={loading ? '—' : formatNumber(summary.readyRepositories)} /></strong>
          <span className="metric-hint">Ready for grounded AI answers</span>
        </FadeItem>
        <FadeItem className="metric-card aurora-stat">
          <div className="metric-card-top">
            <span className="metric-card-label">System uptime</span>
            <span className="metric-icon">
              <Server size={15} />
            </span>
          </div>
          <strong className="metric-value">{health ? formatUptime(health.uptimeSeconds) : '—'}</strong>
          <span className="metric-hint">{health?.status === 'ok' ? 'API running normally' : 'Health check unavailable'}</span>
        </FadeItem>
        <FadeItem className="metric-card aurora-stat">
          <div className="metric-card-top">
            <span className="metric-card-label">Total users</span>
            <span className="metric-icon">
              <Users size={15} />
            </span>
          </div>
          <strong className="metric-value">
            <CountUp value={platformSummary ? formatNumber(platformSummary.users?.total || 0) : '—'} />
          </strong>
          <span className="metric-hint">
            {user?.role === 'admin' ? `${platformSummary?.users?.active || 0} active accounts` : 'Administrator metric'}
          </span>
        </FadeItem>
      </Stagger>

      {indexingTarget ? (
        <section className="dash-panel premium-indexing aurora-indexing-panel" aria-labelledby="indexing-heading">
          <div className="dash-panel-head">
            <div>
              <h2 id="indexing-heading">Repository indexing</h2>
              <p>Live progress for {indexingTarget.name}.</p>
            </div>
            <Badge tone={activeIndexing ? 'warning' : indexingTarget.status === 'failed' ? 'danger' : 'success'} dot>
              {indexingTarget.status === 'failed'
                ? 'Needs attention'
                : activeIndexing
                  ? 'Indexing'
                  : 'Up to date'}
            </Badge>
          </div>
          <div className="dash-panel-body">
            <IndexingProgress data={indexingTarget} />
          </div>
        </section>
      ) : null}

      <section className="analytics-section aurora-section" aria-labelledby="analytics-heading">
        <Reveal className="analytics-head">
          <div>
            <span className="eyebrow aurora-kicker">Workspace analytics</span>
            <h2 id="analytics-heading">Activity and usage</h2>
            <p>Measured from real workspace events — no sample data.</p>
          </div>
          <div className="analytics-controls">
            <div className="analytics-range" role="group" aria-label="Analytics date range">
              {ANALYTICS_RANGES.map((days) => (
                <button
                  key={days}
                  type="button"
                  aria-pressed={rangeDays === days}
                  onClick={() => setRangeDays(days)}
                >
                  {days} days
                </button>
              ))}
            </div>
            <button
              type="button"
              className="analytics-refresh"
              onClick={() => setAnalyticsReload((value) => value + 1)}
              disabled={analyticsLoading}
              aria-label="Refresh analytics"
              title="Refresh analytics"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </Reveal>

        <div className="analytics-period">
          <CalendarDays size={14} />
          <span>
            Period: <strong>{periodLabel}</strong>
          </span>
        </div>

        {analyticsError ? (
          <div className="inline-alert danger analytics-alert" role="alert">
            <span>{analyticsError}</span>
            <button type="button" className="analytics-retry" onClick={() => setAnalyticsReload((value) => value + 1)}>
              Retry
            </button>
          </div>
        ) : null}

        {analyticsLoading ? (
          <AnalyticsSkeleton />
        ) : analytics ? (
          <>
            {analytics.metrics?.length ? (
              <div className="analytics-metrics">
                {analytics.metrics.map((metric) => {
                  const label = trendLabel(metric.trend);
                  const direction = metric.trend?.direction || 'flat';
                  return (
                    <div className="analytics-metric" key={metric.key}>
                      <span className="analytics-metric-label">{metric.label}</span>
                      <strong><CountUp value={formatNumber(metric.value)} /></strong>
                      {label ? (
                        <span className={`analytics-trend ${direction}`}>
                          {direction === 'up' ? <ArrowUpRight size={12} /> : null}
                          {direction === 'down' ? <ArrowDownRight size={12} /> : null}
                          {label}
                        </span>
                      ) : (
                        <span className="analytics-trend flat">No prior period data</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="analytics-grid">
              <AnalyticsPanel
                title="Indexing activity"
                description="Indexed repositories and successful runs."
                icon={Layers3}
              >
                <AnalyticsAreaChart
                  data={analyticsCharts.indexingActivity}
                  label="Indexing runs"
                  suffix=" runs"
                  emptyMessage="No indexing activity recorded in this period."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Files indexed over time"
                description="Repository files added during the period."
                icon={FileCode2}
              >
                <AnalyticsAreaChart
                  data={analyticsCharts.filesOverTime}
                  label="Files indexed"
                  suffix=" files"
                  emptyMessage="No files were indexed in this period."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Language distribution"
                description="Indexed files grouped by language."
                icon={Code2}
              >
                <AnalyticsLanguageChart
                  data={analyticsCharts.languageDistribution}
                  emptyMessage="No language data is available in this workspace."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Repository sizes"
                description="Largest indexes by files and chunks."
                icon={Boxes}
              >
                <AnalyticsRepositorySizeChart
                  data={analyticsCharts.repositorySizes}
                  emptyMessage="No indexed repositories with files are available."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Conversation activity"
                description="AI conversations started in the period."
                icon={MessageSquare}
              >
                <AnalyticsBarChart
                  data={analyticsCharts.conversationActivity}
                  label="Conversations"
                  suffix=" conversations"
                  emptyMessage="No conversations started in this period."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Test-plan activity"
                description="Test plans generated in the period."
                icon={CheckCircle2}
              >
                <AnalyticsBarChart
                  data={analyticsCharts.testActivity}
                  label="Test plans"
                  suffix=" plans"
                  emptyMessage="No test plans were created in this period."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Architecture-report activity"
                description="Architecture reports generated in the period."
                icon={Network}
              >
                <AnalyticsBarChart
                  data={analyticsCharts.architectureActivity}
                  label="Reports"
                  suffix=" reports"
                  emptyMessage="No architecture reports were generated in this period."
                />
              </AnalyticsPanel>

              <AnalyticsPanel
                title="Usage trends by category"
                description="Workspace events grouped by category."
                icon={Activity}
                wide
              >
                <AnalyticsUsageTrendChart
                  data={analyticsCharts.usageTrends}
                  emptyMessage="No workspace events were recorded in this period."
                />
              </AnalyticsPanel>
            </div>
          </>
        ) : (
          !analyticsError ? <p className="analytics-unavailable">Analytics are unavailable for this range.</p> : null
        )}
      </section>

      {!aiConfigured ? (
        <div className="setup-banner aurora-setup-banner">
          <span className="setup-banner-icon">
            <Sparkles size={18} />
          </span>
          <div className="setup-banner-text">
            <strong>Connect an AI provider to unlock grounded chat</strong>
            <p>
              Indexing, architecture diagrams and impact analysis already work. Add an OpenAI-compatible API key to
              enable RAG answers with citations.
            </p>
          </div>
          <Link to="/settings" className="btn btn-primary btn-sm">
            Configure AI
            <ArrowRight size={15} />
          </Link>
        </div>
      ) : null}

      {error ? <div className="inline-alert danger">{error}</div> : null}

      <div className="dash-grid">
        <section className="dash-main">
          <div className="dash-chart-row">
            <div className="dash-panel">
              <div className="dash-panel-head">
                <div>
                  <h2>Indexing status</h2>
                  <p>Live distribution across your workspace.</p>
                </div>
                <Badge tone={activeIndexing ? 'warning' : 'neutral'} dot={activeIndexing}>
                  {activeIndexing ? 'Working' : 'Idle'}
                </Badge>
              </div>
              <div className="dash-panel-body">
                <RepositoryStatusChart repositories={repositories} />
                <RepositoryStatusLegend repositories={repositories} />
              </div>
            </div>

            <div className="dash-panel">
              <div className="dash-panel-head">
                <div>
                  <h2>Language footprint</h2>
                  <p>Lines of code by language across all repositories.</p>
                </div>
              </div>
              <div className="dash-panel-body">
                <LanguageBarChart repositories={repositories} />
              </div>
            </div>
          </div>

          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>Repositories</h2>
                <p>Recent codebases and their index health.</p>
              </div>
              <Link to="/repositories" className="link-arrow">
                View all <ArrowRight size={14} />
              </Link>
            </div>

            {loading ? (
              <div style={{ padding: '0 18px 18px' }}>
                <SkeletonCard lines={3} />
              </div>
            ) : repositories.length ? (
              <div className="dash-repo-list">
                {repositories.slice(0, 6).map((repository) => {
                  const status = STATUS_META[repository.status] || STATUS_META.pending;
                  const primaryLanguage = repository.stats?.languages?.[0]?.language;
                  return (
                    <Link key={repository._id} to={`/repositories/${repository._id}`} className="dash-repo">
                      <span className="dash-repo-icon">
                        {repository.source === 'github' ? <Github size={15} /> : <FolderGit2 size={15} />}
                      </span>
                      <span className="dash-repo-text">
                        <strong>{repository.name}</strong>
                        <span>
                          {repository.description ||
                            `${formatNumber(repository.stats?.fileCount || 0)} files · ${formatNumber(
                              repository.stats?.totalLines || 0
                            )} lines`}
                        </span>
                      </span>
                      <span className="dash-repo-meta">
                        {primaryLanguage ? <span>{primaryLanguage}</span> : null}
                        <span>{formatRelativeTime(repository.updatedAt)}</span>
                      </span>
                      <Badge tone={status.tone} dot>
                        {status.label}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '0 18px 18px' }}>
                <EmptyState
                  icon={UploadCloud}
                  title="No repositories yet"
                  description="Upload a ZIP archive or import a GitHub repository to build your first index."
                  action={
                    <Link to="/repositories/new" className="btn btn-primary btn-sm">
                      <Plus size={15} />
                      Add your first repository
                    </Link>
                  }
                />
              </div>
            )}
          </div>

          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>Recent conversations</h2>
                <p>Continue a grounded investigation.</p>
              </div>
              <Link to="/conversations" className="link-arrow">
                All conversations <ArrowRight size={14} />
              </Link>
            </div>
            {recentConversations.length ? (
              <div className="conversation-list" style={{ padding: '0 18px 16px' }}>
                {recentConversations.slice(0, 4).map((conversation) => (
                  <Link
                    key={conversation._id}
                    to={`/repositories/${conversation.repository?._id || conversation.repository}/chat?conversation=${conversation._id}`}
                    className="conversation-row"
                  >
                    <span className="conversation-icon">
                      <MessageSquare size={15} />
                    </span>
                    <span className="conversation-text">
                      <strong>{conversation.title}</strong>
                      <span>
                        {conversation.repository?.name || 'Repository'} · {conversation.messageCount || 0} messages ·{' '}
                        {formatRelativeTime(conversation.lastMessageAt || conversation.updatedAt)}
                      </span>
                    </span>
                    <ArrowRight size={15} />
                  </Link>
                ))}
              </div>
            ) : (
              <div style={{ padding: '0 18px 18px' }}>
                <div className="subtle-panel">
                  <MessageSquare size={16} />
                  <span>No conversations yet. Open a repository and ask your first grounded question.</span>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="dash-side">
          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>AI insights</h2>
                <p>Signals derived from your real index.</p>
              </div>
              <BrainCircuit size={16} style={{ color: 'var(--text-dim)' }} />
            </div>
            {insights.length ? (
              <div className="insight-list">
                {insights.map((insight) => (
                  <div key={insight.title} className="insight-item">
                    <insight.icon size={15} />
                    <div>
                      <strong>{insight.title}</strong>
                      <span>{insight.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="side-empty" style={{ padding: '0 18px 16px' }}>
                Insights appear after your first repository is indexed.
              </p>
            )}
          </div>

          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>Activity</h2>
                <p>Last 7 days across the workspace.</p>
              </div>
            </div>
            <div className="dash-panel-body" style={{ paddingTop: 0 }}>
              <ActivityAreaChart activity={activity} />
            </div>
            {activity.length ? (
              <div className="timeline">
                {activity.slice(0, 6).map((item) => {
                  const Icon = ACTIVITY_ICONS[item.type] || Activity;
                  return (
                    <Link
                      key={item.id}
                      to={
                        item.conversationId
                          ? `/repositories/${item.repositoryId}/chat?conversation=${item.conversationId}`
                          : `/repositories/${item.repositoryId}`
                      }
                      className="timeline-item"
                    >
                      <span className="timeline-dot">
                        <Icon size={12} />
                      </span>
                      <span className="timeline-text">
                        <strong>{item.title}</strong>
                        <span>{item.description}</span>
                        <time>{formatRelativeTime(item.at)}</time>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>Quick actions</h2>
                <p>Jump into the most-used workflows.</p>
              </div>
            </div>
            <div className="quick-actions">
              <Link to="/repositories/new" className="quick-action">
                <Plus size={16} />
                <strong>Import repository</strong>
                <span>ZIP or GitHub</span>
              </Link>
              <Link to={firstReady ? `/repositories/${firstReady._id}/chat` : '/repositories'} className="quick-action">
                <MessageSquare size={16} />
                <strong>Ask the codebase</strong>
                <span>Grounded AI chat</span>
              </Link>
              <Link
                to={firstReady ? `/repositories/${firstReady._id}/architecture` : '/repositories'}
                className="quick-action"
              >
                <Network size={16} />
                <strong>Architecture map</strong>
                <span>Interactive diagrams</span>
              </Link>
              <Link to="/settings" className="quick-action">
                <Settings size={16} />
                <strong>Workspace settings</strong>
                <span>AI, GitHub, theme</span>
              </Link>
            </div>
          </div>

          <div className="dash-panel">
            <div className="dash-panel-head">
              <div>
                <h2>Workspace setup</h2>
                <p>Complete the essentials.</p>
              </div>
            </div>
            <div className="setup-list" style={{ padding: '0 18px 16px' }}>
              <Link to="/repositories/new" className={`setup-item ${repositories.length ? 'done' : ''}`}>
                <span className="setup-check">{repositories.length ? '✓' : '1'}</span>
                <span>
                  <strong>Add a repository</strong>
                  <span>ZIP or GitHub import</span>
                </span>
              </Link>
              <Link to="/settings" className={`setup-item ${aiConfigured ? 'done' : ''}`}>
                <span className="setup-check">{aiConfigured ? '✓' : '2'}</span>
                <span>
                  <strong>Connect AI</strong>
                  <span>OpenAI-compatible provider</span>
                </span>
              </Link>
              <Link to="/github" className={`setup-item ${githubConnected ? 'done' : ''}`}>
                <span className="setup-check">{githubConnected ? '✓' : '3'}</span>
                <span>
                  <strong>Connect GitHub</strong>
                  <span>Private repository import</span>
                </span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
