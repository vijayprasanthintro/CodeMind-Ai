import React from 'react';

/**
 * Decorative processing indicator. Render it only while a real AI request is
 * in flight; callers own the lifecycle so it disappears on the first response.
 */
export default function ThinkingDots({ label = 'CodeMind is thinking', compact = false }) {
  return (
    <div
      className={`thinking-dots aurora-thinking${compact ? ' thinking-dots--compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{label}…</span>
      <span className="thinking-dot aurora-typing-dot aurora-typing-dot--1" />
      <span className="thinking-dot thinking-dot--2 aurora-typing-dot aurora-typing-dot--2" />
      <span className="thinking-dot thinking-dot--3 aurora-typing-dot aurora-typing-dot--3" />
    </div>
  );
}
