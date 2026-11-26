import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Boxes,
  FileCode2,
  FolderGit2,
  Layers3,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  UploadCloud
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import RepositoryCard from '../components/RepositoryCard';
import EmptyState from '../components/ui/EmptyState';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { SkeletonCard } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { repositoryService } from '../services/repositoryService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePolling } from '../hooks/usePolling';
import { INDEX_ACTIVE_STATUSES } from '../utils/constants';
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
      <PageHeader
        eyebrow="Workspace"
        title={`${greeting()}, ${user?.name?.split(' ')[0] || 'engineer'}`}
        description="Your indexed codebases, recent activity and AI workspace at a glance."
        actions={
          <>
            <Button variant="secondary" icon={Settings} onClick={() => (window.location.href = '/settings')}>
              Settings
            </Button>
            <Link to="/repositories/new" className="btn btn-primary">
              <Plus size={16} />
              Add repository
            </Link>
          </>
        }
      />

      {!aiConfigured ? (
        <div className="setup-banner">
          <span className="setup-banner-icon">
            <Sparkles size={20} />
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

      <div className="stats-grid">
        <StatCard
          icon={FolderGit2}
          label="Repositories"
          value={formatNumber(summary.repositories)}
          hint={`${summary.readyRepositories} fully indexed`}
          accent="indigo"
          loading={loading}
        />
        <StatCard
          icon={FileCode2}
          label="Indexed files"
          value={formatNumber(summary.indexedFiles)}
          hint={`${formatNumber(summary.totalLines)} lines parsed`}
          accent="violet"
          loading={loading}
        />
        <StatCard
          icon={Layers3}
          label="Code chunks"
          value={formatNumber(summary.codeChunks)}
          hint="Embedded for retrieval"
          accent="cyan"
          loading={loading}
        />
        <StatCard
          icon={MessageSquare}
          label="AI conversations"
          value={formatNumber(summary.conversations)}
          hint={aiConfigured ? 'Grounded with citations' : 'AI not configured'}
          accent="emerald"
          loading={loading}
        />
      </div>

      {error ? <div className="inline-alert danger">{error}</div> : null}

      <div className="dashboard-grid">
        <section className="dashboard-main">
          <div className="section-row">
            <div>
              <h2>Repositories</h2>
              <p>Recent codebases in this workspace.</p>
            </div>
            <Link to="/repositories" className="link-arrow">
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="repo-grid">
              <SkeletonCard lines={4} />
              <SkeletonCard lines={4} />
            </div>
          ) : repositories.length ? (
            <div className="repo-grid">
              {repositories.slice(0, 4).map((repository) => (
                <RepositoryCard
                  key={repository._id}
                  repository={repository}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          ) : (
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
          )}

          <div className="section-row section-row-spaced">
            <div>
              <h2>Recent conversations</h2>
              <p>Pick up where you left off.</p>
            </div>
            <Link to="/conversations" className="link-arrow">
              All conversations <ArrowRight size={14} />
            </Link>
          </div>

          {recentConversations.length ? (
            <div className="conversation-list">
              {recentConversations.map((conversation) => (
                <Link
                  key={conversation._id}
                  to={`/repositories/${conversation.repository?._id || conversation.repository}/chat?conversation=${conversation._id}`}
                  className="conversation-row"
                >
                  <span className="conversation-icon">
                    <MessageSquare size={16} />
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
            <div className="subtle-panel">
              <MessageSquare size={16} />
              <span>No conversations yet. Open a repository and ask your first grounded question.</span>
            </div>
          )}
        </section>

        <aside className="dashboard-side">
          <div className="side-card">
            <div className="side-card-head">
              <h3>
                <Activity size={16} /> Activity
              </h3>
            </div>
            {activity.length ? (
              <div className="activity-list">
                {activity.slice(0, 8).map((item) => {
                  const Icon = ACTIVITY_ICONS[item.type] || Activity;
                  return (
                    <Link
                      key={item.id}
                      to={
                        item.conversationId
                          ? `/repositories/${item.repositoryId}/chat?conversation=${item.conversationId}`
                          : `/repositories/${item.repositoryId}`
                      }
                      className="activity-item"
                    >
                      <span className={`activity-icon type-${item.type}`}>
                        <Icon size={14} />
                      </span>
                      <span className="activity-text">
                        <strong>{item.title}</strong>
                        <span>{item.description}</span>
                      </span>
                      <time>{formatRelativeTime(item.at)}</time>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="side-empty">Activity appears as you add and index repositories.</p>
            )}
          </div>

          <div className="side-card">
            <div className="side-card-head">
              <h3>
                <Boxes size={16} /> Workspace setup
              </h3>
            </div>
            <div className="setup-list">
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
              <Link to="/settings" className={`setup-item ${githubConnected ? 'done' : ''}`}>
                <span className="setup-check">{githubConnected ? '✓' : '3'}</span>
                <span>
                  <strong>Connect GitHub</strong>
                  <span>Private repository import</span>
                </span>
              </Link>
            </div>
          </div>

          <div className="side-card side-card-tip">
            <Badge tone="accent" dot>
              Pro tip
            </Badge>
            <p>
              Ask specific questions like “where is JWT verified?” instead of “explain everything”. Narrow questions
              retrieve better chunks and produce sharper citations.
            </p>
            <Link to="/repositories" className="link-arrow">
              Choose a repository <ArrowRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
