const PlatformTheme = require('../models/PlatformTheme');
const {
  DEFAULT_PLATFORM_THEME,
  PLATFORM_THEME_PRESETS,
  THEME_MODES,
  THEME_TOKEN_KEYS,
  resolvePresetId
} = require('../config/themePresets');

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function presetData(preset) {
  return PLATFORM_THEME_PRESETS[resolvePresetId(preset)];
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
  const preset = resolvePresetId(doc?.preset || DEFAULT_PLATFORM_THEME);
  const presetConfig = presetData(preset);
  const defaults = presetConfig.tokens;
  const overrides = {
    dark: normalizeTokenPatch(doc?.tokens?.dark),
    light: normalizeTokenPatch(doc?.tokens?.light)
  };

  return {
    preset,
    activeTheme: preset,
    label: presetConfig.label,
    description: presetConfig.description,
    identity: { ...presetConfig.identity, palette: [...presetConfig.identity.palette] },
    glass: { ...presetConfig.glass },
    motion: { ...presetConfig.motion },
    updatedAt: doc?.updatedAt || null,
    tokens: {
      dark: { ...defaults.dark, ...overrides.dark },
      light: { ...defaults.light, ...overrides.light }
    }
  };
}

function catalogEntry(key, config) {
  return {
    key,
    label: config.label,
    description: config.description,
    identity: { ...config.identity, palette: [...config.identity.palette] },
    glass: { ...config.glass },
    motion: { ...config.motion },
    tokens: {
      dark: { ...config.tokens.dark },
      light: { ...config.tokens.light }
    }
  };
}

async function getPlatformTheme() {
  const doc = await PlatformTheme.findOne({ key: 'global' }).lean();
  return publicTheme(doc);
}

async function getAdminTheme() {
  const theme = await getPlatformTheme();
  return {
    ...theme,
    presets: Object.entries(PLATFORM_THEME_PRESETS).map(([key, config]) => catalogEntry(key, config)),
    modes: [...THEME_MODES]
  };
}

async function updatePlatformTheme({ preset, tokens, mode, updatedBy } = {}) {
  const nextPreset = resolvePresetId(preset || DEFAULT_PLATFORM_THEME);
  const existing = await PlatformTheme.findOne({ key: 'global' }).lean();

  let nextTokens;
  if (existing && nextPreset === resolvePresetId(existing.preset)) {
    nextTokens = {
      dark: { ...publicTheme(existing).tokens.dark },
      light: { ...publicTheme(existing).tokens.light }
    };
  } else {
    nextTokens = cloneTokens(nextPreset);
  }

  if (tokens && typeof tokens === 'object' && !Array.isArray(tokens)) {
    const nestedModes = THEME_MODES.filter(
      (candidate) => tokens[candidate] && typeof tokens[candidate] === 'object' && !Array.isArray(tokens[candidate])
    );
    if (nestedModes.length) {
      for (const candidate of nestedModes) {
        nextTokens[candidate] = { ...nextTokens[candidate], ...normalizeTokenPatch(tokens[candidate]) };
      }
    } else {
      const patch = normalizeTokenPatch(tokens);
      if (THEME_MODES.includes(mode)) {
        nextTokens[mode] = { ...nextTokens[mode], ...patch };
      } else {
        nextTokens.dark = { ...nextTokens.dark, ...patch };
        nextTokens.light = { ...nextTokens.light, ...patch };
      }
    }
  }

  const doc = await PlatformTheme.findOneAndUpdate(
    { key: 'global' },
    {
      $set: {
        preset: nextPreset,
        tokens: nextTokens,
        updatedBy: updatedBy || null
      },
      $setOnInsert: { key: 'global' }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();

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
