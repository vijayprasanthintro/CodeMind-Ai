import React from 'react';

export default function Logo({ size = 30, showText = true, className = '' }) {
  return (
    <span className={`logo ${className}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#10150F" />
        <path d="M22 20L12 32L22 44" stroke="#E6E4DA" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M42 20L52 32L42 44" stroke="#E6E4DA" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M36 16L28 48" stroke="#7C6CFF" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {showText ? (
        <span className="logo-text">
          CodeMind<span> AI</span>
        </span>
      ) : null}
    </span>
  );
}
