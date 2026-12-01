import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'cm_theme';
const REFRESH_INTERVAL_MS = 60000;

const FALLBACK_DESIGN = {
  preset: 'obsidian-glass',
  activeTheme: 'obsidian-glass',
  label: 'Obsidian Glass',
  description: 'Deep navy glass with a signature violet-to-cyan ambient gradient.',
  identity: {
    style: 'Deep navy glass with violet-to-cyan light',
    animationStyle: 'Layered gradient mesh, parallax particles and elegant page reveals',
    palette: ['#050713', '#080D1B', '#10172A', '#8B35FF', '#00E5FF', '#E54BFF']
  },
  glass: { blur: '22px', background: 'rgba(20, 30, 60, 0.58)', border: 'rgba(173, 143, 255, 0.22)' },
  motion: { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', float: true, glow: true, reveal: 'glass-rise', hoverLift: -4 },
  tokens: {
    dark: {
      primary: '#8B35FF', accent: '#00E5FF', background: '#050713', surface: '#10172A', surfaceAlt: '#080D1B',
      border: '#253252', text: '#F7F8FF', muted: '#A7B2CE', foreground: '#F7F8FF', surfaceSecondary: '#0C1223',
      card: 'rgba(20, 30, 60, 0.58)', cardBorder: 'rgba(173, 143, 255, 0.22)', sidebarBackground: '#070A16',
      navbarBackground: 'rgba(8, 13, 27, 0.82)', secondary: '#00E5FF', buttonBackground: '#8B35FF', buttonText: '#FFFFFF',
      shadow: '0 28px 80px rgba(0, 0, 0, 0.46)', glassBackground: 'rgba(20, 30, 60, 0.58)',
      glassBorder: 'rgba(173, 143, 255, 0.22)', glassBlur: '22px',
      chartSeries: '#8B35FF, #00E5FF, #286BFF, #E54BFF, #34D399, #60A5FA',
      inputBackground: 'rgba(5, 7, 19, 0.72)', modalBackground: 'rgba(8, 13, 27, 0.94)',
      hoverElevation: '0 24px 64px rgba(139, 53, 255, 0.26)'
    },
    light: {
      primary: '#6D28D9', accent: '#0891B2', background: '#F6F8FF', surface: '#FFFFFF', surfaceAlt: '#EDF2FF',
      border: '#D8D5F5', text: '#0B1220', muted: '#5C6B86', foreground: '#0B1220', surfaceSecondary: '#F1EEFF',
      card: 'rgba(255, 255, 255, 0.86)', cardBorder: 'rgba(109, 40, 217, 0.18)', sidebarBackground: '#F4F1FF',
      navbarBackground: 'rgba(255, 255, 255, 0.86)', secondary: '#0891B2', buttonBackground: '#6D28D9',
      buttonText: '#FFFFFF', shadow: '0 24px 64px rgba(15, 23, 42, 0.12)',
      glassBackground: 'rgba(255, 255, 255, 0.76)', glassBorder: 'rgba(109, 40, 217, 0.18)', glassBlur: '18px',
      chartSeries: '#6D28D9, #0891B2, #2563EB, #C026D3, #059669, #4F46E5',
      inputBackground: 'rgba(255, 255, 255, 0.9)', modalBackground: 'rgba(255, 255, 255, 0.95)',
      hoverElevation: '0 18px 48px rgba(109, 40, 217, 0.18)'
    }
  }
};

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function chartColors(palette) {
  const raw = typeof palette === 'string'
    ? palette.split(',')
    : ['#38bdf8', '#22d3ee', '#60a5fa', '#818cf8', '#34d399', '#93c5fd'];
  const colors = raw.map((value) => String(value).trim()).filter(Boolean).slice(0, 6);
  while (colors.length < 6) colors.push(colors[colors.length % Math.max(colors.length, 1)] || '#8a97a4');
  return colors;
}

function applyDesign(design, mode) {
  if (typeof document === 'undefined') return;
  const palette = design?.tokens?.[mode] || FALLBACK_DESIGN.tokens[mode] || FALLBACK_DESIGN.tokens.dark;
  const identity = design?.identity || FALLBACK_DESIGN.identity;
  const motion = design?.motion || FALLBACK_DESIGN.motion;
  const glass = design?.glass || FALLBACK_DESIGN.glass;
  const root = document.documentElement;
  const style = root.style;
  const colors = chartColors(palette.chartSeries);
  const softPrimary = `color-mix(in srgb, ${palette.primary} 14%, transparent)`;
  const strongPrimary = `color-mix(in srgb, ${palette.primary} 72%, ${mode === 'dark' ? 'white' : 'black'})`;
  const glassBackground = palette.glassBackground || glass.background || palette.surface;
  const glassBorder = palette.glassBorder || glass.border || palette.border;
  const glassBlur = palette.glassBlur || glass.blur || '18px';
  const card = palette.card || palette.surface;
  const cardBorder = palette.cardBorder || palette.border;
  const foreground = palette.foreground || palette.text;
  const surfaceSecondary = palette.surfaceSecondary || palette.surfaceAlt;

  const variables = {
    // Explicitly requested global design tokens.
    '--background': palette.background,
    '--foreground': foreground,
    '--surface': palette.surface,
    '--surface-secondary': surfaceSecondary,
    '--card': card,
    '--card-border': cardBorder,
    '--sidebar-background': palette.sidebarBackground || palette.surface,
    '--navbar-background': palette.navbarBackground || glassBackground,
    '--primary': palette.primary,
    '--secondary': palette.secondary || palette.accent,
    '--muted': palette.muted,
    '--border': palette.border,
    '--shadow': palette.shadow || '0 18px 48px rgba(0, 0, 0, 0.35)',
    '--glass-background': glassBackground,
    '--glass-border': glassBorder,
    '--glass-blur': glassBlur,
    '--chart-series': colors.join(', '),
    '--button-background': palette.buttonBackground || palette.primary,
    '--button-text': palette.buttonText || palette.background,
    '--input-background': palette.inputBackground || glassBackground,
    '--modal-background': palette.modalBackground || palette.surface,
    '--hover-elevation': palette.hoverElevation || palette.shadow,
    '--divider': `color-mix(in srgb, ${palette.border} 78%, transparent)`,

    // Design personality.
    '--design-duration': `${motion.duration || 420}ms`,
    '--design-easing': motion.easing || 'cubic-bezier(0.22, 1, 0.36, 1)',
    '--design-hover-lift': `${motion.hoverLift || -3}px`,
    '--design-reveal': motion.reveal || 'fade',
    '--design-glass-opacity': String(glass.opacity ?? 0.78),

    // Backwards-compatible aliases consumed across existing components.
    '--theme-primary': palette.primary,
    '--theme-accent': palette.accent,
    '--theme-background': palette.background,
    '--theme-surface': palette.surface,
    '--theme-surface-alt': surfaceSecondary,
    '--theme-border': palette.border,
    '--theme-text': palette.text,
    '--theme-muted': palette.muted,
    '--bg': palette.background,
    '--bg-elevated': palette.surface,
    '--bg-panel': glassBackground,
    '--bg-panel-solid': palette.surface,
    '--bg-subtle': surfaceSecondary,
    '--bg-hover': `color-mix(in srgb, ${surfaceSecondary} 82%, ${palette.primary})`,
    '--bg-active': `color-mix(in srgb, ${palette.primary} 10%, ${palette.surface})`,
    '--border-strong': `color-mix(in srgb, ${palette.border} 72%, ${palette.text})`,
    '--text': palette.text,
    '--text-muted': palette.muted,
    '--text-dim': `color-mix(in srgb, ${palette.muted} 72%, ${palette.background})`,
    '--accent': palette.primary,
    '--accent-strong': palette.accent,
    '--accent-soft': softPrimary,
    '--primary-bg': palette.buttonBackground || palette.primary,
    '--primary-bg-hover': strongPrimary,
    '--primary-text': palette.buttonText || palette.background,
    '--glow': `0 0 0 1px ${softPrimary}, 0 18px 48px ${softPrimary}`,
    '--shadow-ambient': palette.shadow || '0 24px 70px rgba(14, 116, 220, 0.22)',
    '--shadow-glow': `0 0 0 1px ${softPrimary}, 0 18px 48px ${softPrimary}`,
    '--glass-highlight': `linear-gradient(135deg, ${softPrimary}, transparent 52%)`,
    '--accent-gradient': `linear-gradient(135deg, ${palette.primary}, ${palette.accent || palette.secondary})`,
    '--focus-ring': `0 0 0 3px ${softPrimary}, 0 0 18px ${softPrimary}`,
    '--chart-grid': `color-mix(in srgb, ${palette.border} 70%, transparent)`
  };

  colors.forEach((color, index) => {
    variables[`--chart-${index + 1}`] = color;
  });
  variables['--chart-7'] = colors[Math.min(colors.length - 1, 6)] || colors[0];

  Object.entries(variables).forEach(([key, value]) => style.setProperty(key, value));
  root.dataset.theme = mode;
  root.dataset.design = design?.preset || FALLBACK_DESIGN.preset;
  root.dataset.designMotion = motion.reveal || 'fade';
  root.dataset.designGlass = identity.style || 'frosted';
  style.colorScheme = mode;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', palette.background);
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return ['dark', 'light', 'system'].includes(stored) ? stored : 'dark';
    } catch (error) {
      return 'dark';
    }
  });
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [design, setDesign] = useState(null);
  const [previewDesign, setPreviewDesign] = useState(null);
  const transitionTimer = useRef(null);

  const loadDesign = useCallback(async () => {
    try {
      const response = await api.get('/design/theme');
      if (response.data?.success && response.data.data?.tokens) {
        setDesign((current) => {
          if (!current || current.preset !== response.data.data.preset || current.updatedAt !== response.data.data.updatedAt) {
            return response.data.data;
          }
          return current;
        });
      }
    } catch (error) {
      // Published theme is optional; built-in tokens remain in effect.
    }
  }, []);

  useEffect(() => {
    loadDesign();
    const interval = window.setInterval(loadDesign, REFRESH_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadDesign();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadDesign]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handler = (event) => setSystemTheme(event.matches ? 'light' : 'dark');
    if (media.addEventListener) media.addEventListener('change', handler);
    else media.addListener(handler);
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', handler);
      else media.removeListener(handler);
    };
  }, []);

  const resolvedTheme = theme === 'system' ? systemTheme : theme;
  const activeDesign = previewDesign || design || FALLBACK_DESIGN;
  const activePreset = activeDesign?.preset || FALLBACK_DESIGN.preset;

  useEffect(() => {
    applyDesign(activeDesign, resolvedTheme);
  }, [activeDesign, resolvedTheme]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    root.dataset.themeTransition = 'true';
    if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
    transitionTimer.current = window.setTimeout(() => {
      delete root.dataset.themeTransition;
    }, 700);
    return () => {
      if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
    };
  }, [activePreset, resolvedTheme]);

  const setTheme = useCallback((nextTheme) => {
    const value = ['dark', 'light', 'system'].includes(nextTheme) ? nextTheme : 'dark';
    setThemeState(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      // Ignore storage failures.
    }
  }, []);

  const startPreview = useCallback((presetDesign) => {
    if (!presetDesign?.tokens) return;
    setPreviewDesign(presetDesign);
  }, []);

  const stopPreview = useCallback(() => setPreviewDesign(null), []);

  const publishDesign = useCallback((nextDesign) => {
    if (nextDesign?.tokens) setDesign(nextDesign);
    setPreviewDesign(null);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      design,
      activeDesign,
      activePreset,
      isPreviewing: Boolean(previewDesign),
      startPreview,
      stopPreview,
      publishDesign,
      refreshDesign: loadDesign
    }),
    [
      theme,
      resolvedTheme,
      setTheme,
      design,
      activeDesign,
      activePreset,
      previewDesign,
      startPreview,
      stopPreview,
      publishDesign,
      loadDesign
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}

export { FALLBACK_DESIGN };
