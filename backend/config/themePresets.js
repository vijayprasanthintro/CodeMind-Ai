/**
 * Global platform design identities.
 *
 * These presets are the single source of truth for the published website
 * theme. They are safe to expose publicly: they contain only presentation
 * tokens and no credentials or environment configuration.
 *
 * Every preset defines a complete visual system (surfaces, navigation,
 * buttons, typography, borders, shadows, glass, charts, inputs, modals,
 * hover behaviour and motion) for both supported colour modes.
 */

const THEME_MODES = ['dark', 'light'];

/** Tokens an administrator is allowed to override. Existing schema-compatible keys. */
const THEME_TOKEN_KEYS = [
  'primary',
  'accent',
  'background',
  'surface',
  'surfaceAlt',
  'border',
  'text',
  'muted'
];

/**
 * Previously published preset ids remain readable so existing PlatformTheme
 * documents never break after the catalogue is narrowed to four identities.
 */
const LEGACY_PRESET_MAP = {
  'premium-dark': 'obsidian-glass',
  'premium-light': 'crystal-white',
  'midnight-blue': 'graphite-luxury',
  aurora: 'obsidian-glass',
  'cyber-purple': 'obsidian-glass',
  emerald: 'obsidian-glass',
  'minimal-professional': 'monochrome-fusion'
};

const PLATFORM_THEME_PRESETS = {
  'obsidian-glass': {
    label: 'Obsidian Glass',
    description: 'Deep midnight-navy glass with electric blue and cyan ambient lighting.',
    identity: {
      style: 'Deep midnight-navy glass',
      surfaceStyle: 'Transparent navy glass panels with electric-blue reflections',
      navigation: 'Dark translucent navigation with glowing blue active states',
      typography: 'Crisp professional typography on deep navy',
      buttonStyle: 'Electric-blue gradient actions with soft cyan glow',
      inputStyle: 'Smoked navy fields with glowing blue focus ring',
      modalStyle: 'Layered midnight glass dialog with thin cyan hairline',
      hoverStyle: 'Smooth elevated glass lift with cyan border highlight',
      animationStyle: 'Flowing particle wave, glass border glow and elegant page reveals',
      palette: ['#030712', '#0b1220', '#111c30', '#38bdf8', '#22d3ee']
    },
    glass: {
      blur: '22px',
      background: 'rgba(8, 17, 32, 0.68)',
      border: 'rgba(56, 189, 248, 0.20)',
      reflection: 'linear-gradient(135deg, rgba(56,189,248,0.16), rgba(6,182,212,0) 48%)',
      opacity: 0.72
    },
    motion: {
      duration: 520,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      float: true,
      glow: true,
      reveal: 'glass-rise',
      hoverLift: -4,
      transition: 'smooth'
    },
    tokens: {
      dark: {
        primary: '#38bdf8',
        accent: '#22d3ee',
        background: '#030712',
        surface: '#0b1220',
        surfaceAlt: '#111c30',
        border: '#1e3a5f',
        text: '#e8f2ff',
        muted: '#8fa6c4',
        foreground: '#e8f2ff',
        surfaceSecondary: '#0f1b2e',
        card: 'rgba(9, 18, 33, 0.72)',
        cardBorder: 'rgba(56, 189, 248, 0.22)',
        sidebarBackground: '#050a14',
        navbarBackground: 'rgba(5, 11, 22, 0.82)',
        secondary: '#7dd3fc',
        buttonBackground: '#38bdf8',
        buttonText: '#04111f',
        shadow: '0 24px 70px rgba(14, 116, 220, 0.22)',
        glassBackground: 'rgba(8, 17, 32, 0.68)',
        glassBorder: 'rgba(56, 189, 248, 0.20)',
        glassBlur: '22px',
        chartSeries: '#38bdf8, #22d3ee, #60a5fa, #818cf8, #34d399, #93c5fd',
        inputBackground: 'rgba(4, 10, 20, 0.72)',
        modalBackground: 'rgba(6, 14, 26, 0.94)',
        hoverElevation: '0 20px 52px rgba(14, 165, 233, 0.26)'
      },
      light: {
        primary: '#0284c7',
        accent: '#06b6d4',
        background: '#f4f9ff',
        surface: '#ffffff',
        surfaceAlt: '#e8f2ff',
        border: '#bae6fd',
        text: '#0b1b2b',
        muted: '#546b85',
        foreground: '#0b1b2b',
        surfaceSecondary: '#eff6ff',
        card: 'rgba(255, 255, 255, 0.88)',
        cardBorder: 'rgba(14, 165, 233, 0.26)',
        sidebarBackground: '#eaf3ff',
        navbarBackground: 'rgba(255, 255, 255, 0.86)',
        secondary: '#0ea5e9',
        buttonBackground: '#0284c7',
        buttonText: '#ffffff',
        shadow: '0 24px 60px rgba(2, 132, 199, 0.16)',
        glassBackground: 'rgba(255, 255, 255, 0.78)',
        glassBorder: 'rgba(14, 165, 233, 0.24)',
        glassBlur: '18px',
        chartSeries: '#0284c7, #06b6d4, #3b82f6, #6366f1, #10b981, #0ea5e9',
        inputBackground: 'rgba(255, 255, 255, 0.9)',
        modalBackground: 'rgba(255, 255, 255, 0.95)',
        hoverElevation: '0 18px 42px rgba(2, 132, 199, 0.18)'
      }
    }
  },

  'crystal-white': {
    label: 'Crystal White Glass',
    description: 'Pearl white frosted glass with soft silver shadows and black typography.',
    identity: {
      style: 'Luxury white frosted glass',
      surfaceStyle: 'Layered pearl-white glass cards with delicate reflections',
      navigation: 'Transparent navigation and a clean frosted sidebar',
      typography: 'Crisp black typography on luminous surfaces',
      buttonStyle: 'Deep ink buttons with white label',
      inputStyle: 'Frosted white fields with graphite borders',
      modalStyle: 'Pearl glass dialog with silver shadow',
      hoverStyle: 'Soft glass hover with a gentle lift',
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
    motion: {
      duration: 460,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      float: true,
      glow: false,
      reveal: 'soft-fade',
      hoverLift: -3,
      transition: 'soft'
    },
    tokens: {
      dark: {
        primary: '#dce6ef',
        accent: '#9fb0c0',
        background: '#10161d',
        surface: '#1a222b',
        surfaceAlt: '#222c36',
        border: '#3a4652',
        text: '#f4f8fb',
        muted: '#a4b0bc',
        foreground: '#f4f8fb',
        surfaceSecondary: '#222c36',
        card: 'rgba(26, 34, 43, 0.86)',
        cardBorder: '#37434f',
        sidebarBackground: '#0b1117',
        navbarBackground: 'rgba(13, 19, 26, 0.86)',
        secondary: '#8798a8',
        buttonBackground: '#e8f0f7',
        buttonText: '#101820',
        shadow: '0 22px 56px rgba(0, 0, 0, 0.38)',
        glassBackground: 'rgba(26, 34, 43, 0.72)',
        glassBorder: 'rgba(220, 230, 239, 0.18)',
        glassBlur: '20px',
        chartSeries: '#dce6ef, #9fb0c0, #7c90a3, #5b7085, #b5a58e',
        inputBackground: 'rgba(9, 14, 20, 0.76)',
        modalBackground: 'rgba(19, 26, 34, 0.94)',
        hoverElevation: '0 16px 40px rgba(0, 0, 0, 0.36)'
      },
      light: {
        primary: '#111820',
        accent: '#6b7a89',
        background: '#f7f8fa',
        surface: '#ffffff',
        surfaceAlt: '#eef1f4',
        border: '#d9dfe5',
        text: '#0b1017',
        muted: '#5f6b78',
        foreground: '#0b1017',
        surfaceSecondary: '#eef1f4',
        card: 'rgba(255, 255, 255, 0.9)',
        cardBorder: '#dde3e9',
        sidebarBackground: '#eef2f6',
        navbarBackground: 'rgba(255, 255, 255, 0.78)',
        secondary: '#7b8894',
        buttonBackground: '#111820',
        buttonText: '#ffffff',
        shadow: '0 20px 50px rgba(38, 55, 72, 0.14)',
        glassBackground: 'rgba(255, 255, 255, 0.74)',
        glassBorder: 'rgba(110, 130, 150, 0.24)',
        glassBlur: '18px',
        chartSeries: '#111820, #6b7a89, #9aa8b5, #c2ccd5, #b5a58e',
        inputBackground: 'rgba(255, 255, 255, 0.92)',
        modalBackground: 'rgba(255, 255, 255, 0.95)',
        hoverElevation: '0 14px 34px rgba(38, 55, 72, 0.15)'
      }
    }
  },

  'graphite-luxury': {
    label: 'Graphite Luxury',
    description: 'Charcoal graphite with metallic silver accents and enterprise restraint.',
    identity: {
      style: 'Charcoal and metallic silver',
      surfaceStyle: 'Premium monochrome cards with refined separators',
      navigation: 'Solid graphite navigation with silver dividers',
      typography: 'Soft white typography with precise spacing',
      buttonStyle: 'Metallic silver buttons with graphite label',
      inputStyle: 'Graphite fields with subtle metallic borders',
      modalStyle: 'Graphite dialog with hairline silver separator',
      hoverStyle: 'Elegant elevation with metallic lighting',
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
    motion: {
      duration: 400,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      float: false,
      glow: false,
      reveal: 'section-reveal',
      hoverLift: -2,
      transition: 'refined'
    },
    tokens: {
      dark: {
        primary: '#c8ced5',
        accent: '#a9b3bd',
        background: '#16191d',
        surface: '#20252b',
        surfaceAlt: '#272d34',
        border: '#3c444d',
        text: '#eceff2',
        muted: '#9aa2ab',
        foreground: '#eceff2',
        surfaceSecondary: '#272d34',
        card: '#232930',
        cardBorder: '#3a424b',
        sidebarBackground: '#12151a',
        navbarBackground: '#1a1e24',
        secondary: '#8c959e',
        buttonBackground: '#d6dce2',
        buttonText: '#15191e',
        shadow: '0 20px 44px rgba(0, 0, 0, 0.42)',
        glassBackground: 'rgba(32, 37, 43, 0.9)',
        glassBorder: 'rgba(190, 200, 210, 0.18)',
        glassBlur: '12px',
        chartSeries: '#c8ced5, #a9b3bd, #78838e, #525c66, #b4a48c',
        inputBackground: '#1a1f25',
        modalBackground: 'rgba(27, 32, 38, 0.97)',
        hoverElevation: '0 14px 32px rgba(0, 0, 0, 0.4)'
      },
      light: {
        primary: '#39424b',
        accent: '#6c7782',
        background: '#eef0f2',
        surface: '#ffffff',
        surfaceAlt: '#e3e7ea',
        border: '#ccd2d8',
        text: '#1b2026',
        muted: '#6b747d',
        foreground: '#1b2026',
        surfaceSecondary: '#e3e7ea',
        card: '#ffffff',
        cardBorder: '#d3d9de',
        sidebarBackground: '#e4e8eb',
        navbarBackground: '#f7f8f9',
        secondary: '#78828b',
        buttonBackground: '#39424b',
        buttonText: '#ffffff',
        shadow: '0 18px 42px rgba(30, 38, 46, 0.16)',
        glassBackground: 'rgba(255, 255, 255, 0.92)',
        glassBorder: 'rgba(90, 102, 114, 0.2)',
        glassBlur: '10px',
        chartSeries: '#39424b, #6c7782, #99a3ac, #c0c7cd, #b4a48c',
        inputBackground: '#ffffff',
        modalBackground: 'rgba(255, 255, 255, 0.97)',
        hoverElevation: '0 12px 28px rgba(30, 38, 46, 0.16)'
      }
    }
  },

  'monochrome-fusion': {
    label: 'Monochrome Fusion',
    description: 'High-contrast black and white surfaces with translucent silver panels.',
    identity: {
      style: 'Black and white premium combination',
      surfaceStyle: 'Alternating black and white translucent panels',
      navigation: 'Monochrome navigation with minimal silver borders',
      typography: 'Elegant typography with deliberate contrast',
      buttonStyle: 'Inverted monochrome buttons',
      inputStyle: 'High-contrast fields with thin silver borders',
      modalStyle: 'Interchangeable black or white glass dialog',
      hoverStyle: 'Interactive glass panels with crisp inversion',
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
    motion: {
      duration: 440,
      easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
      float: true,
      glow: false,
      reveal: 'mono-reveal',
      hoverLift: -3,
      transition: 'contrast'
    },
    tokens: {
      dark: {
        primary: '#ffffff',
        accent: '#cfcfcf',
        background: '#000000',
        surface: '#0d0d0d',
        surfaceAlt: '#1a1a1a',
        border: '#4d4d4d',
        text: '#ffffff',
        muted: '#b3b3b3',
        foreground: '#ffffff',
        surfaceSecondary: '#1a1a1a',
        card: 'rgba(10, 10, 10, 0.88)',
        cardBorder: '#3d3d3d',
        sidebarBackground: '#000000',
        navbarBackground: 'rgba(0, 0, 0, 0.9)',
        secondary: '#a6a6a6',
        buttonBackground: '#ffffff',
        buttonText: '#000000',
        shadow: '0 24px 56px rgba(0, 0, 0, 0.7)',
        glassBackground: 'rgba(0, 0, 0, 0.62)',
        glassBorder: 'rgba(255, 255, 255, 0.24)',
        glassBlur: '16px',
        chartSeries: '#ffffff, #cfcfcf, #9a9a9a, #6b6b6b, #3d3d3d',
        inputBackground: 'rgba(0, 0, 0, 0.82)',
        modalBackground: 'rgba(8, 8, 8, 0.95)',
        hoverElevation: '0 18px 40px rgba(0, 0, 0, 0.66)'
      },
      light: {
        primary: '#000000',
        accent: '#4d4d4d',
        background: '#f2f2f2',
        surface: '#ffffff',
        surfaceAlt: '#000000',
        border: '#b8b8b8',
        text: '#070707',
        muted: '#5c5c5c',
        foreground: '#070707',
        surfaceSecondary: '#e6e6e6',
        card: '#ffffff',
        cardBorder: '#c9c9c9',
        sidebarBackground: '#000000',
        navbarBackground: '#ffffff',
        secondary: '#666666',
        buttonBackground: '#000000',
        buttonText: '#ffffff',
        shadow: '0 20px 48px rgba(0, 0, 0, 0.18)',
        glassBackground: 'rgba(255, 255, 255, 0.78)',
        glassBorder: 'rgba(0, 0, 0, 0.2)',
        glassBlur: '14px',
        chartSeries: '#000000, #585858, #8f8f8f, #bfbfbf, #e6e6e6',
        inputBackground: '#ffffff',
        modalBackground: 'rgba(255, 255, 255, 0.96)',
        hoverElevation: '0 14px 32px rgba(0, 0, 0, 0.2)'
      }
    }
  }
};

const DEFAULT_PLATFORM_THEME = 'obsidian-glass';

function resolvePresetId(preset) {
  if (PLATFORM_THEME_PRESETS[preset]) return preset;
  return LEGACY_PRESET_MAP[preset] || DEFAULT_PLATFORM_THEME;
}

function presetData(preset) {
  return PLATFORM_THEME_PRESETS[resolvePresetId(preset)];
}

/**
 * Presentation-only keys returned by the catalog. They are accepted on a
 * round trip so an admin design client can echo a preset back verbatim, but
 * they are not persisted: themeService only writes THEME_TOKEN_KEYS.
 */
const DERIVED_THEME_TOKEN_KEYS = Object.keys(
  PLATFORM_THEME_PRESETS[DEFAULT_PLATFORM_THEME].tokens.dark
).filter((key) => !THEME_TOKEN_KEYS.includes(key));

module.exports = {
  DEFAULT_PLATFORM_THEME,
  DERIVED_THEME_TOKEN_KEYS,
  LEGACY_PRESET_MAP,
  PLATFORM_THEME_PRESETS,
  THEME_MODES,
  THEME_TOKEN_KEYS,
  resolvePresetId
};
