const mongoose = require('mongoose');

const activityEventSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    category: {
      type: String,
      required: true,
      enum: ['auth', 'repository', 'indexing', 'ai', 'testing', 'architecture', 'github', 'account', 'admin'],
      index: true
    },
    type: { type: String, required: true, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: ['success', 'failed', 'info', 'warning'],
      default: 'success',
      index: true
    },
    repository: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', index: true },
    repositoryName: { type: String, trim: true, maxlength: 120, default: '' },
    message: { type: String, trim: true, maxlength: 300, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }
  },
  { timestamps: true }
);

activityEventSchema.index({ createdAt: -1 });
activityEventSchema.index({ user: 1, createdAt: -1 });
activityEventSchema.index({ category: 1, createdAt: -1 });
activityEventSchema.index({ repository: 1, createdAt: -1 });

activityEventSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.models.ActivityEvent || mongoose.model('ActivityEvent', activityEventSchema);
