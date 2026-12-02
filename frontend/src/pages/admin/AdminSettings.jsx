import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FolderGit2,
  Palette,
  RefreshCw,
  ShieldCheck,
  Users
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useTheme } from '../../context/ThemeContext';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { formatDateTime, getErrorMessage } from '../../utils/format';

const CAPABILITIES = [
  { key: 'designStudio', label: 'Design Studio', icon: Palette, description: 'Publish one of four complete platform identities.' },
  { key: 'userManagement', label: 'User management', icon: Users, description: 'Review accounts and assign server-side roles.' },
  { key: 'auditLog', label: 'Audit logging', icon: Activity, description: 'Track administrative changes with immutable records.' },
  { key: 'platformAnalytics', label: 'Platform analytics', icon: BarChart3, description: 'Aggregate real workspace activity and analysis.' }
];

const ENDPOINTS = [
  ['GET', '/api/admin/summary', 'Platform counts and recent activity.'],
  ['GET', '/api/admin/users', 'Search and paginate platform users.'],
  ['GET', '/api/admin/projects', 'All indexed projects across users.'],
  ['GET', '/api/admin/analysis', 'AI conversations, architecture and test plans.'],
  ['GET', '/api/admin/analytics', 'Real usage metrics and activity charts.'],
  ['GET', '/api/admin/settings', 'Current platform configuration.'],
  ['GET', '/api/admin/design', 'Four complete design identities.'],
  ['PUT', '/api/admin/design', 'Publish a validated theme globally.']
];

export default function AdminSettings() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { activeDesign, activePreset } = useTheme();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.settings());
    } catch (loadError) {
      setError(getErrorMessage(loadError, 'Unable to load platform settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) {
    return <div className="admin-grid"><SkeletonCard lines={6} /><SkeletonCard lines={6} /></div>;
  }

  if (!data) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Settings unavailable"
        description={error || 'Platform settings could not be loaded.'}
        action={<Button icon={RefreshCw} onClick={load}>Try again</Button>}
      />
    );
  }

  return (
    <section className="admin-section cm-stagger">
      <div className="section-heading">
        <div>
          <h2>Platform settings</h2>
          <p>Read-only platform configuration. Secrets and environment values are never exposed to the browser.</p>
        </div>
        <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>

      {error ? <p className="inline-notice is-error">{error}</p> : null}

      <div className="admin-overview-grid">
        <section className="admin-card">
          <div className="card-heading">
            <h3><Palette size={15} /> Active design</h3>
            <Badge tone="success">Published</Badge>
          </div>
          <div className="admin-metric-list">
            <div><span>Preset</span><strong>{activeDesign?.label || data.theme.label}</strong></div>
            <div><span>Identifier</span><strong>{activePreset || data.theme.preset}</strong></div>
            <div><span>Last published</span><strong>{formatDateTime(data.theme.updatedAt)}</strong></div>
            <div><span>Preview isolation</span><strong>Local administrator only</strong></div>
          </div>
        </section>

        <section className="admin-card">
          <div className="card-heading">
            <h3><ShieldCheck size={15} /> Administrative capabilities</h3>
          </div>
          <div className="settings-capability-list">
            {CAPABILITIES.map(({ key, label, icon: Icon, description }) => (
              <div className="settings-capability" key={key}>
                <span className="settings-capability-icon"><Icon size={16} /></span>
                <div>
                  <strong>{label}</strong>
                  <small className="muted-text">{description}</small>
                </div>
                {data.capabilities?.[key] ? (
                  <Badge tone="success"><CheckCircle2 size={12} /> Enabled</Badge>
                ) : (
                  <Badge tone="neutral">Unavailable</Badge>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="admin-card table-wrap">
        <div className="card-heading">
          <h3><FolderGit2 size={15} /> Admin API surface</h3>
          <span className="muted-text">Server-side role protected</span>
        </div>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Method</th>
              <th>Endpoint</th>
              <th>Purpose</th>
            </tr>
          </thead>
          <tbody>
            {ENDPOINTS.map(([method, endpoint, purpose]) => (
              <tr key={`${method}-${endpoint}`}>
                <td data-label="Method"><Badge tone={method === 'GET' ? 'info' : 'warning'}>{method}</Badge></td>
                <td data-label="Endpoint"><code>{endpoint}</code></td>
                <td data-label="Purpose" className="muted-text">{purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="inline-notice">
        <ShieldCheck size={15} /> Admin roles are assigned in MongoDB by a server-side operator. This page never displays
        secrets, tokens, API keys or database credentials.
      </div>
    </section>
  );
}
