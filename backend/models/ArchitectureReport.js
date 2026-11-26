const mongoose = require('mongoose');

const architectureReportSchema = new mongoose.Schema(
  {
    repository: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: ['ready', 'failed'],
      default: 'ready'
    },
    summary: { type: String, default: '' },
    aiNarrative: { type: String, default: '' },
    sections: { type: mongoose.Schema.Types.Mixed, default: {} },
    diagrams: { type: mongoose.Schema.Types.Mixed, default: {} },
    metadata: {
      model: { type: String, default: '' },
      provider: { type: String, default: '' },
      generatedBy: { type: String, default: 'static-analysis' },
      fileCount: { type: Number, default: 0 },
      chunkCount: { type: Number, default: 0 },
      indexVersion: { type: Number, default: 0 }
    },
    warnings: { type: [String], default: [] },
    generatedAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

architectureReportSchema.index({ repository: 1, createdAt: -1 });

module.exports = mongoose.model('ArchitectureReport', architectureReportSchema);
