import React, { useEffect, useState } from 'react';
import { Activity, BarChart3, CalendarDays, Code2, FileCode2, Layers3, MessageSquare, Network, RefreshCw } from 'lucide-react';
import { CountUp, GlowOrb, GradientMesh, Reveal } from '../motion/MotionSystem';
import Badge from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  AnalyticsAreaChart,
  AnalyticsBarChart,
  AnalyticsLanguageChart,
  AnalyticsRepositorySizeChart,
  AnalyticsUsageTrendChart
} from '../components/charts/Charts';
import { analyticsService } from '../services/analyticsService';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate, formatNumber, getErrorMessage } from '../utils/format';
import '../styles/analytics.css';

const RANGES = [7, 30, 90, 365];

function Panel({ title, description, icon: Icon, children }) {
  return (
    <Reveal className="analytics-panel aurora-analytics-panel">
      <div className="analytics-panel-head">
        <div className="analytics-panel-title">
          <span className="analytics-panel-icon"><Icon size={15} /></span>
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </div>
      </div>
      <div className="analytics-panel-body">{children}</div>
    </Reveal>
  );
}

export default function WorkspaceAnalytics() {
  useDocumentTitle('Analytics');
  const [days, setDays] = useState(30);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    analyticsService
      .workspace({ days })
      .then((result) => {
        if (active) setData(result || null);
      })
      .catch((requestError) => {
        if (!active) return;
        setData(null);
        setError(getErrorMessage(requestError, 'Could not load workspace analytics'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days, reload]);

  const charts = data?.charts || {};
  const period = data?.period;

  return (
    <div className="page analytics-page">
      <section className="dash-hero animated-surface aurora-hero aurora-dash-hero">
        <GradientMesh />
        <GlowOrb className="aurora-dash-orb" size={130} />
        <Reveal className="dash-hero-text">
          <span className="eyebrow aurora-kicker">Workspace intelligence</span>
          <h1>Analytics</h1>
          <p>Usage, indexing and codebase trends measured from real workspace events.</p>
        </Reveal>
        <Reveal className="dash-hero-actions" delay={0.1}>
          <Badge tone={data ? 'success' : 'neutral'} dot={Boolean(data)}>
            {loading ? 'Loading' : data ? 'Live data' : 'Unavailable'}
          </Badge>
        </Reveal>
      </section>

      <section className="analytics-section aurora-section" aria-labelledby="workspace-analytics-heading">
        <Reveal className="analytics-head">
          <div>
            <span className="eyebrow">Reporting period</span>
            <h2 id="workspace-analytics-heading">Activity and usage</h2>
            <p>No sample data — every value comes from your indexed workspace.</p>
          </div>
          <div className="analytics-controls">
            <div className="analytics-range" role="group" aria-label="Analytics date range">
              {RANGES.map((value) => (
                <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}>
                  {value} days
                </button>
              ))}
            </div>
            <button
              type="button"
              className="analytics-refresh"
              onClick={() => setReload((value) => value + 1)}
              disabled={loading}
              aria-label="Refresh analytics"
              title="Refresh analytics"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </Reveal>

        {period ? (
          <div className="analytics-period">
            <CalendarDays size={14} />
            <span>
              Period:{' '}
              <strong>
                {formatDate(period.from, { hour: '2-digit', minute: '2-digit' })} –{' '}
                {formatDate(period.to, { hour: '2-digit', minute: '2-digit' })} · {period.days} days
              </strong>
            </span>
          </div>
        ) : null}

        {error ? <div className="inline-alert danger" role="alert">{error}</div> : null}

        {loading ? (
          <div className="analytics-grid" aria-busy="true">
            {Array.from({ length: 6 }).map((_unused, index) => (
              <div className="analytics-panel analytics-skeleton" key={index}>
                <Skeleton width="60%" height={14} />
                <Skeleton width="100%" height={180} />
              </div>
            ))}
          </div>
        ) : data ? (
          <>
            {data.metrics?.length ? (
              <div className="analytics-metrics">
                {data.metrics.map((metric) => (
                  <div className="analytics-metric" key={metric.key}>
                    <span className="analytics-metric-label">{metric.label}</span>
                    <strong><CountUp value={formatNumber(metric.value)} /></strong>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="analytics-grid">
              <Panel title="Indexing activity" description="Successful indexing runs." icon={Layers3}>
                <AnalyticsAreaChart data={charts.indexingActivity} label="Indexing runs" suffix=" runs" />
              </Panel>
              <Panel title="Files indexed" description="Files added to the index over time." icon={FileCode2}>
                <AnalyticsAreaChart data={charts.filesOverTime} label="Files indexed" suffix=" files" />
              </Panel>
              <Panel title="Language distribution" description="Indexed files grouped by language." icon={Code2}>
                <AnalyticsLanguageChart data={charts.languageDistribution} />
              </Panel>
              <Panel title="Repository sizes" description="Largest indexes by file count." icon={BarChart3}>
                <AnalyticsRepositorySizeChart data={charts.repositorySizes} />
              </Panel>
              <Panel title="Conversation activity" description="AI conversations started." icon={MessageSquare}>
                <AnalyticsBarChart data={charts.conversationActivity} label="Conversations" suffix=" conversations" />
              </Panel>
              <Panel title="Architecture reports" description="Reports generated in this period." icon={Network}>
                <AnalyticsBarChart data={charts.architectureActivity} label="Reports" suffix=" reports" />
              </Panel>
              <Panel title="Usage trends" description="Workspace events grouped by category." icon={Activity}>
                <AnalyticsUsageTrendChart data={charts.usageTrends} />
              </Panel>
            </div>
          </>
        ) : (
          !error ? <p className="analytics-unavailable">Analytics are unavailable for this range.</p> : null
        )}
      </section>
    </div>
  );
}
