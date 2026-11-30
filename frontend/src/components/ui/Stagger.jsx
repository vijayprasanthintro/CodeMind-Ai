import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { fadeUp, staggerContainer } from './motion';

export function Stagger({ className = '', children, ...props }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={`cm-stagger ${className}`.trim()}
      variants={reduceMotion ? undefined : staggerContainer}
      initial={reduceMotion ? false : 'hidden'}
      animate={reduceMotion ? false : 'show'}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function Reveal({ as = 'div', className = '', delay = 0, children, ...props }) {
  const reduceMotion = useReducedMotion();
  const Component = motion[as] || motion.div;

  return (
    <Component
      className={className}
      variants={reduceMotion ? undefined : fadeUp}
      initial={reduceMotion ? false : 'hidden'}
      animate={reduceMotion ? false : 'show'}
      custom={delay}
      {...props}
    >
      {children}
    </Component>
  );
}
