import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  Layers3,
  MessageSquare,
  RefreshCw
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import { ActivityAreaChart } from '../components/charts/Charts';
import { repositoryService } from '../services/repositoryService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDateTime, formatRelativeTime, getErrorMessage } from '../utils/format';

const TYPE_META = {
  repository: { icon: FolderGit2, label: 'Repository' },
  indexed: { icon: Layers3, label: 'Index' },
  conversation: { icon: MessageSquare, label: 'Conversation' }
};

export default function ActivityPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  useDocumentTitle('Activity');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await repositoryService.list({ limit: 100 });
      setData(result);
      setError('');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load activity'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activity = data?.activity || [];
  const filtered = useMemo(
    () => (filter === 'all' ? activity : activity.filter((item) => item.type === filter)),
    [activity, filter]
  );

  const counts = useMemo(() => {
    const result = { repository: 0, indexed: 0, conversation: 0 };
    for (const item of activity) {
      if (result[item.type] !== undefined) result[item.type] += 1;
    }
    return result;
  }, [activity]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Workspace"
        title="Activity"
        description="A chronological record of repository imports, completed indexes and AI conversations."
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
            Refresh
          </Button>
        }
      />

      {error ? <div className="inline-alert danger">{error}</div> : null}

      <div className="dash-metrics">
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Total events</span>
            <span className="metric-icon">
              <Activity size={15} />
            </span>
          </div>
          <strong className="metric-value">{activity.length}</strong>
          <span className="metric-hint">Across all repositories</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Repositories</span>
            <span className="metric-icon">
              <FolderGit2 size={15} />
            </span>
          </div>
          <strong className="metric-value">{counts.repository}</strong>
          <span className="metric-hint">Created or imported</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Completed indexes</span>
            <span className="metric-icon">
              <CheckCircle2 size={15} />
            </span>
          </div>
          <strong className="metric-value">{counts.indexed}</strong>
          <span className="metric-hint">Ready for AI retrieval</span>
        </div>
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-card-label">Conversations</span>
            <span className="metric-icon">
              <MessageSquare size={15} />
            </span>
          </div>
          <strong className="metric-value">{counts.conversation}</strong>
          <span className="metric-hint">Grounded Q&amp;A sessions</span>
        </div>
      </div>

      <div className="dash-panel">
        <div className="dash-panel-head">
          <div>
            <h2>Last 7 days</h2>
            <p>Event volume derived from real workspace timestamps.</p>
          </div>
        </div>
        <div className="dash-panel-body">
          <ActivityAreaChart activity={activity} />
        </div>
      </div>

      <div className="dash-panel">
        <div className="dash-panel-head">
          <div>
            <h2>Timeline</h2>
            <p>{filtered.length} events shown.</p>
          </div>
          <div className="chip-row">
            {[
              { id: 'all', label: 'All' },
              { id: 'repository', label: 'Repositories' },
              { id: 'indexed', label: 'Indexes' },
              { id: 'conversation', label: 'Conversations' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                className={`badge ${filter === item.id ? 'badge-accent' : 'badge-neutral'}`}
                onClick={() => setFilter(item.id)}
                style={{ cursor: 'pointer' }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="panel-loading" style={{ padding: '0 18px 18px' }}>Loading activity…</p>
        ) : filtered.length ? (
          <div className="activity-page-list">
            {filtered.map((item) => {
              const meta = TYPE_META[item.type] || TYPE_META.repository;
              const Icon = meta.icon;
              return (
                <Link
                  key={item.id}
                  to={
                    item.conversationId
                      ? `/repositories/${item.repositoryId}/chat?conversation=${item.conversationId}`
                      : `/repositories/${item.repositoryId}`
                  }
                  className="activity-page-row"
                >
                  <span className="timeline-dot">
                    <Icon size={13} />
                  </span>
                  <span className="timeline-text">
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                  </span>
                  <Badge tone="neutral">{meta.label}</Badge>
                  <time style={{ fontSize: 11, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                    {formatDateTime(item.at)}
                  </time>
                  <ArrowRight size={14} />
                </Link>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '0 18px 18px' }}>
            <EmptyState
              icon={Activity}
              title="No activity yet"
              description="Add a repository or start an AI conversation to populate the timeline."
              action={
                <Link to="/repositories/new" className="btn btn-primary btn-sm">
                  Add repository
                </Link>
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
