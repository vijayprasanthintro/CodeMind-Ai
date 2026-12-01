import React, { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, LockKeyhole, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { adminService } from '../../services/adminService';
import { formatDateTime, formatNumber, getErrorMessage } from '../../utils/format';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

function DetailRow({ label, value, tone }) {
  return (
    <div className="health-row">
      <span>{label}</span>
      <strong className={tone ? `tone-${tone}` : ''}>{value ?? '—'}</strong>
    </div>
  );
}

function rateLimitText(limit) {
  if (!limit) return '—';
  if (typeof limit === 'string') return limit;
  if (typeof limit === 'number') return `${formatNumber(limit)} requests / 15 minutes`;
  return `${formatNumber(limit.max || limit.limit || 0)} requests / ${formatNumber(limit.windowMs || 0)} ms`;
}

export default function AdminSecurity() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('Security');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.security());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load security settings.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Access control"
        title="Security"
        description="A read-only view of the active server-side protections. No secrets are returned."
        actions={
          <Button variant="secondary" size="sm" onClick={load} icon={RefreshCw}>
            Refresh
          </Button>
        }
      />

      {loading ? (
        <div className="stat-grid-four">
          {[0, 1, 2, 3].map((key) => (
            <SkeletonCard key={key} />
          ))}
        </div>
      ) : error || !data ? (
        <EmptyState
          icon={AlertTriangle}
          title="Security settings could not be loaded"
          description={error || 'The backend did not return security data.'}
          action={<Button onClick={load} icon={RefreshCw}>Try again</Button>}
        />
      ) : (
        <>
          <div className="stat-grid-four">
            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Password hashing</span>
                <span className="metric-icon"><KeyRound size={17} /></span>
              </div>
              <strong className="metric-value">{String(data.passwordHashing || 'bcrypt').toUpperCase()}</strong>
              <span className="metric-hint">{formatNumber(data.bcryptRounds || 0)} rounds</span>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Admin accounts</span>
                <span className="metric-icon"><ShieldCheck size={17} /></span>
              </div>
              <strong className="metric-value">{formatNumber(data.adminAccounts?.total || 0)}</strong>
              <span className="metric-hint">
                {formatNumber(data.adminAccounts?.active || 0)} active · {formatNumber(data.adminAccounts?.suspended || 0)} suspended
              </span>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">User accounts</span>
                <span className="metric-icon"><Users size={17} /></span>
              </div>
              <strong className="metric-value">{formatNumber(data.userAccounts?.total || 0)}</strong>
              <span className="metric-hint">
                {formatNumber(data.userAccounts?.active || 0)} active · {formatNumber(data.userAccounts?.suspended || 0)} suspended
              </span>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Session protection</span>
                <span className="metric-icon"><LockKeyhole size={17} /></span>
              </div>
              <strong className="metric-value">JWT</strong>
              <Badge tone={data.jwt?.cookieHttpOnly ? 'success' : 'danger'} dot>
                {data.jwt?.cookieHttpOnly ? 'httpOnly cookie' : 'Cookie not protected'}
              </Badge>
            </div>
          </div>

          <div className="admin-overview-grid">
            <section className="admin-card">
              <div className="card-heading">
                <h3>Authentication policy</h3>
                <KeyRound size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="JWT lifetime" value={data.jwt?.expiresIn} />
                <DetailRow label="Cookie httpOnly" value={data.jwt?.cookieHttpOnly ? 'Enabled' : 'Disabled'} tone={data.jwt?.cookieHttpOnly ? 'success' : 'danger'} />
                <DetailRow label="Cookie SameSite" value={data.jwt?.cookieSameSite} />
                <DetailRow label="Secure cookies" value={data.jwt?.secureCookies ? 'Enabled' : 'Disabled'} />
              </div>
            </section>

            <section className="admin-card">
              <div className="card-heading">
                <h3>Rate limits</h3>
                <ShieldCheck size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="Global API" value={rateLimitText(data.rateLimits?.global)} />
                <DetailRow label="Authentication" value={rateLimitText(data.rateLimits?.auth)} />
                <DetailRow label="AI requests" value={rateLimitText(data.rateLimits?.ai)} />
                <DetailRow label="Allowed CORS origins" value={formatNumber(data.corsOrigins?.count ?? data.corsOrigins?.length ?? 0)} />
              </div>
            </section>
          </div>

          <section className="admin-card">
            <div className="card-heading">
              <h3>Session policy</h3>
              <LockKeyhole size={17} />
            </div>
            <p className="security-note">{data.sessionPolicy?.note}</p>
          </section>

          <section className="admin-card">
            <div className="card-heading">
              <h3>Recent administrator actions</h3>
              <Badge tone="neutral">Audit log</Badge>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Created</th>
                    <th>Administrator</th>
                    <th>Action</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.recentAdminActions || []).map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateTime(row.createdAt)}</td>
                      <td>{row.admin?.email || row.admin?.name || 'Administrator'}</td>
                      <td><Badge tone="accent">{row.action}</Badge></td>
                      <td>{row.summary || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.recentAdminActions?.length ? <p className="empty-inline">No administrative actions recorded yet.</p> : null}
          </section>
        </>
      )}
    </div>
  );
}
