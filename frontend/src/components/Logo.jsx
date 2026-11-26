import React, { useId } from 'react';

export default function Logo({ size = 30, showText = true, className = '' }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradientId = `cm-gradient-${rawId}`;

  return (
    <span className={`logo ${className}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" />
            <stop offset="0.55" stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#0B1220" stroke={`url(#${gradientId})`} strokeWidth="2" />
        <path d="M22 20L12 32L22 44" stroke={`url(#${gradientId})`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M42 20L52 32L42 44" stroke={`url(#${gradientId})`} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 16L28 48" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {showText ? (
        <span className="logo-text">
          CodeMind<span> AI</span>
        </span>
      ) : null}
    </span>
  );
}
