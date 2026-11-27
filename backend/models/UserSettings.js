const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    theme: {
      type: String,
      enum: ['dark', 'light', 'system'],
      default: 'light'
    },
    ai: {
      provider: {
        type: String,
        enum: ['openai', 'ollama', 'custom', 'none'],
        default: 'openai'
      },
      baseUrl: { type: String, default: 'https://api.openai.com/v1' },
      model: { type: String, default: 'gpt-4o-mini' },
      embeddingModel: { type: String, default: 'text-embedding-3-small' },
      apiKeyEncrypted: { type: String, select: false, default: '' },
      temperature: { type: Number, default: 0.2, min: 0, max: 1.5 },
      maxTokens: { type: Number, default: 1800, min: 128, max: 8000 },
      embeddingEnabled: { type: Boolean, default: true }
    },
    github: {
      username: { type: String, default: '' },
      tokenEncrypted: { type: String, select: false, default: '' },
      connectedAt: Date
    },
    preferences: {
      defaultRepository: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository' },
      compactSidebar: { type: Boolean, default: false }
    },
    notifications: {
      indexingAlerts: { type: Boolean, default: true },
      productUpdates: { type: Boolean, default: false },
      weeklyDigest: { type: Boolean, default: false }
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.ai.apiKeyEncrypted;
        delete ret.github.tokenEncrypted;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model('UserSettings', settingsSchema);
