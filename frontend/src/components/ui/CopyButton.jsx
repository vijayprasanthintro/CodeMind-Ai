import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CopyButton({ value, label = 'Copy', className = '', size = 14 }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value || '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      setCopied(false);
    }
  };

  return (
    <button type="button" className={`copy-btn ${className}`} onClick={copy} aria-label={copied ? 'Copied' : label}>
      {copied ? <Check size={size} /> : <Copy size={size} />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}
