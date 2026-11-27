const mongoose = require('mongoose');

const testPlanSchema = new mongoose.Schema(
  {
    repository: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    filePath: { type: String, required: true, trim: true, maxlength: 500 },
    framework: { type: String, enum: ['jest', 'vitest'], default: 'jest' },
    generatedBy: {
      type: String,
      enum: ['ai', 'static-analysis'],
      default: 'static-analysis'
    },
    status: { type: String, enum: ['generated', 'failed'], default: 'generated' },
    title: { type: String, trim: true, maxlength: 200, default: '' },
    summary: { type: String, trim: true, maxlength: 1000, default: '' },
    caseCount: { type: Number, default: 0, min: 0 },
    content: { type: String, select: false },
    provider: { type: String, default: '' },
    model: { type: String, default: '' },
    warnings: { type: [String], default: [] },
    latencyMs: { type: Number, default: 0 },
    tokenUsage: {
      prompt: { type: Number, default: 0 },
      completion: { type: Number, default: 0 },
      total: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

testPlanSchema.index({ repository: 1, createdAt: -1 });
testPlanSchema.index({ user: 1, createdAt: -1 });

testPlanSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    delete ret.__v;
    delete ret.content;
    return ret;
  }
});

module.exports = mongoose.models.TestPlan || mongoose.model('TestPlan', testPlanSchema);
