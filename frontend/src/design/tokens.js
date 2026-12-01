/**
 * Tailwind-compatible theme export.
 * The current app is CSS-first and does not ship Tailwind, but this object
 * mirrors the CSS custom properties in styles/tokens.css so a Tailwind
 * config can consume the same source of truth without changing components.
 */
export const tokens = {
  fontFamily: {
    sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
    mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
  },
  colors: {
    canvas: 'var(--cm-bg)',
    surface: 'var(--cm-surface)',
    raised: 'var(--cm-surface-raised)',
    glass: 'var(--cm-glass)',
    violet: 'var(--cm-violet)',
    blue: 'var(--cm-blue)',
    cyan: 'var(--cm-cyan)',
    pink: 'var(--cm-pink)',
    text: 'var(--cm-text)',
    muted: 'var(--cm-muted)'
  },
  borderRadius: {
    xs: 'var(--cm-radius-xs)',
    sm: 'var(--cm-radius-sm)',
    md: 'var(--cm-radius-md)',
    lg: 'var(--cm-radius-lg)',
    xl: 'var(--cm-radius-xl)',
    full: 'var(--cm-radius-full)'
  },
  boxShadow: {
    xs: 'var(--cm-shadow-xs)',
    sm: 'var(--cm-shadow-sm)',
    md: 'var(--cm-shadow-md)',
    lg: 'var(--cm-shadow-lg)',
    glow: 'var(--cm-glow)'
  },
  backgroundImage: {
    'cm-gradient': 'var(--cm-gradient)',
    'cm-gradient-soft': 'var(--cm-gradient-soft)',
    'cm-noise': 'var(--cm-noise)'
  },
  spacing: {
    1: 'var(--cm-space-1)',
    2: 'var(--cm-space-2)',
    3: 'var(--cm-space-3)',
    4: 'var(--cm-space-4)',
    5: 'var(--cm-space-5)',
    6: 'var(--cm-space-6)',
    7: 'var(--cm-space-7)',
    8: 'var(--cm-space-8)',
    9: 'var(--cm-space-9)',
    10: 'var(--cm-space-10)'
  }
};

export const tailwindTheme = {
  extend: tokens
};

export default tailwindTheme;
