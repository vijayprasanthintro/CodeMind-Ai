import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  History,
  MessageSquare,
  RefreshCw,
  Search
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { formatDateTime, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import { SkeletonCard } from '../../components/ui/Skeleton';

const TYPES = [
  { value: 'all', label: 'All analysis' },
  { value: 'conversation', label: 'AI conversations' },
  { value: 'architecture', label: 'Architecture reports' },
  { value: 'test-plan', label: 'Test plans' }
];

const RANGES = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
  { value: 365, label: 'Last year' }
];

const ICONS = {
  conversation: MessageSquare,
  architecture: BarChart3,
  'test-plan': FileCode2
};

const TONES = {
  conversation: 'accent',
  architecture: 'info',
  'test-plan': 'success'
};

export default function AdminAnalysis() {
  const [filters, setFilters] = useState({ type: 'all', search: '', days: 30, page: 1, limit: 20 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.analysis(filters));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load analysis history.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));

  return (
    <section className="admin-section cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Analysis history</h2>
          <p>Real AI conversations, architecture reports and generated test plans across the platform.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}

      <div className="admin-filters">
        <Input
          icon={Search}
          placeholder="Search analysis"
          value={filters.search}
          onChange={(event) => update('search', event.target.value)}
          aria-label="Search analysis"
        />
        <Select value={filters.type} onChange={(event) => update('type', event.target.value)} options={TYPES} aria-label="Filter by analysis type" />
        <Select value={filters.days} onChange={(event) => update('days', Number(event.target.value))} options={RANGES} aria-label="Filter by date range" />
      </div>

      {loading && !data ? (
        <div className="admin-grid"><SkeletonCard lines={5} /><SkeletonCard lines={5} /></div>
      ) : !data?.items?.length ? (
        <EmptyState icon={History} title="No analysis in this range" description="Try a longer period or a different analysis type." />
      ) : (
        <>
          <div className="admin-event-list">
            {data.items.map((item) => {
              const Icon = ICONS[item.type] || History;
              return (
                <article className="admin-event" key={`${item.type}-${item.id}`}>
                  <span className="admin-event-icon"><Icon size={15} /></span>
                  <div className="admin-event-body">
                    <div className="admin-event-heading">
                      <strong>{item.title}</strong>
                      <Badge tone={TONES[item.type] || 'neutral'}>{item.type}</Badge>
                    </div>
                    {item.preview ? <p>{item.preview}</p> : null}
                    <small className="muted-text">
                      {item.repository?.name || 'Repository'} · {item.user?.name || item.user?.email || 'User'}
                      {item.caseCount ? ` · ${item.caseCount} suggested cases` : ''}
                      {item.framework ? ` · ${item.framework}` : ''}
                    </small>
                  </div>
                  <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                </article>
              );
            })}
          </div>
          <div className="pagination-row">
            <span className="muted-text">
              Page {data.pagination.page} of {data.pagination.pages}
            </span>
            <div className="pagination-actions">
              <Button variant="ghost" size="sm" icon={ChevronLeft} disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</Button>
              <Button variant="ghost" size="sm" icon={ChevronRight} disabled={filters.page >= data.pagination.pages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
