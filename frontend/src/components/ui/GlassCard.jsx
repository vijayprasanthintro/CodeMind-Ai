import React, { forwardRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { fadeUp } from './motion';

const GlassCard = forwardRef(function GlassCard(
  { as = 'div', className = '', interactive = false, delay = 0, children, ...props },
  ref
) {
  const reduceMotion = useReducedMotion();
  const Component = motion[as] || motion.div;

  return (
    <Component
      ref={ref}
      className={`glass-card ${interactive ? 'glass-card--interactive' : ''} ${className}`.trim()}
      variants={reduceMotion ? undefined : fadeUp}
      initial={reduceMotion ? false : 'hidden'}
      animate={reduceMotion ? false : 'show'}
      custom={delay}
      {...props}
    >
      {children}
    </Component>
  );
});

export default GlassCard;
