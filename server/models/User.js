const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true },
  usernameLower: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  displayName: { type: String, trim: true, default: '' },
  platformProfiles: {
    leetcode: { type: String, trim: true, default: '' },
    codestudio: { type: String, trim: true, default: '' },
    geeksforgeeks: { type: String, trim: true, default: '' },
    interviewbit: { type: String, trim: true, default: '' },
    codechef: { type: String, trim: true, default: '' },
    codeforces: { type: String, trim: true, default: '' },
    hackerrank: { type: String, trim: true, default: '' },
    hackerearth: { type: String, trim: true, default: '' },
    atcoder: { type: String, trim: true, default: '' },
    algomaster: { type: String, trim: true, default: '' },
  },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  authProvider: { type: String, default: 'local' },
  googleId: { type: String, unique: true, sparse: true },
  solvedProblems: [{ type: String }],
  solvedHistory: [
    {
      problemId: { type: String, required: true },
      solvedAt: { type: Date, default: Date.now },
    },
  ],
  revisionProblems: [{ type: String }],
  problemNotes: [
    {
      problemId: { type: String, required: true },
      note: { type: String, default: '' },
      updatedAt: { type: Date, default: Date.now },
    }
  ],
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  isActive: { type: Boolean, default: true },
  emailVerified: { type: Boolean, default: false },
  emailVerificationToken: { type: String, default: '' },
  emailVerificationExpires: { type: Date, default: null },
  passwordResetToken: { type: String, default: '' },
  passwordResetExpires: { type: Date, default: null },
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },
  tokenVersion: { type: Number, default: 0 },
  tokensInvalidBefore: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);