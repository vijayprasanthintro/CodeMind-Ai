import React, { useEffect, useRef } from 'react';

const PHI = (1 + Math.sqrt(5)) / 2;

// Icosahedron vertices (normalized later) and edge pairs.
const RAW_VERTICES = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]
];
const FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
];
const EDGES = [...new Set(FACES.flatMap((face) => {
  const pairs = [[face[0], face[1]], [face[1], face[2]], [face[2], face[0]]];
  return pairs.map(([a, b]) => (a < b ? `${a}:${b}` : `${b}:${a}`));
}))].map((key) => key.split(':').map(Number));

const VERTICES = RAW_VERTICES.map(([x, y, z]) => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
});

function lowPower() {
  if (typeof navigator === 'undefined') return false;
  return (navigator.hardwareConcurrency || 8) <= 2 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

function hexToRgba(hex, alpha) {
  const value = String(hex || '').trim();
  const match = value.match(/^#?([0-9a-f]{6})$/i);
  if (!match) return `rgba(124, 108, 255, ${alpha})`;
  const num = parseInt(match[1], 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    primary: styles.getPropertyValue('--accent').trim() || '#7C6CFF',
    accent: styles.getPropertyValue('--cm-cyan').trim() || '#3DD6F5',
    secondary: styles.getPropertyValue('--accent-hover').trim() || '#9486FF'
  };
}

/**
 * Holographic 3D core — a real-time projected wireframe icosahedron with
 * orbit rings, a particle shell and pointer parallax. Rendered on a 2D
 * canvas so it stays lightweight, theme-reactive and easy to clean up.
 */
export default function HoloCore({ className = '', variant = 'hero' }) {
  const canvasRef = useRef(null);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext('2d');
    if (!context) return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let reduced = Boolean(motionQuery?.matches);
    const power = lowPower() || variant === 'mini';
    let palette = readPalette();
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTimestamp = 0;
    let elapsed = 0;
    let rotation = 0.6;
    let tilt = -0.35;

    const particleCount = power ? 40 : 110;
    const particles = Array.from({ length: particleCount }, () => ({
      theta: Math.random() * Math.PI * 2,
      phi: Math.acos(2 * Math.random() - 1),
      radius: 1.28 + Math.random() * 0.5,
      speed: 0.12 + Math.random() * 0.3,
      size: 0.6 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2
    }));

    function project([x, y, z], angleA, angleB, distance) {
      // Rotate around Y then X.
      const cosA = Math.cos(angleA);
      const sinA = Math.sin(angleA);
      let rx = x * cosA + z * sinA;
      let rz = -x * sinA + z * cosA;
      const cosB = Math.cos(angleB);
      const sinB = Math.sin(angleB);
      const ry = y * cosB - rz * sinB;
      const rz2 = y * sinB + rz * cosB;
      const scale = distance / (distance + rz2 * 1.15);
      return { x: rx * scale, y: ry * scale, depth: rz2 };
    }

    function draw(time) {
      if (!width || !height) return;
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * (variant === 'mini' ? 0.3 : 0.31);
      const distance = 3.4;
      const pointerX = pointer.current.x;
      const pointerY = pointer.current.y;
      const angleA = rotation + pointerX * 0.35;
      const angleB = tilt + pointerY * 0.28;

      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';

      // Ambient halo.
      const halo = context.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.1);
      halo.addColorStop(0, hexToRgba(palette.primary, 0.16));
      halo.addColorStop(0.55, hexToRgba(palette.accent, 0.05));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = halo;
      context.fillRect(0, 0, width, height);

      // Icosahedron wireframe.
      const projected = VERTICES.map((vertex) => project(vertex, angleA, angleB, distance));
      context.lineWidth = 1;
      for (const [a, b] of EDGES) {
        const pa = projected[a];
        const pb = projected[b];
        const alpha = 0.16 + ((pa.depth + pb.depth + 2) / 4) * 0.5;
        context.strokeStyle = hexToRgba(palette.primary, Math.min(0.85, alpha));
        context.beginPath();
        context.moveTo(cx + pa.x * radius, cy + pa.y * radius);
        context.lineTo(cx + pb.x * radius, cy + pb.y * radius);
        context.stroke();
      }

      // Face-fill shimmer: a few translucent faces nearest the camera.
      for (const face of FACES) {
        const depth = (projected[face[0]].depth + projected[face[1]].depth + projected[face[2]].depth) / 3;
        if (depth > 0.25) continue;
        context.fillStyle = hexToRgba(palette.accent, 0.05 + (-depth) * 0.05);
        context.beginPath();
        face.forEach((index, pointIndex) => {
          const p = projected[index];
          const px = cx + p.x * radius;
          const py = cy + p.y * radius;
          if (pointIndex === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        });
        context.closePath();
        context.fill();
      }

      // Orbit rings (two tilted circles).
      const rings = [
        { tilt: 0.9, radius: 1.32, color: palette.secondary, alpha: 0.4, speed: 0.35 },
        { tilt: -0.5, radius: 1.55, color: palette.accent, alpha: 0.28, speed: -0.22 }
      ];
      for (const ring of rings) {
        const ringAngle = time * ring.speed;
        context.strokeStyle = hexToRgba(ring.color, ring.alpha);
        context.lineWidth = 1;
        context.beginPath();
        const segments = 72;
        for (let i = 0; i <= segments; i += 1) {
          const t = (i / segments) * Math.PI * 2 + ringAngle;
          const px = Math.cos(t) * ring.radius;
          const py = Math.sin(t) * ring.radius * Math.cos(ring.tilt);
          const pz = Math.sin(t) * ring.radius * Math.sin(ring.tilt);
          const p = project([px, py, pz], angleA, angleB, distance);
          const sx = cx + p.x * radius;
          const sy = cy + p.y * radius;
          if (i === 0) context.moveTo(sx, sy);
          else context.lineTo(sx, sy);
        }
        context.stroke();
      }

      // Particle shell.
      for (const particle of particles) {
        const twinkle = 0.5 + Math.sin(time * 1.6 + particle.phase) * 0.5;
        const p = project(
          [
            Math.sin(particle.phi) * Math.cos(particle.theta + time * particle.speed * 0.4),
            Math.cos(particle.phi),
            Math.sin(particle.phi) * Math.sin(particle.theta + time * particle.speed * 0.4)
          ],
          angleA,
          angleB,
          distance
        );
        const rad = particle.radius * (variant === 'mini' ? 1.15 : 1);
        const sx = cx + p.x * radius * rad;
        const sy = cy + p.y * radius * rad;
        const size = particle.size * (0.7 + twinkle * 0.6);
        const gradient = context.createRadialGradient(sx, sy, 0, sx, sy, size * 3);
        gradient.addColorStop(0, hexToRgba(palette.primary, 0.5 * twinkle + 0.2));
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(sx, sy, size * 3, 0, Math.PI * 2);
        context.fill();
      }

      // Core glow dot.
      const coreGradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius * 0.5);
      coreGradient.addColorStop(0, hexToRgba(palette.accent, 0.5));
      coreGradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = coreGradient;
      context.beginPath();
      context.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
      context.fill();

      context.globalCompositeOperation = 'source-over';
      context.globalAlpha = 1;
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(elapsed);
    }

    function animate(timestamp) {
      if (reduced || document.visibilityState === 'hidden') return;
      if (timestamp - lastTimestamp < 1000 / 50) {
        frame = window.requestAnimationFrame(animate);
        return;
      }
      const delta = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
      lastTimestamp = timestamp;
      elapsed += delta;
      rotation += delta * 0.28;
      tilt += delta * 0.11;
      draw(elapsed);
      frame = window.requestAnimationFrame(animate);
    }

    function start() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTimestamp = 0;
      if (reduced) {
        rotation = 0.9;
        draw(elapsed);
        return;
      }
      frame = window.requestAnimationFrame(animate);
    }

    function refreshPalette() {
      palette = readPalette();
      draw(elapsed);
    }

    function handlePointer(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.current = {
        x: ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        y: ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1
      };
    }

    function handlePointerLeave() {
      pointer.current = { x: 0, y: 0 };
    }

    function handleMotionChange(event) {
      reduced = event.matches;
      start();
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible' && !reduced) start();
      else window.cancelAnimationFrame(frame);
    }

    refreshPalette();
    resize();
    start();

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    const themeObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(refreshPalette) : null;
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-design'] });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    if (!power) {
      canvas.addEventListener('pointermove', handlePointer);
      canvas.addEventListener('pointerleave', handlePointerLeave);
    }
    motionQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      themeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('pointermove', handlePointer);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      className={`holo-core holo-core--${variant} ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
