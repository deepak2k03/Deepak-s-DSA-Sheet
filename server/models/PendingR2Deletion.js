const mongoose = require('mongoose');

const pendingR2DeletionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    bucket: { type: String, required: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, trim: true, default: 'cleanup' },
    attempts: { type: Number, default: 1 },
    nextRetryAt: { type: Date, default: Date.now },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);

pendingR2DeletionSchema.index({ nextRetryAt: 1, attempts: 1 });
pendingR2DeletionSchema.index({ key: 1, bucket: 1 }, { unique: true });

module.exports = mongoose.model('PendingR2Deletion', pendingR2DeletionSchema);
