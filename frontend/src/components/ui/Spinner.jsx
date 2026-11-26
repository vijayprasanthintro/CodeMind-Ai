import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Spinner({ size = 20, className = '', label }) {
  return (
    <span className={`spinner ${className}`} role={label ? 'status' : undefined} aria-label={label}>
      <Loader2 size={size} className="spin" />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
