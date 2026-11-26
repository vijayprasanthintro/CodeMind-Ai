import React from 'react';

export default function Badge({ children, tone = 'neutral', dot = false, className = '', title }) {
  return (
    <span className={`badge badge-${tone} ${className}`} title={title}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}
