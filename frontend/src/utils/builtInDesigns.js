/**
 * Built-in design identities used before the platform theme API responds and
 * for administrator selections that are persisted locally. The values mirror
 * backend/config/themePresets.js so the no-flash CSS defaults and the inline
 * token engine always describe the same four designs.
 */

const baseToken = {
  foreground: undefined,
  surfaceSecondary: undefined,
  card: undefined,
  cardBorder: undefined,
  sidebarBackground: undefined,
  navbarBackground: undefined,
  secondary: undefined,
  buttonBackground: undefined,
  buttonText: undefined,
  shadow: undefined,
  glassBackground: undefined,
  glassBorder: undefined,
  glassBlur: undefined,
  chartSeries: undefined,
  inputBackground: undefined,
  modalBackground: undefined,
  hoverElevation: undefined
};

function tokens(values) {
  return {
    primary: values.primary,
    accent: values.accent,
    background: values.background,
    surface: values.surface,
    surfaceAlt: values.surfaceAlt,
    border: values.border,
    text: values.text,
    muted: values.muted,
    foreground: values.foreground || values.text,
    surfaceSecondary: values.surfaceSecondary || values.surfaceAlt,
    card: values.card || values.surface,
    cardBorder: values.cardBorder || values.border,
    sidebarBackground: values.sidebarBackground || values.surface,
    navbarBackground: values.navbarBackground || values.surface,
    secondary: values.secondary || values.accent,
    buttonBackground: values.buttonBackground || values.primary,
    buttonText: values.buttonText || '#FFFFFF',
    shadow: values.shadow || '0 10px 30px rgba(0, 0, 0, 0.45)',
    glassBackground: values.glassBackground || values.surface,
    glassBorder: values.glassBorder || values.border,
    glassBlur: values.glassBlur || '0px',
    chartSeries: values.chartSeries || values.primary,
    inputBackground: values.inputBackground || values.surfaceAlt,
    modalBackground: values.modalBackground || values.surface,
    hoverElevation: values.hoverElevation || values.shadow || baseToken.shadow
  };
}

export const BUILT_IN_DESIGNS = {
  'obsidian-glass': {
    preset: 'obsidian-glass',
    activeTheme: 'obsidian-glass',
    label: 'Obsidian Indigo',
    description: 'Deep obsidian surfaces with indigo-violet accents and cyan highlights.',
    identity: {
      style: 'Obsidian indigo glass',
      animationStyle: 'Holographic core, layered particle drift and cinematic reveals',
      palette: ['#07080B', '#151821', '#7C6CFF', '#3DD6F5', '#F5F7FA']
    },
    glass: { blur: '0px', background: 'rgba(14, 16, 21, 0.96)', border: 'rgba(255, 255, 255, 0.12)', opacity: 1 },
    motion: { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', float: true, glow: false, reveal: 'fade', hoverLift: -2 },
    tokens: {
      dark: tokens({
        primary: '#7C6CFF', accent: '#7C6CFF', background: '#07080B', surface: '#0E1015', surfaceAlt: '#151821',
        border: '#2A2D36', text: '#F5F7FA', muted: '#A8B0BF', secondary: '#3DD6F5',
        shadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
        chartSeries: '#7C6CFF, #3DD6F5, #9486FF, #60A5FA, #34D399, #A8B0BF'
      }),
      light: tokens({
        primary: '#5B4BD6', accent: '#7C6CFF', background: '#F5F6FA', surface: '#FFFFFF', surfaceAlt: '#EEF0F7',
        border: '#D7DBE6', text: '#111420', muted: '#5F6678', secondary: '#0EA5C6',
        shadow: '0 10px 30px rgba(15, 18, 30, 0.12)',
        chartSeries: '#5B4BD6, #0EA5C6, #7C6CFF, #2563EB, #059669, #64748B'
      })
    }
  },

  'crystal-white': {
    preset: 'crystal-white',
    activeTheme: 'crystal-white',
    label: 'Crystal White Glass',
    description: 'Pearl white frosted glass with soft silver shadows and black typography.',
    identity: {
      style: 'Luxury white frosted glass',
      animationStyle: 'Soft fade transitions and floating light elements',
      palette: ['#f7f8fa', '#ffffff', '#eef1f4', '#d9dfe5', '#111820']
    },
    glass: {
      blur: '20px',
      background: 'rgba(255, 255, 255, 0.72)',
      border: 'rgba(120, 140, 160, 0.22)',
      reflection: 'linear-gradient(140deg, rgba(255,255,255,0.95), rgba(230,238,245,0.25) 48%)',
      opacity: 0.82
    },
    motion: { duration: 460, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', float: true, glow: false, reveal: 'soft-fade', hoverLift: -3 },
    tokens: {
      dark: tokens({
        primary: '#dce6ef', accent: '#9fb0c0', background: '#10161d', surface: '#1a222b', surfaceAlt: '#222c36',
        border: '#3a4652', text: '#f4f8fb', muted: '#a4b0bc', secondary: '#8798a8',
        buttonBackground: '#e8f0f7', buttonText: '#101820',
        shadow: '0 22px 56px rgba(0, 0, 0, 0.38)',
        glassBackground: 'rgba(26, 34, 43, 0.72)', glassBorder: 'rgba(220, 230, 239, 0.18)', glassBlur: '20px',
        chartSeries: '#dce6ef, #9fb0c0, #7c90a3, #5b7085, #b5a58e, #8798a8'
      }),
      light: tokens({
        primary: '#111820', accent: '#6b7a89', background: '#f7f8fa', surface: '#ffffff', surfaceAlt: '#eef1f4',
        border: '#d9dfe5', text: '#0b1017', muted: '#5f6b78', secondary: '#7b8894',
        buttonBackground: '#111820', buttonText: '#ffffff',
        shadow: '0 20px 50px rgba(38, 55, 72, 0.14)',
        glassBackground: 'rgba(255, 255, 255, 0.74)', glassBorder: 'rgba(110, 130, 150, 0.24)', glassBlur: '20px',
        sidebarBackground: '#eef2f6', navbarBackground: 'rgba(255, 255, 255, 0.55)',
        chartSeries: '#111820, #6b7a89, #9aa8b5, #c2ccd5, #b5a58e, #7b8894'
      })
    }
  },

  'graphite-luxury': {
    preset: 'graphite-luxury',
    activeTheme: 'graphite-luxury',
    label: 'Graphite Luxury',
    description: 'Charcoal graphite with metallic silver accents and enterprise restraint.',
    identity: {
      style: 'Charcoal and metallic silver',
      animationStyle: 'Subtle metallic lighting and section reveals',
      palette: ['#16191d', '#20252b', '#2b3239', '#8b959f', '#d6dce2']
    },
    glass: {
      blur: '12px',
      background: 'rgba(32, 37, 43, 0.9)',
      border: 'rgba(190, 200, 210, 0.18)',
      reflection: 'linear-gradient(120deg, rgba(255,255,255,0.08), rgba(255,255,255,0) 55%)',
      opacity: 0.92
    },
    motion: { duration: 400, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', float: false, glow: false, reveal: 'section-reveal', hoverLift: -2 },
    tokens: {
      dark: tokens({
        primary: '#c8ced5', accent: '#a9b3bd', background: '#16191d', surface: '#20252b', surfaceAlt: '#272d34',
        border: '#3c444d', text: '#eceff2', muted: '#9aa2ab', secondary: '#8c959e',
        buttonBackground: '#d6dce2', buttonText: '#15191e',
        shadow: '0 20px 44px rgba(0, 0, 0, 0.42)',
        glassBackground: 'rgba(32, 37, 43, 0.9)', glassBorder: 'rgba(190, 200, 210, 0.18)', glassBlur: '12px',
        sidebarBackground: '#12151a', navbarBackground: '#1a1e24',
        chartSeries: '#c8ced5, #a9b3bd, #78838e, #525c66, #b4a48c, #8c959e'
      }),
      light: tokens({
        primary: '#39424b', accent: '#6c7782', background: '#eef0f2', surface: '#ffffff', surfaceAlt: '#e3e7ea',
        border: '#ccd2d8', text: '#1b2026', muted: '#6b747d', secondary: '#78828b',
        buttonBackground: '#39424b', buttonText: '#ffffff',
        shadow: '0 18px 42px rgba(30, 38, 46, 0.16)',
        glassBackground: 'rgba(255, 255, 255, 0.92)', glassBorder: 'rgba(90, 102, 114, 0.2)', glassBlur: '10px',
        sidebarBackground: '#e4e8eb', navbarBackground: '#f7f8f9',
        chartSeries: '#39424b, #6c7782, #99a3ac, #c0c7cd, #b4a48c, #78828b'
      })
    }
  },

  'monochrome-fusion': {
    preset: 'monochrome-fusion',
    activeTheme: 'monochrome-fusion',
    label: 'Monochrome Fusion',
    description: 'High-contrast black and white surfaces with translucent silver panels.',
    identity: {
      style: 'Black and white premium combination',
      animationStyle: 'Smooth colour transitions and editorial reveals',
      palette: ['#000000', '#ffffff', '#0d0d0d', '#4d4d4d', '#cfcfcf']
    },
    glass: {
      blur: '16px',
      background: 'rgba(0, 0, 0, 0.58)',
      border: 'rgba(255, 255, 255, 0.22)',
      reflection: 'linear-gradient(135deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 45%)',
      opacity: 0.78
    },
    motion: { duration: 440, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', float: true, glow: false, reveal: 'mono-reveal', hoverLift: -3 },
    tokens: {
      dark: tokens({
        primary: '#ffffff', accent: '#cfcfcf', background: '#000000', surface: '#0d0d0d', surfaceAlt: '#1a1a1a',
        border: '#4d4d4d', text: '#ffffff', muted: '#b3b3b3', secondary: '#a6a6a6',
        buttonBackground: '#ffffff', buttonText: '#000000',
        shadow: '0 24px 56px rgba(0, 0, 0, 0.7)',
        glassBackground: 'rgba(0, 0, 0, 0.62)', glassBorder: 'rgba(255, 255, 255, 0.24)', glassBlur: '16px',
        chartSeries: '#ffffff, #cfcfcf, #9a9a9a, #6b6b6b, #3d3d3d, #a6a6a6'
      }),
      light: tokens({
        primary: '#000000', accent: '#4d4d4d', background: '#f2f2f2', surface: '#ffffff', surfaceAlt: '#e6e6e6',
        border: '#b8b8b8', text: '#070707', muted: '#5c5c5c', secondary: '#666666',
        buttonBackground: '#000000', buttonText: '#ffffff',
        shadow: '0 20px 48px rgba(0, 0, 0, 0.18)',
        glassBackground: 'rgba(255, 255, 255, 0.78)', glassBorder: 'rgba(0, 0, 0, 0.2)', glassBlur: '14px',
        sidebarBackground: '#000000', navbarBackground: '#ffffff',
        chartSeries: '#000000, #585858, #8f8f8f, #bfbfbf, #e6e6e6, #666666'
      })
    }
  }
};

export const DESIGN_KEYS = Object.keys(BUILT_IN_DESIGNS);

export function isValidDesignKey(key) {
  return DESIGN_KEYS.includes(key);
}

export function getBuiltInDesign(key) {
  return BUILT_IN_DESIGNS[key] || null;
}

export function designFromPreset(preset) {
  if (!preset?.key) return null;
  return {
    ...preset,
    preset: preset.key,
    activeTheme: preset.key,
    identity: preset.identity,
    glass: preset.glass,
    motion: preset.motion,
    tokens: {
      dark: { ...preset.tokens?.dark },
      light: { ...preset.tokens?.light }
    }
  };
}
