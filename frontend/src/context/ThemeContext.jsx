import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'cm_theme';
const REFRESH_INTERVAL_MS = 60000;

const FALLBACK_DESIGN = {
  preset: 'obsidian-glass',
  activeTheme: 'obsidian-glass',
  label: 'Obsidian Glass',
  description: 'Deep midnight glass with violet-to-cyan ambient lighting.',
  identity: {
    style: 'Deep midnight glass',
    animationStyle: 'Slow aurora orbs, glass border glow and staggered page reveals',
    palette: ['#090c10', '#10151d', '#151b25', '#7c5cff', '#22d3ee']
  },
  glass: { blur: '18px', background: 'rgba(255, 255, 255, 0.06)', border: 'rgba(255, 255, 255, 0.12)' },
  motion: { duration: 440, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', float: true, glow: true, reveal: 'glass-rise', hoverLift: -2 },
  tokens: {
    dark: {
      primary: '#7c5cff', accent: '#22d3ee', background: '#090c10', surface: '#10151d', surfaceAlt: '#151b25',
      border: '#242b36', text: '#e9edf5', muted: '#97a3b6', foreground: '#e9edf5', surfaceSecondary: '#121822',
      card: 'rgba(255, 255, 255, 0.06)', cardBorder: 'rgba(255, 255, 255, 0.12)', sidebarBackground: '#0b0f15',
      navbarBackground: 'rgba(9, 12, 16, 0.82)', secondary: '#22d3ee', buttonBackground: '#7c5cff', buttonText: '#ffffff',
      shadow: '0 22px 60px -28px rgba(0, 0, 0, 0.9)', glassBackground: 'rgba(255, 255, 255, 0.06)',
      glassBorder: 'rgba(255, 255, 255, 0.12)', glassBlur: '18px',
      chartSeries: '#7c5cff, #22d3ee, #818cf8, #a78bfa, #34d399, #67e8f9',
      inputBackground: 'rgba(255, 255, 255, 0.05)', modalBackground: 'rgba(13, 17, 24, 0.92)',
      hoverElevation: '0 18px 48px -20px rgba(34, 211, 238, 0.3)'
    },
    light: {
      primary: '#7c5cff', accent: '#22d3ee', background: '#f4f6fb', surface: '#ffffff', surfaceAlt: '#eef1f8',
      border: '#dfe3ec', text: '#111827', muted: '#5f6b7f', foreground: '#111827', surfaceSecondary: '#f7f8fc',
      card: 'rgba(255, 255, 255, 0.72)', cardBorder: 'rgba(9, 12, 16, 0.1)', sidebarBackground: '#f1f3fa',
      navbarBackground: 'rgba(255, 255, 255, 0.86)', secondary: '#0891b2', buttonBackground: '#7c5cff',
      buttonText: '#ffffff', shadow: '0 22px 60px -30px rgba(15, 23, 42, 0.28)',
      glassBackground: 'rgba(255, 255, 255, 0.72)', glassBorder: 'rgba(9, 12, 16, 0.1)', glassBlur: '18px',
      chartSeries: '#7c5cff, #0891b2, #6366f1, #a78bfa, #10b981, #22d3ee',
      inputBackground: 'rgba(255, 255, 255, 0.82)', modalBackground: 'rgba(255, 255, 255, 0.94)',
      hoverElevation: '0 18px 42px -22px rgba(124, 92, 255, 0.24)'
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
