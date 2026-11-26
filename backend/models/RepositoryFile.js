const mongoose = require('mongoose');

const symbolSchema = new mongoose.Schema(
  {
    name: String,
    kind: String,
    line: Number
  },
  { _id: false }
);

const apiCallSchema = new mongoose.Schema(
  {
    method: String,
    url: String,
    line: Number
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    method: String,
    path: String,
    line: Number
  },
  { _id: false }
);

const repositoryFileSchema = new mongoose.Schema(
  {
    repository: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true
    },
    path: { type: String, required: true },
    name: { type: String, required: true },
    extension: { type: String, default: '' },
    language: { type: String, default: 'text' },
    size: { type: Number, default: 0 },
    lines: { type: Number, default: 0 },
    content: { type: String, select: false },
    hash: { type: String, default: '' },
    imports: { type: [String], default: [] },
    resolvedImports: { type: [String], default: [] },
    exports: { type: [String], default: [] },
    symbols: { type: [symbolSchema], default: [] },
    apiCalls: { type: [apiCallSchema], default: [] },
    routes: { type: [routeSchema], default: [] },
    isBinary: { type: Boolean, default: false },
    isEntryPoint: { type: Boolean, default: false },
    layer: {
      type: String,
      enum: ['frontend', 'backend', 'database', 'shared', 'docs', 'config', 'other'],
      default: 'other'
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.content;
        delete ret.__v;
        return ret;
      }
    }
  }
);

repositoryFileSchema.index({ repository: 1, path: 1 }, { unique: true });
repositoryFileSchema.index({ repository: 1, language: 1 });
repositoryFileSchema.index({ repository: 1, resolvedImports: 1 });
repositoryFileSchema.index({ repository: 1, layer: 1 });

module.exports = mongoose.model('RepositoryFile', repositoryFileSchema);
