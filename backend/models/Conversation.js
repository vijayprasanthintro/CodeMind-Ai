const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    repository: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Repository',
      required: true,
      index: true
    },
    title: {
      type: String,
      default: 'New conversation',
      maxlength: 160
    },
    messageCount: { type: Number, default: 0 },
    lastMessagePreview: { type: String, default: '' },
    lastMessageAt: Date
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

conversationSchema.index({ user: 1, repository: 1, updatedAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
