import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FlaskConical,
  FolderGit2,
  Github,
  KeyRound,
  Layers3,
  Network,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound
} from 'lucide-react';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { activityService } from '../services/activityService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelativeTime,
  getErrorMessage
} from '../utils/format';
import '../styles/activity.css';

const PAGE_SIZE = 20;
const DEFAULT_FILTERS = { category: 'all', status: 'all', days: 30, page: 1 };

const CATEGORIES = ['all', 'auth', 'repository', 'indexing', 'ai', 'testing', 'architecture', 'github', 'account', 'admin'];
const STATUSES = ['all', 'success', 'failed', 'info', 'warning'];
const DAY_RANGES = [7, 30, 90, 365];

const CATEGORY_META = {
  auth: { icon: KeyRound, label: 'Authentication' },
  repository: { icon: FolderGit2, label: 'Repository' },
  indexing: { icon: Layers3, label: 'Indexing' },
  ai: { icon: Sparkles, label: 'AI' },
  testing: { icon: FlaskConical, label: 'Testing' },
  architecture: { icon: Network, label: 'Architecture' },
  github: { icon: Github, label: 'GitHub' },
  account: { icon: UserRound, label: 'Account' },
  admin: { icon: ShieldCheck, label: 'Admin' }
};

const STATUS_TONES = {
  success: 'success',
  failed: 'danger',
  info: 'info',
  warning: 'warning'
};

const METADATA_LABELS = {
  branch: 'Branch',
  provider: 'Provider',
  model: 'Model',
  framework: 'Framework',
  source: 'Source',
  fileName: 'File',
  fileCount: 'Files',
  chunkCount: 'Chunks',
  durationMs: 'Duration',
  indexVersion: 'Index',
  role: 'Role',
  method: 'Method',
  status: 'Status'
};

function humanizeType(type) {
  return String(type || 'Event')
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatMetadataValue(key, value) {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (key === 'fileCount') return `${formatNumber(value)} files`;
  if (key === 'chunkCount') return `${formatNumber(value)} chunks`;
  if (key === 'durationMs') {
    return Number(value) >= 1000 ? `${(Number(value) / 1000).toFixed(1)}s` : `${formatNumber(value)} ms`;
  }
  if (key === 'indexVersion') return `v${value}`;
  return String(value);
}

function getMetadataChips(metadata) {
  if (!metadata || typeof metadata !== 'object') return [];
  return Object.entries(METADATA_LABELS).flatMap(([key, label]) => {
    const value = metadata[key];
    if (value === undefined || value === null || value === '') return [];
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return [];
    return [{ key, label, value: formatMetadataValue(key, value) }];
  });
}

export default function ActivityPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestRef = useRef(0);

  useDocumentTitle('Activity');

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return undefined;
    const timer = setTimeout(() => setSearch(trimmed), 300);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const load = useCallback(async () => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError('');

    const params = {
      page: filters.page,
      limit: PAGE_SIZE,
      category: filters.category,
      status: filters.status,
      days: filters.days,
      ...(search ? { search } : {})
    };

    try {
      const result = await activityService.list(params);
      if (requestRef.current !== requestId) return;
      setData(result);
    } catch (requestError) {
      if (requestRef.current !== requestId) return;
      setError(getErrorMessage(requestError, 'Could not load activity events.'));
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [filters, search]);

  useEffect(() => {
    load();
  }, [load]);

  const updateFilter = useCallback((name, value) => {
    setFilters((current) => ({ ...current, [name]: value, page: 1 }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setSearchInput('');
    setSearch('');
  }, []);

  const events = data?.events || [];
  const pagination = data?.pagination || { page: filters.page, limit: PAGE_SIZE, total: 0, pages: 1 };
  const summary = data?.summary || { total: 0, failures: 0, categories: {}, range: data?.range };
  const range = summary.range || data?.range || {};

  const topCategory = useMemo(() => {
    const entries = Object.entries(summary.categories || {});
    if (!entries.length) return null;
    entries.sort((first, second) => second[1] - first[1]);
    return { key: entries[0][0], count: entries[0][1] };
  }, [summary.categories]);

  const TopCategoryIcon = topCategory ? (CATEGORY_META[topCategory.key]?.icon || Activity) : Activity;
  const hasActiveFilters =
    filters.category !== 'all' ||
    filters.status !== 'all' ||
    filters.days !== DEFAULT_FILTERS.days ||
    Boolean(search);

  const firstVisible = pagination.total ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const lastVisible = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="page activity-page animated-surface">
      <AnimatedBackdrop variant="compact" />

      <div className="dash-hero animated-surface" style={{ marginBottom: 18 }}>
        <AnimatedBackdrop variant="hero" particle />
        <div className="dash-hero-text">
          <span className="eyebrow">Workspace</span>
          <h1>Activity</h1>
          <p>A live record of workspace events, backed by persisted activity history.</p>
        </div>
        <div className="dash-hero-actions">
          <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <section className="activity-summary" aria-label="Activity summary">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div className="activity-summary-card is-loading" key={index}>
              <Skeleton width="46%" height={12} />
              <Skeleton width="72%" height={27} />
              <Skeleton width="58%" height={10} />
            </div>
          ))
        ) : (
          <>
            <article className="activity-summary-card">
              <div className="activity-summary-top">
                <span className="activity-summary-label">Total events</span>
                <span className="activity-summary-icon">
                  <Activity size={15} />
                </span>
              </div>
              <strong className="activity-summary-value">{formatNumber(summary.total)}</strong>
              <span className="activity-summary-hint">
                {formatNumber(pagination.total)} in the current view
              </span>
            </article>

            <article className="activity-summary-card">
              <div className="activity-summary-top">
                <span className="activity-summary-label">Failures</span>
                <span className="activity-summary-icon is-danger">
                  <AlertTriangle size={15} />
                </span>
              </div>
              <strong className="activity-summary-value">{formatNumber(summary.failures)}</strong>
              <span className="activity-summary-hint">Failed events in range</span>
            </article>

            <article className="activity-summary-card">
              <div className="activity-summary-top">
                <span className="activity-summary-label">Top category</span>
                <span className="activity-summary-icon is-accent">
                  <TopCategoryIcon size={15} />
                </span>
              </div>
              <strong className="activity-summary-value">
                {topCategory ? CATEGORY_META[topCategory.key]?.label || humanizeType(topCategory.key) : '—'}
              </strong>
              <span className="activity-summary-hint">
                {topCategory ? `${formatNumber(topCategory.count)} events` : 'No events in range'}
              </span>
            </article>

            <article className="activity-summary-card">
              <div className="activity-summary-top">
                <span className="activity-summary-label">Range</span>
                <span className="activity-summary-icon is-muted">
                  <Clock3 size={15} />
                </span>
              </div>
              <strong className="activity-summary-value activity-summary-value--range">
                {range.from && range.to ? `${formatDate(range.from)} – ${formatDate(range.to)}` : '—'}
              </strong>
              <span className="activity-summary-hint">
                {range.from && range.to
                  ? `${formatDateTime(range.from)} → ${formatDateTime(range.to)}`
                  : 'No range reported'}
              </span>
            </article>
          </>
        )}
      </section>

      <section className="activity-panel" aria-labelledby="activity-timeline-title">
        <div className="activity-panel-head">
          <div>
            <h2 id="activity-timeline-title">Event timeline</h2>
            <p>
              {loading
                ? 'Loading activity…'
                : `${formatNumber(pagination.total)} event${pagination.total === 1 ? '' : 's'} in this view`}
            </p>
          </div>
          {hasActiveFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>

        <div className="activity-filters">
          <label className="activity-filter-field activity-filter-search" htmlFor="activity-search">
            <span>Search</span>
            <span className="activity-search-control">
              <Search size={15} aria-hidden="true" />
              <input
                id="activity-search"
                type="search"
                value={searchInput}
                placeholder="Search message, type or repository"
                onChange={(event) => {
                  setSearchInput(event.target.value);
                  setFilters((current) => ({ ...current, page: 1 }));
                }}
              />
            </span>
          </label>

          <label className="activity-filter-field" htmlFor="activity-category">
            <span>Category</span>
            <select
              id="activity-category"
              value={filters.category}
              onChange={(event) => updateFilter('category', event.target.value)}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category === 'all' ? 'All categories' : CATEGORY_META[category]?.label || humanizeType(category)}
                </option>
              ))}
            </select>
          </label>

          <label className="activity-filter-field" htmlFor="activity-status">
            <span>Status</span>
            <select
              id="activity-status"
              value={filters.status}
              onChange={(event) => updateFilter('status', event.target.value)}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'all' ? 'All statuses' : humanizeType(status)}
                </option>
              ))}
            </select>
          </label>

          <label className="activity-filter-field" htmlFor="activity-days">
            <span>Date range</span>
            <select
              id="activity-days"
              value={filters.days}
              onChange={(event) => updateFilter('days', Number(event.target.value))}
            >
              {DAY_RANGES.map((days) => (
                <option key={days} value={days}>
                  Last {days} days
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? (
          <div className="activity-error" role="alert">
            <span className="activity-error-icon">
              <AlertTriangle size={22} />
            </span>
            <div className="activity-error-copy">
              <h3>Activity could not be loaded</h3>
              <p>{error}</p>
            </div>
            <Button variant="secondary" icon={RefreshCw} onClick={load}>
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="activity-loading" role="status" aria-live="polite">
            <span className="sr-only">Loading activity…</span>
            <ol className="activity-timeline" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <li className="activity-event is-loading" key={index}>
                  <Skeleton circle width={34} height={34} />
                  <div className="activity-event-body">
                    <Skeleton width="52%" height={14} />
                    <Skeleton width="78%" height={11} />
                    <Skeleton width="38%" height={10} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : events.length ? (
          <>
            <ol className="activity-timeline">
              {events.map((event) => {
                const category = CATEGORY_META[event.category] || { icon: Activity, label: humanizeType(event.category) };
                const CategoryIcon = category.icon;
                const status = event.status || 'success';
                const createdAt = event.createdAt;
                const exactTime = formatDateTime(createdAt);
                const metadataChips = getMetadataChips(event.metadata);
                const repositoryId = event.repository?.id;
                const repositoryName = event.repository?.name || event.repositoryName;
                const userName = event.user?.name || event.user?.email || 'System';

                return (
                  <li
                    className="activity-event"
                    key={event._id}
                    data-category={event.category}
                    data-status={status}
                  >
                    <span className={`activity-event-icon activity-event-icon--${event.category || 'unknown'}`} aria-hidden="true">
                      <CategoryIcon size={16} />
                    </span>
                    <div className="activity-event-body">
                      <div className="activity-event-heading">
                        <div className="activity-event-heading-main">
                          <strong className="activity-event-title">
                            {event.message || humanizeType(event.type)}
                          </strong>
                          <Badge tone="neutral" className="activity-value-badge">
                            {event.category || 'unknown'}
                          </Badge>
                          <Badge tone={STATUS_TONES[status] || 'neutral'} dot className="activity-value-badge">
                            {status}
                          </Badge>
                        </div>
                        <time className="activity-event-time" dateTime={createdAt} title={exactTime}>
                          <span className="activity-time-relative">{formatRelativeTime(createdAt)}</span>
                          <span className="activity-time-exact">{exactTime}</span>
                        </time>
                      </div>

                      {event.message ? (
                        <p className="activity-event-type">{humanizeType(event.type)}</p>
                      ) : null}

                      <div className="activity-event-context">
                        {repositoryName ? (
                          repositoryId ? (
                            <Link className="activity-context-item is-link" to={`/repositories/${repositoryId}`}>
                              <FolderGit2 size={13} />
                              <span>{repositoryName}</span>
                              {event.repository?.status ? (
                                <em className="activity-context-status">{event.repository.status}</em>
                              ) : null}
                            </Link>
                          ) : (
                            <span className="activity-context-item">
                              <FolderGit2 size={13} />
                              <span>{repositoryName}</span>
                            </span>
                          )
                        ) : null}
                        <span className="activity-context-item" title={event.user?.email || userName}>
                          <UserRound size={13} />
                          <span>{userName}</span>
                          {event.user?.role ? <em className="activity-context-status">{event.user.role}</em> : null}
                        </span>
                        {!event.user && event.category === 'ai' ? (
                          <span className="activity-context-item">
                            <Bot size={13} />
                            <span>Automated event</span>
                          </span>
                        ) : null}
                      </div>

                      {metadataChips.length ? (
                        <div className="activity-event-metadata">
                          {metadataChips.map((chip) => (
                            <span className="activity-meta-chip" key={chip.key} title={`${chip.label}: ${chip.value}`}>
                              <span>{chip.label}</span>
                              <strong>{chip.value}</strong>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="activity-pagination">
              <span>
                Showing {formatNumber(firstVisible)}–{formatNumber(lastVisible)} of {formatNumber(pagination.total)} events
              </span>
              <div className="activity-pagination-controls">
                <button
                  type="button"
                  className="activity-page-btn"
                  aria-label="Previous page"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
                >
                  <ChevronLeft size={16} />
                </button>
                <span>
                  {formatNumber(pagination.page)} / {formatNumber(pagination.pages)}
                </span>
                <button
                  type="button"
                  className="activity-page-btn"
                  aria-label="Next page"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() =>
                    setFilters((current) => ({ ...current, page: Math.min(pagination.pages, current.page + 1) }))
                  }
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            icon={hasActiveFilters ? Search : Activity}
            title={hasActiveFilters ? 'No events match these filters' : 'No events recorded yet'}
            description={
              hasActiveFilters
                ? 'Try widening the date range, changing the filters, or clearing your search.'
                : 'Activity will appear here as events are recorded in the workspace.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null
            }
          />
        )}
      </section>
    </div>
  );
}
