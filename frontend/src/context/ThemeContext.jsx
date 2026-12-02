import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'cm_theme';
const REFRESH_INTERVAL_MS = 60000;

const FALLBACK_DESIGN = {
  preset: 'obsidian-glass',
  activeTheme: 'obsidian-glass',
  label: 'Obsidian Indigo',
  description: 'Deep obsidian surfaces with indigo-violet accents and cyan highlights.',
  identity: {
    style: 'Obsidian indigo glass',
    animationStyle: 'Holographic core, layered particle drift and cinematic reveals',
    palette: ['#07080B', '#151821', '#7C6CFF', '#3DD6F5', '#F5F7FA']
  },
  glass: { blur: '0px', background: 'rgba(14, 16, 21, 0.96)', border: 'rgba(255, 255, 255, 0.12)' },
  motion: { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', float: true, glow: false, reveal: 'fade', hoverLift: -2 },
  tokens: {
    dark: {
      primary: '#7C6CFF', accent: '#7C6CFF', background: '#07080B', surface: '#0E1015', surfaceAlt: '#151821',
      border: '#2A2D36', text: '#F5F7FA', muted: '#A8B0BF', foreground: '#F5F7FA', surfaceSecondary: '#151821',
      card: '#0E1015', cardBorder: '#2A2D36', sidebarBackground: '#07080B',
      navbarBackground: '#0E1015', secondary: '#3DD6F5', buttonBackground: '#7C6CFF',
      buttonText: '#FFFFFF', shadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
      glassBackground: '#0E1015', glassBorder: '#2A2D36', glassBlur: '0px',
      chartSeries: '#7C6CFF, #3DD6F5, #9486FF, #60A5FA, #34D399, #A8B0BF',
      inputBackground: '#151821', modalBackground: '#0E1015',
      hoverElevation: '0 10px 30px rgba(0, 0, 0, 0.45)'
    },
    light: {
      primary: '#5B4BD6', accent: '#7C6CFF', background: '#F5F6FA', surface: '#FFFFFF', surfaceAlt: '#EEF0F7',
      border: '#D7DBE6', text: '#111420', muted: '#5F6678', foreground: '#111420', surfaceSecondary: '#F0F2F8',
      card: 'rgba(255, 255, 255, 0.92)', cardBorder: 'rgba(124, 108, 255, 0.18)', sidebarBackground: '#F5F6FA',
      navbarBackground: 'rgba(255, 255, 255, 0.88)', secondary: '#0EA5C6', buttonBackground: '#5B4BD6',
      buttonText: '#FFFFFF', shadow: '0 10px 30px rgba(15, 18, 30, 0.12)',
      glassBackground: 'rgba(255, 255, 255, 0.9)', glassBorder: 'rgba(124, 108, 255, 0.18)', glassBlur: '0px',
      chartSeries: '#5B4BD6, #0EA5C6, #7C6CFF, #2563EB, #059669, #64748B',
      inputBackground: '#FFFFFF', modalBackground: '#FFFFFF',
      hoverElevation: '0 10px 30px rgba(15, 18, 30, 0.12)'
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
    : ['#7C6CFF', '#3DD6F5', '#9486FF', '#60A5FA', '#34D399', '#A8B0BF'];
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
