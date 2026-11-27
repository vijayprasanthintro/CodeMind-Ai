import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Boxes,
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
  Settings,
  Sparkles,
  UploadCloud
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Skeleton';
import {
  ActivityAreaChart,
  LanguageBarChart,
  RepositoryStatusChart,
  RepositoryStatusLegend
} from '../components/charts/Charts';
import { useAuth } from '../context/AuthContext';
import { repositoryService } from '../services/repositoryService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePolling } from '../hooks/usePolling';
import { INDEX_ACTIVE_STATUSES, STATUS_META } from '../utils/constants';
import { formatNumber, formatRelativeTime, getErrorMessage } from '../utils/format';
import { useToast } from '../context/ToastContext';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const ACTIVITY_ICONS = {
  repository: FolderGit2,
  indexed: Layers3,
  conversation: MessageSquare
};

export default function Dashboard() {
  const { user, aiConfigured, githubConnected } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const activeIndexing = useMemo(
    () => (data?.repositories || []).some((repository) => INDEX_ACTIVE_STATUSES.includes(repository.status)),
    [data]
  );

  usePolling(() => load(true), 3500, activeIndexing);

  const summary = data?.summary || {
    repositories: 0,
    indexedFiles: 0,
    codeChunks: 0,
    readyRepositories: 0,
    totalLines: 0,
    conversations: 0
  };

  const repositories = data?.repositories || [];
  const activity = data?.activity || [];
  const recentConversations = data?.recentConversations || [];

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
      <div className="dash-hero">
        <div className="dash-hero-text">
          <span className="eyebrow">Workspace overview</span>
          <h1>
            {greeting()}, {user?.name?.split(' ')[0] || 'engineer'}
          </h1>
          <p>
            {summary.repositories
              ? `${summary.readyRepositories} of ${summary.repositories} repositories are fully indexed. Track architecture, dependencies and AI answers from one place.`
              : 'Import a repository to build an index, generate architecture diagrams and ask grounded questions.'}
          </p>
        </div>
        <div className="dash-hero-actions">
          <Link to="/repositories" className="btn btn-secondary">
            <FolderGit2 size={15} />
            All repositories
          </Link>
          <Link to="/repositories/new" className="btn btn-primary">
            <Plus size={16} />
            Import repository
          </Link>
        </div>
      </div>

      <div className="dash-metrics">
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Repositories</span>
            <span className="metric-icon">
              <FolderGit2 size={15} />
            </span>
          </div>
          <strong className="metric-value">{loading ? '—' : formatNumber(summary.repositories)}</strong>
          <span className="metric-hint">{summary.readyRepositories} ready · {languageCount} languages</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Indexed files</span>
            <span className="metric-icon">
              <FileCode2 size={15} />
            </span>
          </div>
          <strong className="metric-value">{loading ? '—' : formatNumber(summary.indexedFiles)}</strong>
          <span className="metric-hint">{formatNumber(summary.totalLines)} lines parsed</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Code chunks</span>
            <span className="metric-icon">
              <Layers3 size={15} />
            </span>
          </div>
          <strong className="metric-value">{loading ? '—' : formatNumber(summary.codeChunks)}</strong>
          <span className="metric-hint">Embedded for semantic retrieval</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">AI conversations</span>
            <span className="metric-icon">
              <MessageSquare size={15} />
            </span>
          </div>
          <strong className="metric-value">{loading ? '—' : formatNumber(summary.conversations)}</strong>
          <span className="metric-hint">{aiConfigured ? 'Grounded with citations' : 'AI not configured'}</span>
        </div>
      </div>

      {!aiConfigured ? (
        <div className="setup-banner">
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
