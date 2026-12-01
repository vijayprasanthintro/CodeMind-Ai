import React, { useEffect, useState } from 'react';
import { AlertTriangle, Activity, Database, HardDrive, RefreshCw, ServerCog, Timer } from 'lucide-react';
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

export default function AdminSystemHealth() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('System health');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.systemHealth());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load system health.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const healthy = data?.status === 'operational';

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Platform operations"
        title="System health"
        description="Live process, database and indexing state reported by the backend."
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
          title="System health could not be loaded"
          description={error || 'The backend did not return health data.'}
          action={<Button onClick={load} icon={RefreshCw}>Try again</Button>}
        />
      ) : (
        <>
          <div className="stat-grid-four">
            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Overall status</span>
                <span className="metric-icon"><Activity size={17} /></span>
              </div>
              <strong className="metric-value" style={{ textTransform: 'capitalize' }}>{data.status}</strong>
              <Badge tone={healthy ? 'success' : 'danger'} dot>
                {healthy ? 'Operational' : 'Attention required'}
              </Badge>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Uptime</span>
                <span className="metric-icon"><Timer size={17} /></span>
              </div>
              <strong className="metric-value">{formatNumber(data.uptimeSeconds || 0)} s</strong>
              <span className="metric-hint">Current server process</span>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Database</span>
                <span className="metric-icon"><Database size={17} /></span>
              </div>
              <strong className="metric-value" style={{ textTransform: 'capitalize' }}>{data.database?.status}</strong>
              <span className="metric-hint">{data.database?.host || 'Unknown host'}</span>
            </div>

            <div className="stat-card">
              <div className="metric-card-top">
                <span className="metric-card-label">Repositories</span>
                <span className="metric-icon"><ServerCog size={17} /></span>
              </div>
              <strong className="metric-value">{formatNumber(data.indexing?.total || 0)}</strong>
              <span className="metric-hint">
                {formatNumber(data.indexing?.ready || 0)} ready · {formatNumber(data.indexing?.failed || 0)} failed
              </span>
            </div>
          </div>

          <div className="admin-overview-grid">
            <section className="admin-card">
              <div className="card-heading">
                <h3>Database connection</h3>
                <Database size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="Connection state" value={data.database?.state} />
                <DetailRow label="Host" value={data.database?.host} />
                <DetailRow label="Status" value={data.database?.status} tone={healthy ? 'success' : 'danger'} />
              </div>
            </section>

            <section className="admin-card">
              <div className="card-heading">
                <h3>Indexing queue</h3>
                <ServerCog size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="Ready" value={formatNumber(data.indexing?.ready || 0)} />
                <DetailRow label="Processing" value={formatNumber(data.indexing?.processing || 0)} />
                <DetailRow label="Failed" value={formatNumber(data.indexing?.failed || 0)} tone="danger" />
                <DetailRow label="Total" value={formatNumber(data.indexing?.total || 0)} />
              </div>
            </section>
          </div>

          <div className="admin-overview-grid">
            <section className="admin-card">
              <div className="card-heading">
                <h3>Process memory</h3>
                <HardDrive size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="RSS" value={`${formatNumber(data.memory?.rssMb || 0)} MB`} />
                <DetailRow label="Heap used" value={`${formatNumber(data.memory?.heapUsedMb || 0)} MB`} />
                <DetailRow label="Heap total" value={`${formatNumber(data.memory?.heapTotalMb || 0)} MB`} />
              </div>
            </section>

            <section className="admin-card">
              <div className="card-heading">
                <h3>Runtime</h3>
                <Timer size={17} />
              </div>
              <div className="health-details">
                <DetailRow label="Environment" value={data.environment} />
                <DetailRow label="API version" value={data.version} />
                <DetailRow label="Reported at" value={formatDateTime(data.timestamp)} />
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
