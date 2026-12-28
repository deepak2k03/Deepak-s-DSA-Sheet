const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true },
  usernameLower: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
  displayName: { type: String, trim: true, default: '' },
  avatarUrl: { type: String, trim: true, default: null },
  profilePicture: {
    url: { type: String, default: null },
    key: { type: String, default: null },
    updatedAt: { type: Date, default: null },
  },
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
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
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

userSchema.pre('findOneAndDelete', async function () {
  try {
    const doc = await this.model.findOne(this.getFilter()).select('_id profilePicture').lean();
    if (doc && doc.profilePicture && doc.profilePicture.key) {
      const { purgeUserProfilePictureOnDelete } = require('../services/profilePictureStorage');
      await purgeUserProfilePictureOnDelete(doc);
    }
  } catch (err) {
    console.error('[User] Pre-delete profile picture cleanup error:', err.message);
  }
});

module.exports = mongoose.model('User', userSchema);