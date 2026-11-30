const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema(
  {
    phase: { type: String, default: 'pending' },
    percent: { type: Number, default: 0, min: 0, max: 100 },
    processed: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    message: { type: String, default: '' },
    startedAt: Date,
    completedAt: Date
  },
  { _id: false }
);

const languageStatSchema = new mongoose.Schema(
  {
    name: String,
    files: Number,
    lines: Number
  },
  { _id: false }
);

const githubSchema = new mongoose.Schema(
  {
    owner: String,
    repo: String,
    fullName: String,
    url: String,
    htmlUrl: String,
    branch: String,
    defaultBranch: String,
    isPrivate: Boolean,
    stars: Number,
    description: String,
    lastCommitSha: String
  },
  { _id: false }
);

const repositorySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Repository name is required'],
      trim: true,
      maxlength: [120, 'Repository name is too long']
    },
    nameKey: { type: String, required: true },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: ''
    },
    source: {
      type: String,
      enum: ['zip', 'github'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'queued', 'extracting', 'scanning', 'indexing', 'ready', 'failed'],
      default: 'pending',
      index: true
    },
    github: { type: githubSchema, default: undefined },
    stats: {
      fileCount: { type: Number, default: 0 },
      chunkCount: { type: Number, default: 0 },
      totalLines: { type: Number, default: 0 },
      totalBytes: { type: Number, default: 0 },
      languages: { type: [languageStatSchema], default: [] },
      embeddingModel: { type: String, default: '' },
      embeddingProvider: { type: String, default: '' }
    },
    indexProgress: { type: progressSchema, default: () => ({}) },
    indexVersion: { type: Number, default: 0 },
    lastIndexedAt: Date,
    errorMessage: { type: String, default: '' },
    warnings: { type: [String], default: [] },
    localPath: { type: String, select: false },
    archived: { type: Boolean, default: false }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret.localPath;
        delete ret.__v;
        delete ret.nameKey;
        return ret;
      }
    }
  }
);

repositorySchema.pre('validate', function setNameKey(next) {
  if (this.name) this.nameKey = this.name.trim().toLowerCase();
  next();
});

repositorySchema.index({ owner: 1, nameKey: 1 }, { unique: true });
repositorySchema.index({ owner: 1, createdAt: -1 });

repositorySchema.virtual('isReady').get(function isReady() {
  return this.status === 'ready';
});

module.exports = mongoose.model('Repository', repositorySchema);
