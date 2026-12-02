import React, { useEffect } from 'react';

const GLOW_SELECTOR =
  '.panel, .card, .stat-card, .metric-card, .feature-card, .step-card, .auth-card, ' +
  '.preview-window, .quick-action, .admin-card, .repo-card, .glass-card, .security-card, ' +
  '.landing-cta-inner, .oauth-btn';

/**
 * Delegated pointer spotlight: writes --mx/--my (pointer position relative to
 * the hovered surface) so premium3d.css can paint a soft radial highlight.
 * One listener for the whole app; no per-card React state or re-renders.
 */
export default function PointerGlow() {
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (window.matchMedia('(pointer: coarse)').matches) return undefined;

    let active = null;
    let rect = null;

    function clear() {
      if (active) {
        active.style.removeProperty('--mx');
        active.style.removeProperty('--my');
        active = null;
        rect = null;
      }
    }

    function onMove(event) {
      const target = event.target;
      const element = target && target.closest ? target.closest(GLOW_SELECTOR) : null;
      if (element !== active) {
        clear();
        active = element;
        if (active) rect = active.getBoundingClientRect();
      }
      if (active && rect) {
        active.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        active.style.setProperty('--my', `${event.clientY - rect.top}px`);
      }
    }

    function onScrollOrResize() {
      if (active) rect = active.getBoundingClientRect();
    }

    document.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      document.removeEventListener('mousemove', onMove);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
      clear();
    };
  }, []);

  return null;
}
