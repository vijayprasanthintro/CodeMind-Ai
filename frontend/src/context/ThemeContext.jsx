import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';
import { BUILT_IN_DESIGNS, getBuiltInDesign, isValidDesignKey } from '../utils/builtInDesigns';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'cm_theme';
const DESIGN_STORAGE_KEY = 'cm_design';
const REFRESH_INTERVAL_MS = 60000;
const VALID_MODES = ['dark', 'light', 'system'];

const FALLBACK_DESIGN = BUILT_IN_DESIGNS['obsidian-glass'];

function prefersLight() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: light)').matches;
}

function getSystemTheme() {
  return prefersLight() ? 'light' : 'dark';
}

function readStoredMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (VALID_MODES.includes(stored)) return stored;
  } catch (error) {
    // Storage can be unavailable in private browsing and test environments.
  }
  return 'system';
}

function readStoredDesignKey() {
  try {
    const stored = localStorage.getItem(DESIGN_STORAGE_KEY);
    if (isValidDesignKey(stored)) return stored;
  } catch (error) {
    // Storage can be unavailable in private browsing and test environments.
  }
  return null;
}

function persistValue(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Ignore storage failures; the in-memory theme still works.
  }
}

function chartColors(palette) {
  const raw = typeof palette === 'string'
    ? palette.split(',')
    : ['#7C6CFF', '#3DD6F5', '#9486FF', '#60A5FA', '#34D399', '#A8B0BF'];
  const colors = raw.map((value) => String(value).trim()).filter(Boolean).slice(0, 6);
  while (colors.length < 6) colors.push(colors[colors.length % Math.max(colors.length, 1)] || '#8a97a4');
  return colors;
}

function applyDesign(design, mode, preference = mode) {
  if (typeof document === 'undefined') return;

  const palette = design?.tokens?.[mode] || design?.tokens?.dark || FALLBACK_DESIGN.tokens.dark;
  const identity = design?.identity || FALLBACK_DESIGN.identity;
  const motion = design?.motion || FALLBACK_DESIGN.motion;
  const glass = design?.glass || FALLBACK_DESIGN.glass;
  const root = document.documentElement;
  const style = root.style;
  const colors = chartColors(palette.chartSeries);
  const accent = palette.accent || palette.primary;
  const secondary = palette.secondary || accent;
  const softAccent = `color-mix(in srgb, ${accent} 14%, transparent)`;
  const strongPrimary = `color-mix(in srgb, ${palette.primary} 72%, ${mode === 'dark' ? 'white' : 'black'})`;
  const glassBackground = palette.glassBackground || glass.background || palette.surface;
  const glassBorder = palette.glassBorder || glass.border || palette.border;
  const glassBlur = palette.glassBlur || glass.blur || '18px';
  const card = palette.card || palette.surface;
  const cardBorder = palette.cardBorder || palette.border;
  const foreground = palette.foreground || palette.text;
  const surfaceSecondary = palette.surfaceSecondary || palette.surfaceAlt;
  const shadow = palette.shadow || '0 18px 48px rgba(0, 0, 0, 0.35)';
  const background = palette.background || FALLBACK_DESIGN.tokens.dark.background;
  const surface = palette.surface || background;
  const border = palette.border || 'rgba(255, 255, 255, 0.1)';
  // Dimmed copy text must still clear WCAG AA. Blending muted ink towards a
  // light background washes it out, so light mode reuses the muted token as-is
  // while dark mode keeps the original gentle fade into the background.
  const dimInk = mode === 'light'
    ? (palette.muted || palette.text)
    : `color-mix(in srgb, ${palette.muted} 76%, ${background})`;

  const variables = {
    // Core palette.
    '--bg': background,
    '--background': background,
    '--surface': surface,
    '--surfaceAlt': surfaceSecondary,
    '--surface-1': surface,
    '--surface-2': surfaceSecondary,
    '--surface-3': `color-mix(in srgb, ${surfaceSecondary} 84%, ${palette.text})`,
    '--surface-secondary': surfaceSecondary,
    '--card': card,
    '--card-border': cardBorder,
    '--foreground': foreground,
    '--text': palette.text,
    '--text-primary': palette.text,
    '--text-secondary': palette.muted,
    '--text-muted': palette.muted,
    '--text-dim': dimInk,
    '--muted': palette.muted,
    '--border': border,
    '--border-strong': `color-mix(in srgb, ${border} 64%, ${palette.text})`,
    '--divider': `color-mix(in srgb, ${border} 78%, transparent)`,

    // Accents, controls and charts.
    '--primary': palette.primary,
    '--accent': accent,
    '--accent-secondary': secondary,
    '--secondary': secondary,
    '--cyan': secondary,
    '--accent-hover': `color-mix(in srgb, ${accent} 78%, ${palette.text})`,
    '--accent-subtle': softAccent,
    '--accent-soft': softAccent,
    '--accent-strong': accent,
    '--accent-gradient': `linear-gradient(135deg, ${palette.primary}, ${accent})`,
    '--cm-accent-gradient': `linear-gradient(135deg, ${palette.primary}, ${accent})`,
    '--chart-series': colors.join(', '),
    '--button-background': palette.buttonBackground || palette.primary,
    '--button-text': palette.buttonText || background,
    '--primary-bg': palette.buttonBackground || palette.primary,
    '--primary-bg-hover': strongPrimary,
    '--primary-text': palette.buttonText || background,

    // Surfaces, glass and depth.
    '--sidebar-background': palette.sidebarBackground || surface,
    '--navbar-background': palette.navbarBackground || glassBackground,
    '--input-background': palette.inputBackground || glassBackground,
    '--modal-background': palette.modalBackground || surface,
    '--modal-surface': palette.modalBackground || surface,
    '--glass-background': glassBackground,
    '--glass-border': glassBorder,
    '--glass-line': glassBorder,
    '--glass-blur': glassBlur,
    '--shadow': shadow,
    '--shadow-color': mode === 'dark' ? 'rgba(0, 0, 0, 0.45)' : 'rgba(24, 32, 44, 0.14)',
    '--shadow-sm': shadow,
    '--shadow-md': shadow,
    '--shadow-lg': shadow,
    '--shadow-ambient': shadow,
    '--shadow-glow': `0 0 0 1px ${softAccent}, 0 18px 48px ${softAccent}`,
    '--hover-elevation': palette.hoverElevation || shadow,
    '--glow': `0 0 0 1px ${softAccent}, 0 18px 48px ${softAccent}`,
    '--glass-highlight': `linear-gradient(135deg, ${softAccent}, transparent 52%)`,
    '--focus-ring': `0 0 0 2px ${accent}, 0 0 0 5px ${softAccent}`,
    '--chart-grid': `color-mix(in srgb, ${border} 72%, transparent)`,

    // Legacy aliases used throughout the product and landing page.
    '--theme-primary': palette.primary,
    '--theme-accent': accent,
    '--theme-background': background,
    '--theme-surface': surface,
    '--theme-surface-alt': surfaceSecondary,
    '--theme-border': border,
    '--theme-text': palette.text,
    '--theme-muted': palette.muted,
    '--bg-elevated': surface,
    '--bg-panel': glassBackground,
    '--bg-panel-solid': surface,
    '--bg-subtle': surfaceSecondary,
    '--bg-hover': `color-mix(in srgb, ${surfaceSecondary} 82%, ${palette.primary})`,
    '--bg-active': `color-mix(in srgb, ${palette.primary} 12%, ${surface})`,
    '--cm-violet': accent,
    '--cm-cyan': secondary,
    '--cm-chart-violet': colors[0],
    '--cm-chart-cyan': colors[1],
    '--cm-chart-glow': softAccent,
    '--cm-public-glass': glassBackground,
    '--cm-public-glass-strong': surface,
    '--cm-public-text-glow': palette.text,
    '--cm-public-preview-bg': surface,
    '--cm-public-cta-bg': surfaceSecondary,
    '--cm-public-aside-bg': surface,
    '--cm-public-pill-bg': softAccent,
    '--cm-public-pill-color': accent,
    '--cm-public-violet-border': `color-mix(in srgb, ${accent} 40%, transparent)`,
    '--cm-public-cta-border': `color-mix(in srgb, ${accent} 40%, transparent)`,
    '--cm-app-sidebar': palette.sidebarBackground || surface,
    '--cm-app-topbar': palette.navbarBackground || glassBackground,
    '--cm-app-surface': surface,
    '--cm-app-surface-2': surfaceSecondary,
    '--cm-app-border': border,
    '--cm-app-border-strong': `color-mix(in srgb, ${border} 64%, ${palette.text})`,
    '--cm-app-text': palette.text,
    '--cm-app-muted': palette.muted,
    '--cm-app-dim': dimInk,
    '--cm-app-title-gradient': palette.text,
    '--cm-app-pill': softAccent,
    '--cm-admin-surface': surface,
    '--cm-admin-surface-2': surfaceSecondary,
    '--cm-admin-border': border,
    '--cm-admin-border-strong': `color-mix(in srgb, ${border} 64%, ${palette.text})`,
    '--cm-admin-text': palette.text,
    '--cm-admin-muted': palette.muted,
    '--cm-admin-dim': dimInk,
    '--cm-admin-title': palette.text,
    '--code-bg': surface,
    '--cm-bg': background,

    // Design personality.
    '--design-duration': `${motion.duration || 420}ms`,
    '--design-easing': motion.easing || 'cubic-bezier(0.22, 1, 0.36, 1)',
    '--design-hover-lift': `${motion.hoverLift || -3}px`,
    '--design-reveal': motion.reveal || 'fade',
    '--design-glass-opacity': String(glass.opacity ?? 0.78)
  };

  colors.forEach((color, index) => {
    variables[`--chart-${index + 1}`] = color;
  });
  variables['--chart-7'] = colors[Math.min(colors.length - 1, 6)] || colors[0];

  Object.entries(variables).forEach(([key, value]) => {
    if (value !== undefined && value !== null) style.setProperty(key, String(value));
  });

  root.dataset.theme = mode;
  root.dataset.mode = VALID_MODES.includes(preference) ? preference : mode;
  root.dataset.design = design?.preset || FALLBACK_DESIGN.preset;
  root.dataset.designMotion = motion.reveal || 'fade';
  root.dataset.designGlass = identity.style || 'frosted';
  style.colorScheme = mode;

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', background);
}

export function ThemeProvider({ children }) {
  const localDesignKey = useRef(undefined);
  if (localDesignKey.current === undefined) localDesignKey.current = readStoredDesignKey();

  const [theme, setThemeState] = useState(readStoredMode);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [design, setDesign] = useState(() => getBuiltInDesign(localDesignKey.current) || null);
  const [previewDesign, setPreviewDesign] = useState(null);
  const transitionTimer = useRef(null);

  const loadDesign = useCallback(async () => {
    // A locally chosen design wins so a reload restores exactly what the user saw.
    if (localDesignKey.current) return;
    try {
      const response = await api.get('/design/theme');
      const next = response.data?.data;
      if (next?.tokens && next?.preset) {
        setDesign((current) => {
          if (!current || current.preset !== next.preset || current.updatedAt !== next.updatedAt) {
            return { ...next, preset: next.preset, activeTheme: next.preset };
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
    applyDesign(activeDesign, resolvedTheme, theme);
  }, [activeDesign, resolvedTheme, theme]);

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
    const value = VALID_MODES.includes(nextTheme) ? nextTheme : 'system';
    setThemeState(value);
    persistValue(STORAGE_KEY, value);
  }, []);

  /** Apply a built-in design immediately and remember it for the next visit. */
  const selectDesign = useCallback((key) => {
    const next = getBuiltInDesign(key);
    if (!next) return null;
    localDesignKey.current = next.preset;
    persistValue(DESIGN_STORAGE_KEY, next.preset);
    setPreviewDesign(null);
    setDesign(next);
    return next;
  }, []);

  const startPreview = useCallback((presetDesign) => {
    if (!presetDesign?.tokens) return;
    setPreviewDesign(presetDesign);
  }, []);

  const stopPreview = useCallback(() => setPreviewDesign(null), []);

  const publishDesign = useCallback((nextDesign) => {
    if (nextDesign?.tokens) {
      localDesignKey.current = nextDesign.preset || nextDesign.activeTheme || null;
      if (localDesignKey.current) persistValue(DESIGN_STORAGE_KEY, localDesignKey.current);
      setDesign({ ...nextDesign, preset: nextDesign.preset || nextDesign.activeTheme });
    }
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
      selectDesign,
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
      selectDesign,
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
