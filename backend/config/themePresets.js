const THEME_MODES = ['dark', 'light'];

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

const PLATFORM_THEME_PRESETS = {
  'premium-dark': {
    label: 'Premium Dark',
    description: 'Charcoal surfaces, warm metallic accents, and calm contrast.',
    tokens: {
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
    }
  },
  'premium-light': {
    label: 'Premium Light',
    description: 'Crisp white cards, soft borders, and restrained teal accents.',
    tokens: {
      dark: {
        primary: '#6ee7d5',
        accent: '#e2c08d',
        background: '#0b0f13',
        surface: '#131a21',
        surfaceAlt: '#1a232c',
        border: '#2b3742',
        text: '#eef3f6',
        muted: '#9fabb6'
      },
      light: {
        primary: '#0d9488',
        accent: '#b45309',
        background: '#f8fafc',
        surface: '#ffffff',
        surfaceAlt: '#f1f5f9',
        border: '#dfe5eb',
        text: '#17212b',
        muted: '#5f6b78'
      }
    }
  },
  'midnight-blue': {
    label: 'Midnight Blue',
    description: 'Deep navy workspace with precise blue highlights.',
    tokens: {
      dark: {
        primary: '#60a5fa',
        accent: '#93c5fd',
        background: '#060b16',
        surface: '#0e192c',
        surfaceAlt: '#14213a',
        border: '#22385c',
        text: '#e8f0fb',
        muted: '#94a7c4'
      },
      light: {
        primary: '#1d4ed8',
        accent: '#4338ca',
        background: '#f5f8fd',
        surface: '#ffffff',
        surfaceAlt: '#eef3fb',
        border: '#dbe4f2',
        text: '#172033',
        muted: '#62708a'
      }
    }
  },
  aurora: {
    label: 'Aurora',
    description: 'Layered green and cyan light with a dark technical base.',
    tokens: {
      dark: {
        primary: '#4ade80',
        accent: '#38bdf8',
        background: '#06110f',
        surface: '#0e1c19',
        surfaceAlt: '#142a25',
        border: '#21443a',
        text: '#e7f6ee',
        muted: '#91ad9f'
      },
      light: {
        primary: '#059669',
        accent: '#0284c7',
        background: '#f4fbf7',
        surface: '#ffffff',
        surfaceAlt: '#eaf7f0',
        border: '#d3e9dd',
        text: '#14281f',
        muted: '#5f7a6b'
      }
    }
  },
  'cyber-purple': {
    label: 'Cyber Purple',
    description: 'Violet display accents on a controlled near-black canvas.',
    tokens: {
      dark: {
        primary: '#a78bfa',
        accent: '#f0abfc',
        background: '#090613',
        surface: '#151026',
        surfaceAlt: '#1e1735',
        border: '#352a55',
        text: '#f1ecfb',
        muted: '#a69cbe'
      },
      light: {
        primary: '#7c3aed',
        accent: '#c026d3',
        background: '#faf8ff',
        surface: '#ffffff',
        surfaceAlt: '#f3eefe',
        border: '#e4dbf5',
        text: '#241834',
        muted: '#6d5f83'
      }
    }
  },
  emerald: {
    label: 'Emerald',
    description: 'Rich green surfaces with a professional editorial feel.',
    tokens: {
      dark: {
        primary: '#34d399',
        accent: '#a3e635',
        background: '#07120e',
        surface: '#10221a',
        surfaceAlt: '#163024',
        border: '#275140',
        text: '#e8f7ef',
        muted: '#93b3a2'
      },
      light: {
        primary: '#047857',
        accent: '#4d7c0f',
        background: '#f5fbf7',
        surface: '#ffffff',
        surfaceAlt: '#ebf7f0',
        border: '#d5e9dd',
        text: '#14291f',
        muted: '#5c7768'
      }
    }
  },
  'minimal-professional': {
    label: 'Minimal Professional',
    description: 'Near-monochrome UI with restrained slate accents.',
    tokens: {
      dark: {
        primary: '#cbd5e1',
        accent: '#94a3b8',
        background: '#0a0c0f',
        surface: '#12161b',
        surfaceAlt: '#1a2027',
        border: '#2a323b',
        text: '#edf1f5',
        muted: '#9aa4b0'
      },
      light: {
        primary: '#334155',
        accent: '#64748b',
        background: '#f8fafc',
        surface: '#ffffff',
        surfaceAlt: '#f1f5f9',
        border: '#dde3ea',
        text: '#17212b',
        muted: '#64748b'
      }
    }
  }
};

const DEFAULT_PLATFORM_THEME = 'premium-dark';

module.exports = {
  DEFAULT_PLATFORM_THEME,
  PLATFORM_THEME_PRESETS,
  THEME_MODES,
  THEME_TOKEN_KEYS
};
