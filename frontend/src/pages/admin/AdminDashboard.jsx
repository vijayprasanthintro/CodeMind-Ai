import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  FileCode2,
  FolderGit2,
  Palette,
  RefreshCw,
  Users
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { CountUp } from '../../motion/MotionSystem';

const QUICK_ACTIONS = [
  { to: '/admin/users', label: 'User management', description: 'Review roles and account status', icon: Users },
  { to: '/admin/activity', label: 'Activity monitoring', description: 'Inspect events and audit records', icon: Activity },
  { to: '/admin/design', label: 'Design management', description: 'Apply a global platform theme', icon: Palette }
];

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overview, activity] = await Promise.all([
        adminService.summary(),
        adminService.activity({ limit: 8, days: 30 })
      ]);
      setSummary(overview);
      setEvents(activity.events || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load platform overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="admin-grid aurora-loading-grid">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonCard key={index} lines={2} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Platform overview unavailable"
        description={error}
        action={<Button icon={RefreshCw} onClick={load}>Try again</Button>}
        className="aurora-state"
      />
    );
  }

  const health = summary?.repositories || {};
  const ready = health.ready || 0;
  const total = health.total || 0;
  const readyPercent = total ? Math.round((ready / total) * 100) : 0;

  return (
    <div className="admin-section">
      <div className="section-heading aurora-page-hero">
        <div className="aurora-page-hero-copy">
          <span className="aurora-kicker"><span className="aurora-status-orb" /> Administration · Overview</span>
          <h2 className="aurora-gradient-text">Platform overview</h2>
          <p>Real platform totals from the current database snapshot.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>
          Refresh
        </Button>
      </div>

      <div className="stat-grid stat-grid-four aurora-kpi-grid">
        <StatCard icon={Users} label="Total users" value={<CountUp value={formatNumber(summary?.users?.total)} />} hint={`${formatNumber(summary?.users?.active)} active · ${formatNumber(summary?.users?.new30d)} new in 30 days`} accent="cyan" />
        <StatCard icon={FolderGit2} label="Repositories" value={<CountUp value={formatNumber(total)} />} hint={`${formatNumber(health.github || 0)} connected from GitHub`} accent="violet" />
        <StatCard icon={BrainCircuit} label="AI activity" value={<CountUp value={formatNumber(summary?.conversations)} />} hint={`${formatNumber(summary?.testPlans)} test plans · ${formatNumber(summary?.architectureReports)} architecture reports`} accent="emerald" />
        <StatCard icon={Activity} label="Tracked events" value={<CountUp value={formatNumber(summary?.activityEvents)} />} hint="Persisted workspace activity" accent="amber" />
      </div>

      <div className="admin-overview-grid">
        <section className="card admin-card aurora-health-panel">
          <div className="card-heading aurora-panel-heading">
            <h3>Index health</h3>
            <Badge tone={health.failed ? 'warning' : 'success'} className={health.failed ? 'aurora-status aurora-status-warning' : 'aurora-status aurora-status-success'}>{readyPercent}% ready</Badge>
          </div>
          <div className="health-meter aurora-health-meter" role="img" aria-label={`${readyPercent}% of repositories are ready`}>
            <span style={{ width: `${readyPercent}%` }} />
          </div>
          <div className="health-legend">
            <span><CheckCircle2 size={14} /> {formatNumber(ready)} ready</span>
            <span><AlertTriangle size={14} /> {formatNumber(health.failed || 0)} failed</span>
            <span><FileCode2 size={14} /> {formatNumber(total - ready - (health.failed || 0))} in progress</span>
          </div>
        </section>

        <section className="card admin-card aurora-health-panel">
          <div className="card-heading aurora-panel-heading">
            <h3>Quick actions</h3>
          </div>
          <div className="admin-quick-actions aurora-quick-actions">
            {QUICK_ACTIONS.map(({ to, label, description, icon: Icon }) => (
              <Link key={to} to={to} className="admin-quick-action aurora-quick-action">
                <span className="quick-icon"><Icon size={17} /></span>
                <span>
                  <strong>{label}</strong>
                  <small>{description}</small>
                </span>
                <ArrowRight size={15} />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="card admin-card aurora-health-panel">
        <div className="card-heading aurora-panel-heading">
          <h3>Recent platform activity</h3>
          <Link to="/admin/activity" className="text-link">View all <ArrowRight size={13} /></Link>
        </div>
        {events.length ? (
          <div className="admin-event-list aurora-event-list">
            {events.map((event) => (
              <div key={event._id} className="admin-event-row aurora-event-row">
                <span className={`event-dot status-${event.status || 'success'}`} />
                <div className="admin-event-main">
                  <strong>{event.message || event.type}</strong>
                  <span>
                    {event.category} · {event.repositoryName || 'workspace'}
                    {event.user?.email ? ` · ${event.user.email}` : ''}
                  </span>
                </div>
                <time>{formatDateTime(event.createdAt)}</time>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Activity}
            title="No activity recorded yet"
            description="Events appear here as users work in the platform."
            className="aurora-state"
          />
        )}
      </section>

      <p className="admin-timestamp">Snapshot generated {formatDateTime(summary?.generatedAt)}</p>
    </div>
  );
}
