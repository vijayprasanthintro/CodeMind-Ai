import React, { Suspense } from 'react';

function loadChart(name) {
  return React.lazy(() =>
    import('./Charts').then((module) => ({ default: module[name] }))
  );
}

function ChartFallback() {
  return (
    <div className="chart-shell chart-skeleton" aria-hidden="true">
      <span className="skeleton chart-skeleton-bar" />
    </div>
  );
}

function deferred(name) {
  const LazyChart = loadChart(name);
  return function LazyChartBoundary(props) {
    return (
      <Suspense fallback={<ChartFallback />}>
        <LazyChart {...props} />
      </Suspense>
    );
  };
}

export const RepositoryStatusChart = deferred('RepositoryStatusChart');
export const RepositoryStatusLegend = deferred('RepositoryStatusLegend');
export const LanguageBarChart = deferred('LanguageBarChart');
export const ActivityAreaChart = deferred('ActivityAreaChart');
export const LanguageDonut = deferred('LanguageDonut');
export const FileSizeBarChart = deferred('FileSizeBarChart');
export const AnalyticsAreaChart = deferred('AnalyticsAreaChart');
export const AnalyticsBarChart = deferred('AnalyticsBarChart');
export const AnalyticsLanguageChart = deferred('AnalyticsLanguageChart');
export const AnalyticsRepositorySizeChart = deferred('AnalyticsRepositorySizeChart');
export const AnalyticsUsageTrendChart = deferred('AnalyticsUsageTrendChart');
