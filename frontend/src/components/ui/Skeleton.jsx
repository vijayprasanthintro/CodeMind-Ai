import React from 'react';

export function Skeleton({ width = '100%', height = 14, className = '', circle = false }) {
  return (
    <span
      className={`skeleton ${circle ? 'skeleton-circle' : ''} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="card skeleton-card">
      <Skeleton width="42%" height={18} />
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} width={index === lines - 1 ? '65%' : '92%'} height={12} />
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading workspace' }) {
  return (
    <div className="page-loader">
      <div className="page-loader-mark">
        <span />
        <span />
        <span />
      </div>
      <p>{label}</p>
    </div>
  );
}
