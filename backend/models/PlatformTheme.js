const mongoose = require('mongoose');
const { DEFAULT_PLATFORM_THEME } = require('../config/themePresets');

const tokenShape = () => ({
  primary: { type: String, default: '' },
  accent: { type: String, default: '' },
  background: { type: String, default: '' },
  surface: { type: String, default: '' },
  surfaceAlt: { type: String, default: '' },
  border: { type: String, default: '' },
  text: { type: String, default: '' },
  muted: { type: String, default: '' }
});

const platformThemeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    preset: { type: String, required: true, default: DEFAULT_PLATFORM_THEME },
    tokens: {
      dark: tokenShape(),
      light: tokenShape()
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

platformThemeSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.models.PlatformTheme || mongoose.model('PlatformTheme', platformThemeSchema);
