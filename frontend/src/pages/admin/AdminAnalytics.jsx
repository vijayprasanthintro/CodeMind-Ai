import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  FileCode2,
  FolderGit2,
  RefreshCw,
  Users
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { AnalyticsAreaChart, AnalyticsBarChart } from '../../components/charts/LazyCharts';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Select from '../../components/ui/Select';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { formatDate, formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';

const RANGES = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
  { value: 365, label: 'Last year' }
];

export default function AdminAnalytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.analytics({ days }));
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load platform analytics.'));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const eventsByDay = useMemo(
    () => (data?.charts?.eventsByDay || []).map((item) => ({ name: item.date, value: item.count })),
    [data]
  );
  const eventsByCategory = useMemo(
    () => (data?.charts?.eventsByCategory || []).map((item) => ({ name: item.category, value: item.count })),
    [data]
  );

  return (
    <section className="admin-section cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Platform analytics</h2>
          <p>Real usage across the workspace, derived from live activity and analysis records.</p>
        </div>
        <div className="heading-actions">
          <Select value={days} onChange={(event) => setDays(Number(event.target.value))} options={RANGES} aria-label="Analytics date range" />
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
        </div>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}

      {loading && !data ? (
        <div className="stat-grid-four">
          {[0, 1, 2, 3].map((item) => <SkeletonCard key={item} lines={4} />)}
        </div>
      ) : !data ? (
        <EmptyState icon={BarChart3} title="Analytics unavailable" description={error || 'No platform analytics could be loaded.'} action={<Button icon={RefreshCw} onClick={load}>Try again</Button>} />
      ) : (
        <>
          <div className="stat-grid-four">
            <StatCard icon={Users} label="Total users" value={formatNumber(data.metrics.users.total)} hint={`${formatNumber(data.metrics.users.new)} new · ${formatNumber(data.metrics.users.active)} active`} accent="indigo" />
            <StatCard icon={FolderGit2} label="New projects" value={formatNumber(data.metrics.repositories.new)} hint="Created in this period" accent="teal" />
            <StatCard icon={Bot} label="AI conversations" value={formatNumber(data.metrics.conversations)} hint="Across all repositories" accent="amber" />
            <StatCard icon={FileCode2} label="Generated assets" value={formatNumber(data.metrics.architectureReports + data.metrics.testPlans)} hint={`${formatNumber(data.metrics.architectureReports)} architecture · ${formatNumber(data.metrics.testPlans)} test plans`} accent="violet" />
          </div>

          <div className="admin-overview-grid">
            <section className="admin-card">
              <div className="card-heading">
                <h3><Activity size={15} /> Activity over time</h3>
                <span className="muted-text">{formatNumber(data.metrics.events)} events</span>
              </div>
              <AnalyticsAreaChart data={eventsByDay} label="Events" emptyMessage="No activity recorded in this period." />
            </section>
            <section className="admin-card">
              <div className="card-heading">
                <h3><BarChart3 size={15} /> Activity by category</h3>
              </div>
              <AnalyticsBarChart data={eventsByCategory} label="Events" emptyMessage="No categorized activity in this period." />
            </section>
          </div>

          <section className="admin-card">
            <div className="card-heading">
              <h3>Period summary</h3>
              <span className="muted-text">Generated {formatDateTime(data.generatedAt)}</span>
            </div>
            <div className="admin-metric-list">
              <div><span>From</span><strong>{formatDate(data.range.from)}</strong></div>
              <div><span>To</span><strong>{formatDate(data.range.to)}</strong></div>
              <div><span>Architecture reports</span><strong>{formatNumber(data.metrics.architectureReports)}</strong></div>
              <div><span>Test plans</span><strong>{formatNumber(data.metrics.testPlans)}</strong></div>
              <div><span>Active users</span><strong>{formatNumber(data.metrics.users.active)}</strong></div>
            </div>
          </section>
        </>
      )}
    </section>
  );
}
