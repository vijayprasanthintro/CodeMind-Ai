const mongoose = require('mongoose');

const codeChunkSchema = new mongoose.Schema(
  {
    repository: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true
    },
    file: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RepositoryFile',
      required: true,
      index: true
    },
    path: { type: String, required: true },
    language: { type: String, default: 'text' },
    chunkIndex: { type: Number, required: true },
    startLine: { type: Number, required: true },
    endLine: { type: Number, required: true },
    content: { type: String, required: true },
    tokenCount: { type: Number, default: 0 },
    hash: { type: String, default: '' },
    keywords: { type: [String], default: [] },
    embedding: { type: [Number], default: [], select: false },
    embeddingModel: { type: String, default: '' },
    embeddingDim: { type: Number, default: 0 }
  },
  { timestamps: true }
);

codeChunkSchema.index({ repository: 1, file: 1 });
codeChunkSchema.index({ repository: 1, path: 1 });
codeChunkSchema.index({ file: 1, chunkIndex: 1 }, { unique: true });

module.exports = mongoose.model('CodeChunk', codeChunkSchema);
