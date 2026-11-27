const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, default: null },
    targetRepository: { type: mongoose.Schema.Types.ObjectId, ref: 'Repository', index: true, default: null },
    summary: { type: String, trim: true, maxlength: 300, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }
  },
  { timestamps: true }
);

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ admin: 1, createdAt: -1 });

adminAuditLogSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.models.AdminAuditLog || mongoose.model('AdminAuditLog', adminAuditLogSchema);
