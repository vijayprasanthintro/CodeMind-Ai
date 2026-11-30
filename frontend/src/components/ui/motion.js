// Shared Framer Motion variants for the CodeMind AI design system.
// Durations and easing mirror the CSS foundation tokens.

export const CM_EASE = [0.22, 1, 0.36, 1];

export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.44, ease: CM_EASE, delay }
  }),
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: CM_EASE }
  }
};

export const pageVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.36, ease: CM_EASE }
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.18, ease: CM_EASE }
  }
};

export const staggerContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 }
  }
};

export const modalOverlayVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, ease: CM_EASE } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: CM_EASE } }
};

export const modalVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.26, ease: CM_EASE } },
  exit: { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16, ease: CM_EASE } }
};

export const messageVariants = {
  hidden: { opacity: 0, y: 10 },
  show: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: CM_EASE, delay }
  })
};

export const typingDotVariants = {
  hidden: { opacity: 0.25, y: 0 },
  show: (index = 0) => ({
    opacity: [0.25, 1, 0.25],
    y: [0, -3, 0],
    transition: {
      duration: 1.2,
      ease: 'easeInOut',
      repeat: Infinity,
      delay: index * 0.15
    }
  })
};
