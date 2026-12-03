import React, { useEffect, useRef } from 'react';

const LAYERS = [
  { y: 0.4, amplitude: 0.07, frequency: 0.72, speed: 0.014, depth: 0.5, size: 0.85, alpha: 0.34 },
  { y: 0.57, amplitude: 0.105, frequency: 0.55, speed: 0.022, depth: 0.75, size: 1.1, alpha: 0.55 },
  { y: 0.73, amplitude: 0.085, frequency: 0.88, speed: 0.031, depth: 1, size: 1.4, alpha: 0.76 }
];

function createParticleSprite(color) {
  const sprite = document.createElement('canvas');
  sprite.width = 24;
  sprite.height = 24;
  const context = sprite.getContext('2d');
  if (!context) return sprite;

  const gradient = context.createRadialGradient(12, 12, 0, 12, 12, 12);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.25, color);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 24, 24);
  return sprite;
}

function prefersLowPower() {
  if (typeof navigator === 'undefined') return false;
  return (navigator.hardwareConcurrency || 8) <= 2 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

/**
 * Layered, flowing particle wave rendered with canvas + requestAnimationFrame.
 * The canvas is decorative, pointer-transparent, theme-reactive and fully cleaned up.
 */
export default function ParticleWave({ className = '' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext('2d');
    if (!context) return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const lowPower = prefersLowPower();
    let reducedMotion = Boolean(motionQuery?.matches);
    let width = 0;
    let height = 0;
    let frame = 0;
    let elapsed = 0;
    let lastTimestamp = 0;
    let isVisible = true;
    let particles = [];
    let paletteKey = '';
    let sprites = [];

    function refreshPalette() {
      const styles = getComputedStyle(document.documentElement);
      const primary = styles.getPropertyValue('--accent').trim() || '#7C6CFF';
      const accent = styles.getPropertyValue('--cm-cyan').trim() || '#3DD6F5';
      const secondary = styles.getPropertyValue('--accent-hover').trim() || '#9486FF';
      const nextKey = `${primary}|${accent}|${secondary}`;
      if (nextKey === paletteKey) return;
      paletteKey = nextKey;
      sprites = [createParticleSprite(primary), createParticleSprite(accent), createParticleSprite(secondary)];
      draw(elapsed);
    }

    function buildParticles() {
      const narrow = width < 640;
      const mobileCap = narrow ? 260 : 0;
      const max = lowPower ? 240 : 640;
      const min = lowPower ? 80 : narrow ? 140 : 240;
      const density = narrow ? 1600 : 1400;
      const target = Math.min(max, Math.max(min, Math.round((width * height) / density)));
      const count = mobileCap ? Math.min(mobileCap, target) : target;
      particles = Array.from({ length: count }, (_unused, index) => ({
        layerIndex: index % LAYERS.length,
        baseX: Math.random(),
        phase: Math.random() * Math.PI * 2,
        offset: (Math.random() - 0.5) * 30,
        size: 0.45 + Math.random() * 1.25,
        alpha: 0.45 + Math.random() * 0.55,
        sprite: index % Math.max(sprites.length, 1)
      }));
    }

    function draw(time) {
      if (!width || !height || !sprites.length) return;
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';

      for (const particle of particles) {
        const layer = LAYERS[particle.layerIndex];
        const x = ((particle.baseX * width + time * layer.speed * width) % (width + 96)) - 48;
        const normalizedX = x / width;
        const wave =
          Math.sin(normalizedX * Math.PI * 2 * layer.frequency + particle.phase + time * 0.28) *
          layer.amplitude *
          height;
        const ripple =
          Math.sin(normalizedX * Math.PI * 3.4 + particle.phase * 1.7 - time * 0.19) *
          layer.amplitude *
          height *
          0.32;
        const y = height * layer.y + wave + ripple + particle.offset * layer.depth;
        const depthSize = particle.size * layer.size * (1 + layer.depth * 0.2);
        const flicker = 0.78 + Math.sin(time * 1.4 + particle.phase * 2) * 0.22;
        context.globalAlpha = Math.max(0, Math.min(1, particle.alpha * layer.alpha * flicker));
        context.drawImage(sprites[particle.sprite], x - depthSize, y - depthSize, depthSize * 2, depthSize * 2);
      }

      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || window.innerWidth);
      height = Math.max(1, rect.height || window.innerHeight);
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      buildParticles();
      draw(elapsed);
    }

    function animate(timestamp) {
      if (reducedMotion || !isVisible || document.visibilityState === 'hidden') return;
      if (timestamp - lastTimestamp < 1000 / 30) {
        frame = window.requestAnimationFrame(animate);
        return;
      }
      const delta = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
      lastTimestamp = timestamp;
      elapsed += delta;
      draw(elapsed);
      frame = window.requestAnimationFrame(animate);
    }

    function start() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      lastTimestamp = 0;
      if (reducedMotion) {
        draw(elapsed);
        return;
      }
      if (!isVisible || document.visibilityState === 'hidden') return;
      frame = window.requestAnimationFrame(animate);
    }

    function handleMotionChange(event) {
      reducedMotion = event.matches;
      start();
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible' && isVisible && !reducedMotion) start();
      else window.cancelAnimationFrame(frame);
    }

    function handleIntersection(entries) {
      isVisible = entries.some((entry) => entry.isIntersecting);
      if (isVisible) start();
      else window.cancelAnimationFrame(frame);
    }

    refreshPalette();
    resize();
    start();

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(handleIntersection) : null;
    visibilityObserver?.observe(canvas);
    const themeObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(refreshPalette) : null;
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-design'] });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery?.addEventListener?.('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      visibilityObserver?.disconnect();
      themeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className={`particle-wave ${className}`.trim()} aria-hidden="true" />;
}
