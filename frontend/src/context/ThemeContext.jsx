import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'cm_theme';

const FALLBACK_TOKENS = {
  dark: {
    primary: '#7dd3c0',
    accent: '#d7b37a',
    background: '#090c10',
    surface: '#11161c',
    surfaceAlt: '#171e26',
    border: '#26313c',
    text: '#e9eef2',
    muted: '#98a5b1'
  },
  light: {
    primary: '#0f766e',
    accent: '#a16207',
    background: '#f6f7f9',
    surface: '#ffffff',
    surfaceAlt: '#f3f5f7',
    border: '#e1e6eb',
    text: '#1d2733',
    muted: '#667381'
  }
};

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyPalette(palette) {
  if (typeof document === 'undefined' || !palette) return;
  const root = document.documentElement.style;
  const softPrimary = `color-mix(in srgb, ${palette.primary} 14%, transparent)`;
  const strongPrimary = `color-mix(in srgb, ${palette.primary} 72%, black)`;

  const variables = {
    '--theme-primary': palette.primary,
    '--theme-accent': palette.accent,
    '--theme-background': palette.background,
    '--theme-surface': palette.surface,
    '--theme-surface-alt': palette.surfaceAlt,
    '--theme-border': palette.border,
    '--theme-text': palette.text,
    '--theme-muted': palette.muted,
    '--bg': palette.background,
    '--bg-elevated': palette.surface,
    '--bg-panel': palette.surface,
    '--bg-panel-solid': palette.surface,
    '--bg-subtle': palette.surfaceAlt,
    '--bg-hover': palette.surfaceAlt,
    '--bg-active': `color-mix(in srgb, ${palette.primary} 10%, ${palette.surface})`,
    '--border': palette.border,
    '--border-strong': `color-mix(in srgb, ${palette.border} 72%, ${palette.text})`,
    '--text': palette.text,
    '--text-muted': palette.muted,
    '--text-dim': `color-mix(in srgb, ${palette.muted} 72%, ${palette.background})`,
    '--accent': palette.primary,
    '--accent-strong': palette.accent,
    '--accent-soft': softPrimary,
    '--primary-bg': palette.primary,
    '--primary-bg-hover': strongPrimary,
    '--primary-text': palette.background,
    '--glow': `0 0 0 1px ${softPrimary}, 0 18px 48px ${softPrimary}`,
    '--chart-grid': `color-mix(in srgb, ${palette.border} 70%, transparent)`
  };

  Object.entries(variables).forEach(([key, value]) => root.setProperty(key, value));
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || 'dark';
    } catch (error) {
      return 'dark';
    }
  });
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [design, setDesign] = useState(null);

  const loadDesign = useCallback(async () => {
    try {
      const response = await api.get('/design/theme');
      if (response.data?.success && response.data.data?.tokens) {
        setDesign(response.data.data);
      }
    } catch (error) {
      // The platform theme is optional; built-in tokens remain in effect.
    }
  }, []);

  useEffect(() => {
    loadDesign();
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

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
    applyPalette(design?.tokens?.[resolvedTheme] || FALLBACK_TOKENS[resolvedTheme]);
  }, [resolvedTheme, design]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
    try {
      localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch (error) {
      // ignore storage failures
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, design, refreshDesign: loadDesign }),
    [theme, resolvedTheme, setTheme, design, loadDesign]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
