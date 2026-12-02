import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  RefreshCw,
  Search,
  ShieldCheck
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import StatCard from '../../components/ui/StatCard';
import { SkeletonCard } from '../../components/ui/Skeleton';

const CATEGORIES = ['all', 'auth', 'repository', 'indexing', 'ai', 'testing', 'architecture', 'github', 'account', 'admin'];
const STATUSES = ['all', 'success', 'failed', 'info', 'warning'];

export default function AdminActivity() {
  const [tab, setTab] = useState('events');
  const [filters, setFilters] = useState({ category: 'all', status: 'all', days: 30, search: '', page: 1, limit: 30 });
  const [auditPage, setAuditPage] = useState(1);
  const [activityData, setActivityData] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.activity(filters);
      setActivityData(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load platform activity.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadAudit = useCallback(async () => {
    try {
      const data = await adminService.auditLogs({ page: auditPage, limit: 30 });
      setAuditData(data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load audit logs.'));
    }
  }, [auditPage]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const summary = activityData?.summary || { total: 0, failures: 0, categories: {} };

  return (
    <div className="admin-section cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Activity monitoring</h2>
          <p>Platform-wide events and immutable administrative audit records.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => { loadActivity(); loadAudit(); }}>Refresh</Button>
      </div>

      <div className="stat-grid stat-grid-three">
        <StatCard icon={Activity} label="Events in range" value={formatNumber(summary.total)} hint={`${filters.days}-day window`} accent="cyan" />
        <StatCard icon={AlertTriangle} label="Failed events" value={formatNumber(summary.failures)} hint="Errors observed by the platform" accent="amber" />
        <StatCard icon={ShieldCheck} label="Top category" value={Object.entries(summary.categories || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'} hint="Based on filtered events" accent="violet" />
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Admin monitoring views">
        <button type="button" role="tab" aria-selected={tab === 'events'} className={tab === 'events' ? 'is-active' : ''} onClick={() => setTab('events')}>
          <Activity size={15} /> Platform events
        </button>
        <button type="button" role="tab" aria-selected={tab === 'audit'} className={tab === 'audit' ? 'is-active' : ''} onClick={() => setTab('audit')}>
          <ClipboardList size={15} /> Audit log
        </button>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}

      {tab === 'events' ? (
        <>
          <div className="filter-bar">
            <label className="search-field">
              <Search size={16} />
              <input type="search" value={filters.search} placeholder="Search events" onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))} />
            </label>
            <select aria-label="Category" value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value, page: 1 }))}>
              {CATEGORIES.map((category) => <option key={category} value={category}>{category === 'all' ? 'All categories' : category}</option>)}
            </select>
            <select aria-label="Status" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}>
              {STATUSES.map((status) => <option key={status} value={status}>{status === 'all' ? 'All statuses' : status}</option>)}
            </select>
            <select aria-label="Period" value={filters.days} onChange={(event) => setFilters((current) => ({ ...current, days: Number(event.target.value), page: 1 }))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last year</option>
            </select>
          </div>

          {loading ? (
            <div className="admin-grid"><SkeletonCard lines={5} /></div>
          ) : activityData?.events?.length ? (
            <>
              <div className="admin-event-list is-detailed">
                {activityData.events.map((event) => (
                  <div key={event._id} className="admin-event-row">
                    <span className={`event-dot status-${event.status}`} />
                    <div className="admin-event-main">
                      <strong>{event.message || event.type}</strong>
                      <span>
                        <Badge tone="neutral">{event.category}</Badge>
                        {' '}{event.type}
                        {event.repositoryName ? ` · ${event.repositoryName}` : ''}
                        {event.user?.email ? ` · ${event.user.email}` : ''}
                      </span>
                    </div>
                    <div className="admin-event-meta">
                      <Badge tone={event.status === 'failed' ? 'danger' : event.status === 'warning' ? 'warning' : 'success'}>{event.status}</Badge>
                      <time>{formatDateTime(event.createdAt)}</time>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pagination-row">
                <span>{formatNumber(activityData.pagination.total)} matching events</span>
                <div>
                  <button type="button" className="icon-btn" disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} aria-label="Previous page"><ChevronLeft size={16} /></button>
                  <span>{filters.page} / {activityData.pagination.pages}</span>
                  <button type="button" className="icon-btn" disabled={filters.page >= activityData.pagination.pages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} aria-label="Next page"><ChevronRight size={16} /></button>
                </div>
              </div>
            </>
          ) : (
            <EmptyState icon={Activity} title="No events in this range" description="Try widening the date range or clearing filters." />
          )}
        </>
      ) : (
        auditData?.logs?.length ? (
          <>
            <div className="table-wrap">
              <table className="admin-table">
                <thead><tr><th>Action</th><th>Administrator</th><th>Target</th><th>Summary</th><th>Time</th></tr></thead>
                <tbody>
                  {auditData.logs.map((log) => (
                    <tr key={log._id}>
                      <td data-label="Action"><Badge tone="violet">{log.action}</Badge></td>
                      <td data-label="Administrator">{log.admin?.email || 'System'}</td>
                      <td data-label="Target">{log.targetUser?.email || '—'}</td>
                      <td data-label="Summary">{log.summary || '—'}</td>
                      <td data-label="Time">{formatDateTime(log.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-row">
              <span>{formatNumber(auditData.pagination.total)} audit records</span>
              <div>
                <button type="button" className="icon-btn" disabled={auditPage <= 1} onClick={() => setAuditPage((page) => page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
                <span>{auditPage} / {auditData.pagination.pages}</span>
                <button type="button" className="icon-btn" disabled={auditPage >= auditData.pagination.pages} onClick={() => setAuditPage((page) => page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState icon={ClipboardList} title="No audit records" description="Administrative changes will appear here." />
        )
      )}
    </div>
  );
}
