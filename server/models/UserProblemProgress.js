const mongoose = require('mongoose');

const userProblemProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    problemId: { type: Number, required: true },
    personalCompletionStatus: {
      type: String,
      enum: ['NOT_SOLVED', 'SELF_REPORTED', 'VERIFIED'],
      default: 'NOT_SOLVED',
    },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'VERIFIED', 'PENDING', 'FAILED', 'RATE_LIMITED', 'REVOKED'],
      default: 'UNVERIFIED',
    },
    completedAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    unverifiedAt: { type: Date, default: null },
    resetSubmissionIds: [{ type: String }],
    verifiedPlatforms: [{ type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'] }],
    leaderboardEligible: { type: Boolean, default: false },
    lastVerificationError: { type: String, default: '' },
  },
  { timestamps: true }
);

userProblemProgressSchema.index({ userId: 1, problemId: 1 }, { unique: true });
userProblemProgressSchema.index({
  leaderboardEligible: 1,
  verificationStatus: 1,
  userId: 1,
  verifiedAt: -1,
});
userProblemProgressSchema.index({ userId: 1, leaderboardEligible: 1 });

module.exports = mongoose.model('UserProblemProgress', userProblemProgressSchema);
