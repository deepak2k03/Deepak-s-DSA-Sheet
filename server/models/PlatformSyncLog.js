const mongoose = require('mongoose');

const platformSyncLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CodingPlatformConnection',
      default: null,
    },
    platform: { type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'], required: true },
    syncStatus: {
      type: String,
      enum: ['SUCCESS', 'PARTIAL', 'FAILED', 'RATE_LIMITED', 'UNAVAILABLE'],
      required: true,
    },
    fetchedCount: { type: Number, default: 0 },
    matchedCount: { type: Number, default: 0 },
    newlyVerifiedCount: { type: Number, default: 0 },
    alreadyVerifiedCount: { type: Number, default: 0 },
    startedAt: { type: Date, required: true, default: Date.now },
    completedAt: { type: Date, default: Date.now },
    errorCode: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

platformSyncLogSchema.index({ userId: 1, platform: 1, startedAt: -1 });
platformSyncLogSchema.index({ syncStatus: 1, startedAt: -1 });

module.exports = mongoose.model('PlatformSyncLog', platformSyncLogSchema);
