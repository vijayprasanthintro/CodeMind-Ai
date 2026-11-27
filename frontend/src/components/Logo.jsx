import React from 'react';

export default function Logo({ size = 30, showText = true, className = '' }) {
  return (
    <span className={`logo ${className}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#0B1220" />
        <path d="M22 20L12 32L22 44" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M42 20L52 32L42 44" stroke="#CBD5E1" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 16L28 48" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {showText ? (
        <span className="logo-text">
          CodeMind<span> AI</span>
        </span>
      ) : null}
    </span>
  );
}
