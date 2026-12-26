const mongoose = require('mongoose');

const problemVerificationEvidenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    problemId: { type: Number, required: true },
    platform: { type: String, enum: ['LEETCODE', 'GFG', 'CODEFORCES'], required: true },
    platformUsername: { type: String, required: true, trim: true },
    connectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CodingPlatformConnection',
      required: true,
    },
    externalProblemId: { type: String, trim: true, default: '' },
    externalProblemSlug: { type: String, required: true, trim: true, lowercase: true },
    externalSubmissionId: { type: String, trim: true, default: '' },
    externalSolvedAt: { type: Date, default: null },
    verifiedAt: { type: Date, required: true, default: Date.now },
    eligibilityStatus: {
      type: String,
      enum: ['ELIGIBLE', 'SUSPENDED_DISCONNECTED', 'REVOKED'],
      default: 'ELIGIBLE',
    },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: String, default: '' },
    revokedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

problemVerificationEvidenceSchema.index(
  { userId: 1, problemId: 1, platform: 1, connectionId: 1 },
  { unique: true }
);
problemVerificationEvidenceSchema.index({ userId: 1, problemId: 1, eligibilityStatus: 1 });
problemVerificationEvidenceSchema.index({ connectionId: 1, eligibilityStatus: 1 });

module.exports = mongoose.model(
  'ProblemVerificationEvidence',
  problemVerificationEvidenceSchema
);
