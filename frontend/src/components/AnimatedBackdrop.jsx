import React, { Suspense, useMemo } from 'react';

const ParticleWave = React.lazy(() => import('./ParticleWave'));

function prefersLowPower() {
  if (typeof window === 'undefined') return false;
  const cores = window.navigator?.hardwareConcurrency;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  return (typeof cores === 'number' && cores <= 2) || Boolean(coarse);
}

/**
 * Lightweight ambient background. CSS layers provide the base atmosphere and
 * the optional canvas particle layer adds the real flowing wave where requested.
 */
export default function AnimatedBackdrop({ variant = 'hero', className = '', particle = false }) {
  const lowPower = useMemo(prefersLowPower, []);
  const variants = String(variant)
    .split(/\s+/)
    .filter(Boolean)
    .map((name) => `animated-backdrop--${name}`)
    .join(' ');

  return (
    <div
      className={`animated-backdrop ${variants}${lowPower ? ' is-light' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      {particle ? (
        <Suspense fallback={null}>
          <ParticleWave className="particle-wave--surface" />
        </Suspense>
      ) : null}
      <div className="ambient-grid" />
      <div className="ambient-orb orb-one" />
      <div className="ambient-orb orb-two" />
      <div className="ambient-wave wave-one" />
      <div className="ambient-wave wave-two" />
      <div className="ambient-wave wave-three" />
      <div className="light-trail trail-one" />
      <div className="light-trail trail-two" />
      <svg className="particle-field" viewBox="0 0 1200 360" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="particle-gradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--theme-primary)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--theme-primary)" stopOpacity="0.8" />
            <stop offset="100%" stopColor="var(--theme-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="particle-stream stream-one">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
            <circle key={index} cx={80 + index * 145} cy={90 + Math.sin(index * 0.8) * 34} r={index % 3 === 0 ? 2.5 : 1.6} />
          ))}
        </g>
        <g className="particle-stream stream-two">
          {[0, 1, 2, 3, 4, 5, 6].map((index) => (
            <circle key={index} cx={40 + index * 180} cy={250 + Math.cos(index * 0.7) * 30} r={index % 2 ? 1.7 : 2.4} />
          ))}
        </g>
      </svg>
    </div>
  );
}
