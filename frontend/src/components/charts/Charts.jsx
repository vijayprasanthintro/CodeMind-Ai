import React, { useId, useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { formatBytes } from '../../utils/format';
import { useReducedMotion } from '../../motion/MotionSystem';

const STATUS_COLORS = {
  ready: 'var(--success, #047857)',
  failed: 'var(--danger, #b91c1c)',
  indexing: 'var(--warning, #b45309)',
  other: 'var(--muted, #64748b)'
};

/* All chart colours resolve through the active theme tokens so the charts
   follow the published design identity in both dark and light modes. */
const THEME_SERIES_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)'
];

const ANALYTICS_CATEGORIES = [
  { key: 'auth', label: 'Auth', color: 'var(--chart-1)' },
  { key: 'repository', label: 'Repository', color: 'var(--chart-2)' },
  { key: 'indexing', label: 'Indexing', color: 'var(--chart-3)' },
  { key: 'ai', label: 'AI', color: 'var(--theme-primary, var(--chart-4))' },
  { key: 'testing', label: 'Testing', color: 'var(--chart-4)' },
  { key: 'architecture', label: 'Architecture', color: 'var(--chart-5)' },
  { key: 'github', label: 'GitHub', color: 'var(--chart-6)' },
  { key: 'account', label: 'Account', color: 'var(--theme-muted, var(--text-dim))' },
  { key: 'admin', label: 'Admin', color: 'var(--chart-7, var(--chart-2))' }
];

function useChartAnimation() {
  const reduced = useReducedMotion();
  return { isAnimationActive: !reduced };
}

function normalizeSeries(data) {
  return (Array.isArray(data) ? data : [])
    .filter((item) => item && Number.isFinite(Number(item.value)))
    .map((item, index) => ({
      name: String(item.name ?? item.key ?? `Point ${index + 1}`),
      key: String(item.key ?? item.name ?? index),
      value: Number(item.value) || 0
    }));
}

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip aurora-chart-tooltip">
      {label ? <strong>{label}</strong> : null}
      {payload.map((entry) => (
        <span key={`${entry.dataKey}-${entry.name}`} className="aurora-chart-tooltip-row">
          <i style={{ background: entry.color || entry.fill || 'var(--cm-cyan)' }} />
          {entry.name}: <strong>{entry.value}{suffix}</strong>
        </span>
      ))}
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="chart-empty aurora-empty-chart" role="status">
      <span className="aurora-empty-illustration"><BarChart3 size={26} /></span>
      <span>{message}</span>
    </div>
  );
}

export function RepositoryStatusChart({ repositories = [] }) {
  const { isAnimationActive } = useChartAnimation();
  const data = useMemo(() => {
    const counts = { ready: 0, indexing: 0, failed: 0, other: 0 };
    for (const repository of repositories) {
      if (repository.status === 'ready') counts.ready += 1;
      else if (repository.status === 'failed') counts.failed += 1;
      else if (repository.status && repository.status !== 'pending') counts.indexing += 1;
      else counts.other += 1;
    }
    return [
      { name: 'Ready', key: 'ready', value: counts.ready },
      { name: 'Indexing', key: 'indexing', value: counts.indexing },
      { name: 'Failed', key: 'failed', value: counts.failed },
      { name: 'Pending', key: 'other', value: counts.other }
    ].filter((item) => item.value > 0);
  }, [repositories]);

  if (!data.length) return <EmptyChart message="Add a repository to see its indexing status." />;

  return (
    <div className="chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="var(--bg-elevated)"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RepositoryStatusLegend({ repositories = [] }) {
  const counts = useMemo(() => {
    const result = { ready: 0, indexing: 0, failed: 0, other: 0 };
    for (const repository of repositories) {
      if (repository.status === 'ready') result.ready += 1;
      else if (repository.status === 'failed') result.failed += 1;
      else if (repository.status && repository.status !== 'pending') result.indexing += 1;
      else result.other += 1;
    }
    return result;
  }, [repositories]);

  const items = [
    { key: 'ready', label: 'Ready', value: counts.ready },
    { key: 'indexing', label: 'Indexing', value: counts.indexing },
    { key: 'failed', label: 'Failed', value: counts.failed },
    { key: 'other', label: 'Pending', value: counts.other }
  ].filter((item) => item.value > 0);

  if (!items.length) return null;

  return (
    <div className="chart-legend">
      {items.map((item) => (
        <span key={item.key}>
          <i style={{ background: STATUS_COLORS[item.key] }} />
          {item.label} <b>{item.value}</b>
        </span>
      ))}
    </div>
  );
}

export function LanguageBarChart({ repositories = [] }) {
  const { isAnimationActive } = useChartAnimation();
  const data = useMemo(() => {
    const totals = new Map();
    for (const repository of repositories) {
      for (const language of repository.stats?.languages || []) {
        const name = language.language || language.name;
        if (!name) continue;
        const current = totals.get(name) || { name, files: 0, lines: 0 };
        current.files += language.files || 0;
        current.lines += language.lines || 0;
        totals.set(name, current);
      }
    }
    return [...totals.values()].sort((a, b) => b.lines - a.lines).slice(0, 7);
  }, [repositories]);

  if (!data.length) return <EmptyChart message="Language data appears after the first index completes." />;

  return (
    <div className="chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 18, bottom: 4, left: 4 }}>
          <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
          <XAxis
            type="number"
            tick={{ fill: 'var(--text-muted, #8a929e)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={78}
            tick={{ fill: 'var(--text-dim, #5b6472)', fontSize: 10.5 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip suffix=" lines" />} cursor={{ fill: 'var(--bg-subtle)' }} />
          <Bar
            isAnimationActive={isAnimationActive}
            animationDuration={780}
            animationEasing="ease-out"
            dataKey="lines"
            name="Lines"
            radius={[0, 4, 4, 0]}
            maxBarSize={18}
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={THEME_SERIES_COLORS[index % THEME_SERIES_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ActivityAreaChart({ activity = [] }) {
  const { isAnimationActive } = useChartAnimation();
  const gradientId = useId().replace(/:/g, '');
  const data = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(now);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      days.push({
        key: date.toISOString().slice(0, 10),
        name: date.toLocaleDateString(undefined, { weekday: 'short' }),
        events: 0
      });
    }
    const byKey = new Map(days.map((day) => [day.key, day]));
    for (const item of activity) {
      const date = new Date(item.at);
      if (Number.isNaN(date.getTime())) continue;
      const key = date.toISOString().slice(0, 10);
      const day = byKey.get(key);
      if (day) day.events += 1;
    }
    return days;
  }, [activity]);

  const total = data.reduce((sum, day) => sum + day.events, 0);
  if (!total) return <EmptyChart message="Workspace activity from the last 7 days appears here." />;

  return (
    <div className="chart-shell chart-shell-sm">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id={`activityFill-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--cm-violet)" stopOpacity={0.3} />
              <stop offset="55%" stopColor="var(--cm-blue)" stopOpacity={0.12} />
              <stop offset="100%" stopColor="var(--cm-cyan)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={{ fill: 'var(--text-muted, #8a929e)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted, #8a929e)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip suffix=" events" />} />
          <Area
            isAnimationActive={isAnimationActive}
            animationDuration={900}
            animationEasing="ease-out"
            type="monotone"
            dataKey="events"
            name="Events"
            stroke="var(--chart-1)"
            strokeWidth={1.8}
            fill={`url(#activityFill-${gradientId})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LanguageDonut({ languages = [] }) {
  const { isAnimationActive } = useChartAnimation();
  const data = useMemo(
    () =>
      [...languages]
        .filter((language) => language.language)
        .sort((a, b) => (b.lines || 0) - (a.lines || 0))
        .slice(0, 6)
        .map((language) => ({
          name: language.language,
          value: language.lines || language.files || 0
        })),
    [languages]
  );

  if (!data.length) return <EmptyChart message="Language distribution appears after indexing." />;

  return (
    <div className="chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="52%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="var(--bg-elevated)"
            strokeWidth={2}
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={THEME_SERIES_COLORS[index % THEME_SERIES_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip suffix=" lines" />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FileSizeBarChart({ files = [] }) {
  const { isAnimationActive } = useChartAnimation();
  const data = useMemo(
    () =>
      [...files]
        .sort((a, b) => (b.size || 0) - (a.size || 0))
        .slice(0, 6)
        .map((file) => ({
          name: file.name || file.path?.split('/').pop() || 'file',
          kb: Math.round((file.size || 0) / 1024)
        })),
    [files]
  );

  if (!data.length) return <EmptyChart message="File size data appears after indexing." />;

  return (
    <div className="chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 12, bottom: 4, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="name"
            tick={{ fill: 'var(--text-muted, #8a929e)', fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-18}
            textAnchor="end"
            height={46}
          />
          <YAxis tick={{ fill: 'var(--text-muted, #8a929e)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip suffix=" KB" />} cursor={{ fill: 'var(--bg-subtle)' }} />
          <Bar
            isAnimationActive={isAnimationActive}
            animationDuration={780}
            animationEasing="ease-out"
            dataKey="kb"
            name="Size"
            fill="var(--chart-2)"
            radius={[4, 4, 0, 0]}
            maxBarSize={34}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Workspace analytics charts ---------- */

const analyticsTick = { fill: 'var(--theme-muted, var(--text-dim))', fontSize: 10 };

export function AnalyticsAreaChart({
  data = [],
  label = 'Events',
  suffix = '',
  emptyMessage = 'No data recorded in this period.',
  color = 'var(--theme-primary, var(--accent))'
}) {
  const { isAnimationActive } = useChartAnimation();
  const gradientId = useId().replace(/:/g, '');
  const series = useMemo(() => normalizeSeries(data), [data]);

  if (!series.some((item) => item.value > 0)) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="chart-shell analytics-chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <defs>
            <linearGradient id={`analyticsArea-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.34} />
              <stop offset="60%" stopColor="var(--cm-blue)" stopOpacity={0.12} />
              <stop offset="100%" stopColor="var(--cm-cyan)" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={analyticsTick} axisLine={false} tickLine={false} minTickGap={12} />
          <YAxis allowDecimals={false} tick={analyticsTick} axisLine={false} tickLine={false} width={34} />
          <Tooltip
            content={<ChartTooltip suffix={suffix} />}
            cursor={{ stroke: 'var(--theme-border, var(--border))', strokeDasharray: '3 3' }}
          />
          <Area
            isAnimationActive={isAnimationActive}
            animationDuration={900}
            animationEasing="ease-out"
            type="monotone"
            dataKey="value"
            name={label}
            stroke={color}
            fill={`url(#analyticsArea-${gradientId})`}
            fillOpacity={1}
            strokeWidth={2}
            activeDot={{ r: 3 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsBarChart({
  data = [],
  label = 'Events',
  suffix = '',
  emptyMessage = 'No data recorded in this period.'
}) {
  const { isAnimationActive } = useChartAnimation();
  const gradientId = useId().replace(/:/g, '');
  const series = useMemo(() => normalizeSeries(data), [data]);

  if (!series.some((item) => item.value > 0)) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="chart-shell analytics-chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
          <defs>
            <linearGradient id={`analyticsBar-${gradientId}`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--cm-violet)" />
              <stop offset="100%" stopColor="var(--cm-cyan)" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={analyticsTick} axisLine={false} tickLine={false} minTickGap={12} />
          <YAxis allowDecimals={false} tick={analyticsTick} axisLine={false} tickLine={false} width={34} />
          <Tooltip
            content={<ChartTooltip suffix={suffix} />}
            cursor={{ fill: 'var(--theme-surface-alt, var(--bg-subtle))' }}
          />
          <Bar
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            dataKey="value"
            name={label}
            fill={`url(#analyticsBar-${gradientId})`}
            radius={[4, 4, 0, 0]}
            maxBarSize={30}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsLanguageChart({ data = [], emptyMessage = 'No language data available.' }) {
  const { isAnimationActive } = useChartAnimation();
  const series = useMemo(
    () =>
      (Array.isArray(data) ? data : [])
        .map((item) => ({ name: item?.name, value: Number(item?.value) || 0 }))
        .filter((item) => item.name && item.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 8),
    [data]
  );

  if (!series.length) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="chart-shell analytics-chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart margin={{ top: 4, right: 4, bottom: 26, left: 4 }}>
          <Pie
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            data={series}
            dataKey="value"
            nameKey="name"
            innerRadius="50%"
            outerRadius="78%"
            paddingAngle={2}
            stroke="var(--theme-surface, var(--bg-elevated))"
            strokeWidth={2}
          >
            {series.map((entry, index) => (
              <Cell key={entry.name} fill={THEME_SERIES_COLORS[index % THEME_SERIES_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip suffix=" files" />} />
          <Legend wrapperStyle={{ fontSize: 10 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function RepositorySizeTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const files = payload.find((entry) => entry.dataKey === 'files')?.value || 0;
  const chunks = payload.find((entry) => entry.dataKey === 'chunks')?.value || 0;
  const bytes = payload.find((entry) => entry.dataKey === 'bytes')?.value || payload[0]?.payload?.bytes || 0;

  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span style={{ display: 'block' }}>Files: {files}</span>
      <span style={{ display: 'block' }}>Chunks: {chunks}</span>
      <span style={{ display: 'block' }}>Size: {formatBytes(bytes)}</span>
    </div>
  );
}

export function AnalyticsRepositorySizeChart({ data = [], emptyMessage = 'No indexed repositories with files yet.' }) {
  const { isAnimationActive } = useChartAnimation();
  const series = useMemo(
    () =>
      (Array.isArray(data) ? data : [])
        .map((item) => ({
          name: item?.name || 'Unnamed repository',
          files: Number(item?.files) || 0,
          chunks: Number(item?.chunks) || 0,
          bytes: Number(item?.bytes) || 0
        }))
        .filter((item) => item.files > 0 || item.chunks > 0)
        .sort((a, b) => b.files - a.files)
        .slice(0, 8),
    [data]
  );

  if (!series.length) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="chart-shell analytics-chart-shell">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} layout="vertical" margin={{ top: 4, right: 14, bottom: 28, left: 6 }}>
          <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
          <XAxis type="number" tick={analyticsTick} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={104} tick={analyticsTick} axisLine={false} tickLine={false} />
          <Tooltip
            content={<RepositorySizeTooltip />}
            cursor={{ fill: 'var(--theme-surface-alt, var(--bg-subtle))' }}
          />
          <Legend wrapperStyle={{ fontSize: 10 }} />
          <Bar
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            dataKey="files"
            name="Files"
            stackId="size"
            fill="var(--theme-primary, var(--accent))"
            maxBarSize={18}
          />
          <Bar
            isAnimationActive={isAnimationActive}
            animationDuration={820}
            animationEasing="ease-out"
            dataKey="chunks"
            name="Chunks"
            stackId="size"
            fill="var(--theme-accent, var(--chart-3))"
            radius={[0, 4, 4, 0]}
            maxBarSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function UsageTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((entry) => entry.dataKey !== 'total' && Number(entry.value) > 0);
  const total = rows.reduce((sum, entry) => sum + Number(entry.value || 0), 0);

  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      <span style={{ display: 'block' }}>
        Total: <strong style={{ display: 'inline' }}>{total}</strong>
      </span>
      {rows.map((entry) => (
        <span key={entry.dataKey} style={{ display: 'block' }}>
          {entry.name}: <strong style={{ display: 'inline' }}>{entry.value}</strong>
        </span>
      ))}
    </div>
  );
}

export function AnalyticsUsageTrendChart({ data = [], emptyMessage = 'No workspace events recorded in this period.' }) {
  const { isAnimationActive } = useChartAnimation();
  const series = useMemo(
    () =>
      (Array.isArray(data) ? data : [])
        .map((item) => {
          const row = { name: item?.name, key: item?.key };
          let total = 0;
          for (const category of ANALYTICS_CATEGORIES) {
            const value = Number(item?.[category.key]) || 0;
            row[category.key] = value;
            total += value;
          }
          return { ...row, total };
        })
        .filter((row) => row.total > 0),
    [data]
  );

  if (!series.length) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="chart-shell analytics-chart-shell analytics-chart-shell-tall">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 12, bottom: 34, left: -16 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={analyticsTick} axisLine={false} tickLine={false} minTickGap={12} />
          <YAxis allowDecimals={false} tick={analyticsTick} axisLine={false} tickLine={false} width={34} />
          <Tooltip
            content={<UsageTooltip />}
            cursor={{ fill: 'var(--theme-surface-alt, var(--bg-subtle))' }}
          />
          <Legend wrapperStyle={{ fontSize: 10 }} />
          {ANALYTICS_CATEGORIES.map((category) => (
            <Bar
              isAnimationActive={isAnimationActive}
              animationDuration={860}
              animationEasing="ease-out"
              key={category.key}
              dataKey={category.key}
              name={category.label}
              stackId="usage"
              fill={category.color}
              maxBarSize={34}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
