const mongoose = require('mongoose');

const userTopicActivitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topicId: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', default: null },
    topicSlug: { type: String, required: true, trim: true, lowercase: true },
    lastSolvedProblemId: { type: Number, required: true },
    lastSolvedAt: { type: Date, required: true },
    source: {
      type: String,
      enum: ['manual', 'verified'],
      default: 'manual',
    },
  },
  { timestamps: true }
);

userTopicActivitySchema.index({ userId: 1, topicSlug: 1 }, { unique: true });
userTopicActivitySchema.index({ userId: 1, lastSolvedAt: -1 });

module.exports = mongoose.model('UserTopicActivity', userTopicActivitySchema);
