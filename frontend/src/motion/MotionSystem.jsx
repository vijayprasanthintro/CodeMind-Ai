import React, { useEffect, useMemo, useRef } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  animate
} from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1];

function supportsViewportMotion() {
  return typeof window !== 'undefined' && typeof window.IntersectionObserver !== 'undefined';
}

export function PageTransition({ children, className = '' }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={`route-view ${className}`.trim()}
      initial={reduced ? false : { opacity: 0, y: 12, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={reduced ? undefined : { opacity: 0, y: -8, filter: 'blur(4px)' }}
      transition={{ duration: reduced ? 0 : 0.42, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({ children, delay = 0, y = 18, className = '', as = 'div', ...props }) {
  const reduced = useReducedMotion();
  const Component = motion[as] || motion.div;
  const canObserve = supportsViewportMotion();
  const visibilityProps = canObserve
    ? { whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.16 } }
    : { animate: { opacity: 1, y: 0 } };
  return (
    <Component
      className={className}
      initial={reduced ? false : { opacity: 0, y }}
      {...visibilityProps}
      transition={{ duration: reduced ? 0 : 0.55, delay: reduced ? 0 : delay, ease: EASE }}
      {...props}
    >
      {children}
    </Component>
  );
}

export function Stagger({ children, delay = 0, gap = 0.08, className = '', as = 'div', ...props }) {
  const reduced = useReducedMotion();
  const Component = motion[as] || motion.div;
  const variants = useMemo(
    () => ({
      hidden: {},
      show: { transition: { staggerChildren: reduced ? 0 : gap, delayChildren: reduced ? 0 : delay } }
    }),
    [delay, gap, reduced]
  );
  const item = useMemo(
    () => ({
      hidden: { opacity: 0, y: reduced ? 0 : 14 },
      show: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.46, ease: EASE } }
    }),
    [reduced]
  );
  const useViewport = supportsViewportMotion() && !reduced;
  const visibilityProps = useViewport
    ? { whileInView: 'show', viewport: { once: true, amount: 0.12 } }
    : { animate: 'show' };

  return (
    <Component
      className={className}
      variants={variants}
      initial={reduced ? false : 'hidden'}
      {...visibilityProps}
      {...props}
    >
      {React.Children.map(children, (child) =>
        React.isValidElement(child) ? <motion.div variants={item}>{child}</motion.div> : child
      )}
    </Component>
  );
}

export function FadeItem({ children, className = '' }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: reduced ? 0 : 14 },
        show: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : 0.46, ease: EASE } }
      }}
    >
      {children}
    </motion.div>
  );
}

export function TiltCard({ children, className = '', max = 6, ...props }) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 180, damping: 18 });
  const ref = useRef(null);

  const onPointerMove = (event) => {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(px * max * 2);
    rotateX.set(-py * max * 2);
  };

  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      whileHover={reduced ? undefined : { z: 12 }}
      transition={{ type: 'spring', stiffness: 220, damping: 20 }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function Magnetic({ children, className = '', strength = 0.22, ...props }) {
  const reduced = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 18 });
  const ref = useRef(null);

  const onPointerMove = (event) => {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set((event.clientX - (rect.left + rect.width / 2)) * strength);
    y.set((event.clientY - (rect.top + rect.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      style={{ x, y }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

function extractNumber(value) {
  if (typeof value === 'number') return { prefix: '', suffix: '', value, formatted: true };
  const text = String(value ?? '');
  const match = text.match(/^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  const numeric = Number(match[2].replace(/,/g, ''));
  if (!Number.isFinite(numeric)) return null;
  return { prefix: match[1], suffix: match[3], value: numeric, formatted: match[2].includes(',') };
}

export function CountUp({ value, duration = 1.1, className = '' }) {
  const reduced = useReducedMotion();
  const parsed = extractNumber(value);
  const motionValue = useMotionValue(parsed?.value ?? 0);
  const rounded = useTransform(motionValue, (latest) =>
    parsed?.formatted ? Math.round(latest).toLocaleString() : Number.isInteger(parsed?.value) ? Math.round(latest) : latest.toFixed(1)
  );
  const [display, setDisplay] = React.useState(value);

  useEffect(() => {
    if (!parsed) {
      setDisplay(value);
      return undefined;
    }
    if (reduced) {
      motionValue.set(parsed.value);
      setDisplay(value);
      return undefined;
    }
    const controls = animate(motionValue, parsed.value, { duration, ease: EASE });
    const unsubscribe = rounded.on('change', (latest) => setDisplay(`${parsed.prefix}${latest}${parsed.suffix}`));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [duration, motionValue, parsed?.value, reduced, rounded, value]);

  return <span className={className}>{display}</span>;
}

export function GradientMesh({ className = '' }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={`aurora-gradient-mesh ${className}`.trim()} aria-hidden="true">
      <motion.span
        animate={reduced ? undefined : { x: [0, 30, 0], y: [0, -24, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.span
        animate={reduced ? undefined : { x: [0, -26, 0], y: [0, 28, 0], scale: [1.05, 1, 1.05] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.span
        animate={reduced ? undefined : { opacity: [0.3, 0.55, 0.3] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
    </motion.div>
  );
}

export function GlowOrb({ className = '', size = 120, delay = 0 }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      className={`aurora-glow-orb ${className}`.trim()}
      style={{ width: size, height: size }}
      animate={reduced ? undefined : { y: [0, -16, 0], scale: [1, 1.06, 1], opacity: [0.5, 0.82, 0.5] }}
      transition={{ duration: 8, delay, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    />
  );
}

export { AnimatePresence, motion, useReducedMotion };
