import React from 'react';

export default function ProgressBar({ value = 0, tone = 'accent', size = 'md', label, showValue = false }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`progress-wrap progress-${size}`}>
      {label || showValue ? (
        <div className="progress-meta">
          <span>{label}</span>
          {showValue ? <span>{Math.round(clamped)}%</span> : null}
        </div>
      ) : null}
      <div
        className={`progress progress-${tone}`}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="progress-bar" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
