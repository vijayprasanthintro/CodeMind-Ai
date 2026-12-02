import React, { useCallback, useRef } from 'react';

/**
 * Pointer-tracked 3D tilt wrapper. Only active on precise pointers
 * (mouse/trackpad) and never under prefers-reduced-motion. Uses a single
 * rAF-throttled transform update — no React state, no layout thrash.
 */
export default function TiltCard({ children, className = '', max = 7 }) {
  const ref = useRef(null);
  const frame = useRef(0);
  const enabled = useRef(false);

  if (enabled.current === false && typeof window !== 'undefined') {
    enabled.current =
      window.matchMedia?.('(pointer: fine)').matches &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  const apply = useCallback(
    (clientX, clientY) => {
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * max;
      const ry = (px - 0.5) * max;
      node.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(0)`;
      node.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      node.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    },
    [max]
  );

  const onMove = useCallback(
    (event) => {
      if (!enabled.current) return;
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        apply(event.clientX, event.clientY);
      });
    },
    [apply]
  );

  const onLeave = useCallback(() => {
    const node = ref.current;
    if (node) node.style.transform = '';
  }, []);

  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`.trim()}
      onPointerMove={enabled.current ? onMove : undefined}
      onPointerLeave={enabled.current ? onLeave : undefined}
    >
      {children}
    </div>
  );
}
