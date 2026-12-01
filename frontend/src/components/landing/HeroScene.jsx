import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const HeroSceneCanvas = lazy(() => import('./HeroSceneCanvas'));

function supportsWebGL() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (error) {
    return false;
  }
}

function lowPowerDevice() {
  if (typeof navigator === 'undefined') return true;
  const cores = navigator.hardwareConcurrency || 4;
  const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  return cores <= 2 || Boolean(coarse);
}

function SceneFallback() {
  return (
    <div className="aurora-scene-fallback" aria-hidden="true">
      <span className="aurora-scene-ring aurora-scene-ring-a" />
      <span className="aurora-scene-ring aurora-scene-ring-b" />
      <span className="aurora-scene-core" />
      {Array.from({ length: 10 }).map((_, index) => (
        <i key={index} style={{ '--i': index }} />
      ))}
    </div>
  );
}

export default function HeroScene({ className = '' }) {
  const reduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(supportsWebGL() && !lowPowerDevice());
  }, []);

  return (
    <div className={`aurora-scene ${className}`.trim()} aria-hidden="true">
      {enabled ? (
        <Suspense fallback={<SceneFallback />}>
          <HeroSceneCanvas reduced={Boolean(reduced)} />
        </Suspense>
      ) : (
        <SceneFallback />
      )}
    </div>
  );
}
