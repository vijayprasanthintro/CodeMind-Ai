import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BrainCircuit, Clock3, Coins, Cpu, Gauge, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { AnalyticsAreaChart, AnalyticsBarChart } from '../../components/charts/Charts';
import { adminService } from '../../services/adminService';
import { formatDateTime, formatNumber, getErrorMessage, percent } from '../../utils/format';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

function Metric({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className="stat-card">
      <div className="metric-card-top">
        <span className="metric-card-label">{label}</span>
        <span className="metric-icon">
          <Icon size={17} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      {hint ? <span className="metric-hint">{hint}</span> : null}
      {tone ? <Badge tone={tone}>Live data</Badge> : null}
    </div>
  );
}

export default function AdminAiUsage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useDocumentTitle('AI usage');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.aiUsage());
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to load AI usage.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const daily = useMemo(
    () => (data?.byDay || []).map((item) => ({ name: String(item.date).slice(5), value: item.requests })),
    [data]
  );
  const providers = useMemo(
    () => (data?.byProvider || []).map((item) => ({ name: item.provider || 'unknown', value: item.requests })),
    [data]
  );

  if (loading) {
    return (
      <div className="admin-page">
        <PageHeader eyebrow="Platform intelligence" title="AI usage" description="Loading real provider and token metrics…" />
        <div className="stat-grid-four">
          {[0, 1, 2, 3].map((key) => (
            <SkeletonCard key={key} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="admin-page">
        <PageHeader eyebrow="Platform intelligence" title="AI usage" />
        <EmptyState
          icon={AlertTriangle}
          title="AI usage could not be loaded"
          description={error || 'The backend did not return AI usage metrics.'}
          action={<Button onClick={load} icon={RefreshCw}>Try again</Button>}
        />
      </div>
    );
  }

  const totals = data.totals || {};
  const requests = Number(totals.requests) || 0;
  const successful = Number(totals.successful) || 0;

  return (
    <div className="admin-page">
      <PageHeader
        eyebrow="Platform intelligence"
        title="AI usage"
        description="Aggregated from real conversations, test plans and architecture reports."
        actions={
          <Button variant="secondary" size="sm" onClick={load} icon={RefreshCw}>
            Refresh
          </Button>
        }
      />

      <div className="stat-grid-four">
        <Metric icon={BrainCircuit} label="AI requests" value={formatNumber(requests)} hint="Persisted generations" tone="accent" />
        <Metric
          icon={Gauge}
          label="Success rate"
          value={`${percent(successful, requests)}%`}
          hint={`${formatNumber(successful)} successful · ${formatNumber(totals.failed || 0)} failed`}
        />
        <Metric
          icon={Coins}
          label="Tokens used"
          value={formatNumber(totals.totalTokens || 0)}
          hint={`${formatNumber(totals.promptTokens || 0)} prompt · ${formatNumber(totals.completionTokens || 0)} completion`}
        />
        <Metric
          icon={Clock3}
          label="Average latency"
          value={`${formatNumber(totals.avgLatencyMs || 0)} ms`}
          hint="Across measured requests"
        />
      </div>

      <div className="admin-overview-grid">
        <section className="admin-card">
          <div className="card-heading">
            <h3>Requests over time</h3>
            <Badge tone="neutral">{daily.length} days</Badge>
          </div>
          <AnalyticsAreaChart data={daily} label="AI requests" emptyMessage="No AI requests have been recorded yet." />
        </section>

        <section className="admin-card">
          <div className="card-heading">
            <h3>Requests by provider</h3>
            <Badge tone="neutral">{providers.length} providers</Badge>
          </div>
          <AnalyticsBarChart data={providers} label="AI requests" emptyMessage="No provider usage has been recorded yet." />
        </section>
      </div>

      <div className="admin-overview-grid">
        <section className="admin-card">
          <div className="card-heading">
            <h3>Usage by model</h3>
            <Cpu size={17} />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Model</th>
                  <th>Requests</th>
                  <th>Tokens</th>
                </tr>
              </thead>
              <tbody>
                {(data.byModel || []).map((row) => (
                  <tr key={`${row.provider}-${row.model}`}>
                    <td>{row.provider || 'unknown'}</td>
                    <td>{row.model || 'default'}</td>
                    <td>{formatNumber(row.requests)}</td>
                    <td>{formatNumber(row.tokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.byModel?.length ? <p className="empty-inline">No model usage recorded.</p> : null}
        </section>

        <section className="admin-card">
          <div className="card-heading">
            <h3>Usage by user</h3>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Requests</th>
                  <th>Tokens</th>
                </tr>
              </thead>
              <tbody>
                {(data.byUser || []).map((row) => (
                  <tr key={row.userId}>
                    <td>{row.name || 'Unknown user'}</td>
                    <td>{row.email || '—'}</td>
                    <td>{formatNumber(row.requests)}</td>
                    <td>{formatNumber(row.tokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.byUser?.length ? <p className="empty-inline">No user usage recorded.</p> : null}
        </section>
      </div>

      <section className="admin-card">
        <div className="card-heading">
          <h3>Recent AI activity</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Created</th>
                <th>User</th>
                <th>Provider / model</th>
                <th>Status</th>
                <th>Tokens</th>
                <th>Latency</th>
              </tr>
            </thead>
            <tbody>
              {(data.recent || []).map((row) => (
                <tr key={row.id}>
                  <td>{formatDateTime(row.createdAt)}</td>
                  <td>{row.user?.email || row.user?.name || '—'}</td>
                  <td>{`${row.provider || 'unknown'} / ${row.model || 'default'}`}</td>
                  <td>
                    <Badge tone={row.status === 'failed' ? 'danger' : 'success'} dot>
                      {row.status || 'completed'}
                    </Badge>
                  </td>
                  <td>{formatNumber(row.tokens?.total ?? row.tokenUsage?.total ?? 0)}</td>
                  <td>{row.latencyMs ? `${formatNumber(row.latencyMs)} ms` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.recent?.length ? <p className="empty-inline">No recent AI activity recorded.</p> : null}
      </section>
    </div>
  );
}
