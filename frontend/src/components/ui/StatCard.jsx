import React from 'react';

export default function StatCard({ icon: Icon, label, value, hint, accent = 'indigo', loading = false }) {
  return (
    <div className={`stat-card accent-${accent}`}>
      <div className="stat-card-top">
        <span className="stat-icon">{Icon ? <Icon size={18} /> : null}</span>
        <span className="stat-label">{label}</span>
      </div>
      <div className={`stat-value ${loading ? 'skeleton-text' : ''}`}>{loading ? '—' : value}</div>
      {hint ? <p className="stat-hint">{hint}</p> : null}
    </div>
  );
}
