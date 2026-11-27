import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { CHART_COLORS } from '../../utils/constants';

const STATUS_COLORS = {
  ready: '#047857',
  failed: '#b91c1c',
  indexing: '#b45309',
  other: '#64748b'
};

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label ? <strong>{label}</strong> : null}
      {payload.map((entry) => (
        <span key={`${entry.dataKey}-${entry.name}`} style={{ display: 'block' }}>
          {entry.name}: <strong style={{ display: 'inline' }}>{entry.value}{suffix}</strong>
        </span>
      ))}
    </div>
  );
}

function EmptyChart({ message }) {
  return <div className="chart-empty">{message}</div>;
}

export function RepositoryStatusChart({ repositories = [] }) {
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
            tick={{ fill: '#8a929e', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={78}
            tick={{ fill: '#5b6472', fontSize: 10.5 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<ChartTooltip suffix=" lines" />} cursor={{ fill: 'var(--bg-subtle)' }} />
          <Bar dataKey="lines" name="Lines" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ActivityAreaChart({ activity = [] }) {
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
            <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1f2937" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#1f2937" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="name" tick={{ fill: '#8a929e', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: '#8a929e', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip suffix=" events" />} />
          <Area
            type="monotone"
            dataKey="events"
            name="Events"
            stroke="#1f2937"
            strokeWidth={1.8}
            fill="url(#activityFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LanguageDonut({ languages = [] }) {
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
              <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip suffix=" lines" />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FileSizeBarChart({ files = [] }) {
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
            tick={{ fill: '#8a929e', fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-18}
            textAnchor="end"
            height={46}
          />
          <YAxis tick={{ fill: '#8a929e', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip suffix=" KB" />} cursor={{ fill: 'var(--bg-subtle)' }} />
          <Bar dataKey="kb" name="Size" fill="#475569" radius={[4, 4, 0, 0]} maxBarSize={34} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
