const mongoose = require('mongoose');

const codingPlatformConnectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    platform: { type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'], required: true },
    username: { type: String, required: true, trim: true },
    usernameLower: { type: String, required: true, trim: true, lowercase: true },
    ownershipStatus: {
      type: String,
      enum: ['UNVERIFIED', 'PENDING', 'VERIFIED', 'MANUAL_REVIEW', 'REVOKED'],
      default: 'UNVERIFIED',
    },
    ownershipVerifiedAt: { type: Date, default: null },
    ownershipReviewedBy: { type: String, default: '' },
    lastSyncedAt: { type: Date, default: null },
    lastSyncStatus: {
      type: String,
      enum: ['NEVER', 'SUCCESS', 'PARTIAL', 'FAILED', 'RATE_LIMITED', 'UNAVAILABLE'],
      default: 'NEVER',
    },
    lastSyncError: { type: String, default: '' },
    connectionStatus: {
      type: String,
      enum: ['ACTIVE', 'DISCONNECTED', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    disconnectedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

codingPlatformConnectionSchema.index({ userId: 1, platform: 1, connectionStatus: 1 });
codingPlatformConnectionSchema.index({ ownershipStatus: 1, platform: 1 });
// Prevent multiple CareerQuant accounts from actively verifying ownership of the same external handle
codingPlatformConnectionSchema.index(
  { platform: 1, usernameLower: 1 },
  {
    unique: true,
    partialFilterExpression: {
      connectionStatus: 'ACTIVE',
      ownershipStatus: 'VERIFIED',
    },
  }
);

module.exports = mongoose.model('CodingPlatformConnection', codingPlatformConnectionSchema);
