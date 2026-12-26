const mongoose = require('mongoose');

const codingAccountVerificationChallengeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CodingPlatformConnection',
      required: true,
    },
    platform: { type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'], required: true },
    usernameLower: { type: String, required: true, trim: true, lowercase: true },
    tokenHash: { type: String, required: true },
    tokenHint: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'MANUAL_REVIEW', 'EXPIRED', 'CANCELLED'],
      default: 'PENDING',
    },
  },
  { timestamps: true }
);

codingAccountVerificationChallengeSchema.index({ userId: 1, platform: 1, status: 1, expiresAt: -1 });
codingAccountVerificationChallengeSchema.index({ tokenHash: 1 });

module.exports = mongoose.model(
  'CodingAccountVerificationChallenge',
  codingAccountVerificationChallengeSchema
);
