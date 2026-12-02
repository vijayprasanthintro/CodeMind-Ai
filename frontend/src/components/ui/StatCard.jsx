import React, { useEffect, useRef, useState } from 'react';

function formatCount(value, template, group) {
  const decimals = template.includes('.') ? template.split('.')[1].replace(/[^0-9]/g, '').length : 0;
  if (group || value >= 1000) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }
  return value.toFixed(decimals);
}

export default function StatCard({ icon: Icon, label, value, hint, accent = 'indigo', loading = false }) {
  const displayRef = useRef(0);
  const [display, setDisplay] = useState(loading ? '—' : value);

  useEffect(() => {
    if (loading) {
      setDisplay('—');
      return undefined;
    }

    const text = String(value ?? '');
    const match = text.match(/^([^0-9]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
    if (!match) {
      setDisplay(text);
      return undefined;
    }

    const [, prefix, numberText, suffix] = match;
    const target = Number(numberText.replace(/,/g, ''));
    if (!Number.isFinite(target)) {
      setDisplay(text);
      return undefined;
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || document.visibilityState === 'hidden') {
      displayRef.current = target;
      setDisplay(text);
      return undefined;
    }

    const from = displayRef.current;
    const group = numberText.includes(',');
    const started = performance.now();
    const duration = 620;
    let frame = 0;

    const tick = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (target - from) * eased;
      setDisplay(`${prefix}${formatCount(current, numberText, group)}${suffix}`);
      if (progress < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        displayRef.current = target;
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, loading]);

  return (
    <div className={`stat-card accent-${accent}`}>
      <div className="stat-card-top">
        <span className="stat-icon">{Icon ? <Icon size={18} /> : null}</span>
        <span className="stat-label">{label}</span>
      </div>
      <div className={`stat-value ${loading ? 'skeleton-text' : ''}`}>{loading ? '—' : display}</div>
      {hint ? <p className="stat-hint">{hint}</p> : null}
    </div>
  );
}
