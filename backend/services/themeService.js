const PlatformTheme = require('../models/PlatformTheme');
const {
  DEFAULT_PLATFORM_THEME,
  PLATFORM_THEME_PRESETS,
  THEME_MODES,
  THEME_TOKEN_KEYS
} = require('../config/themePresets');

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function presetData(preset) {
  return PLATFORM_THEME_PRESETS[preset] || PLATFORM_THEME_PRESETS[DEFAULT_PLATFORM_THEME];
}

function cloneTokens(preset) {
  const source = presetData(preset).tokens;
  return {
    dark: { ...source.dark },
    light: { ...source.light }
  };
}

function normalizeTokenPatch(tokens = {}) {
  if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) return {};
  const clean = {};
  for (const key of THEME_TOKEN_KEYS) {
    const value = tokens[key];
    if (typeof value === 'string' && HEX_COLOR.test(value.trim())) {
      clean[key] = value.trim().toLowerCase();
    }
  }
  return clean;
}

function publicTheme(doc) {
  const preset = presetData(doc?.preset || DEFAULT_PLATFORM_THEME);
  const presetKey = PLATFORM_THEME_PRESETS[doc?.preset] ? doc.preset : DEFAULT_PLATFORM_THEME;
  const defaults = preset.tokens;
  const stored = doc?.tokens || {};
  return {
    preset: presetKey,
    label: preset.label,
    description: preset.description,
    updatedAt: doc?.updatedAt || null,
    tokens: {
      dark: { ...defaults.dark, ...normalizeTokenPatch(stored.dark) },
      light: { ...defaults.light, ...normalizeTokenPatch(stored.light) }
    }
  };
}

async function getPlatformTheme() {
  const doc = await PlatformTheme.findOne({ key: 'global' }).lean();
  return publicTheme(doc);
}

async function getAdminTheme() {
  const current = await getPlatformTheme();
  return {
    ...current,
    presets: Object.entries(PLATFORM_THEME_PRESETS).map(([key, value]) => ({
      key,
      label: value.label,
      description: value.description,
      tokens: value.tokens
    })),
    modes: THEME_MODES
  };
}

async function updatePlatformTheme({ preset, tokens, mode, updatedBy } = {}) {
  const nextPreset = PLATFORM_THEME_PRESETS[preset] ? preset : DEFAULT_PLATFORM_THEME;
  const existing = await PlatformTheme.findOne({ key: 'global' });
  const base = existing ? publicTheme(existing).tokens : cloneTokens(nextPreset);
  const nextTokens = existing && nextPreset === existing.preset ? { ...base } : cloneTokens(nextPreset);

  if (tokens && typeof tokens === 'object') {
    if (THEME_MODES.includes(mode)) {
      nextTokens[mode] = {
        ...nextTokens[mode],
        ...normalizeTokenPatch(tokens)
      };
    } else {
      for (const item of THEME_MODES) {
        nextTokens[item] = { ...nextTokens[item], ...normalizeTokenPatch(tokens) };
      }
    }
  }

  const update = {
    $set: {
      preset: nextPreset,
      tokens: nextTokens,
      updatedBy: updatedBy || null
    },
    $setOnInsert: { key: 'global' }
  };

  const doc = await PlatformTheme.findOneAndUpdate({ key: 'global' }, update, {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true
  }).lean();

  return publicTheme(doc);
}

async function resetPlatformTheme(updatedBy) {
  await PlatformTheme.deleteOne({ key: 'global' });
  return {
    ...publicTheme(null),
    updatedBy: updatedBy || null
  };
}

module.exports = {
  getPlatformTheme,
  getAdminTheme,
  updatePlatformTheme,
  resetPlatformTheme
};
