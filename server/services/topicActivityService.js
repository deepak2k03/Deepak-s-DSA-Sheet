const mongoose = require('mongoose');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const User = require('../models/User');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const UserTopicActivity = require('../models/UserTopicActivity');
const { getCachedProblems, setCachedProblems } = require('../utils/problemCache');
const { getCanonicalTopicSlug } = require('../utils/topics');

const isModelReady = (model, method) =>
  mongoose.connection.readyState === 1 || model[method] !== mongoose.Model[method];

const toValidDate = (value) => {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

/**
 * Persists or updates a user's per-topic meaningful solve activity monotonically
 * so older delayed events never overwrite more recent topic activity.
 */
async function recordTopicSolveActivity({
  userId,
  problemId,
  topic,
  topicId = null,
  solvedAt = new Date(),
  source = 'manual',
}) {
  if (!userId || !isModelReady(UserTopicActivity, 'findOneAndUpdate')) return null;

  const numericProblemId = Number(problemId);
  const topicSlug = getCanonicalTopicSlug(topic);
  const activityDate = toValidDate(solvedAt) || new Date();

  if (!topicSlug || !Number.isInteger(numericProblemId) || numericProblemId <= 0) {
    return null;
  }

  let resolvedTopicId = topicId || null;
  if (!resolvedTopicId && isModelReady(Topic, 'findOne')) {
    const topicDoc = await Topic.findOne({ slug: topicSlug, isDeleted: { $ne: true } })
      .select('_id')
      .lean();
    if (topicDoc?._id) resolvedTopicId = topicDoc._id;
  }

  const normalizedSource = source === 'verified' ? 'verified' : 'manual';
  const updateSet = {
    topicSlug,
    ...(resolvedTopicId ? { topicId: resolvedTopicId } : {}),
    lastSolvedProblemId: numericProblemId,
    lastSolvedAt: activityDate,
    source: normalizedSource,
  };

  const updatedNewer = await UserTopicActivity.findOneAndUpdate(
    {
      userId,
      topicSlug,
      lastSolvedAt: { $lt: activityDate },
    },
    { $set: updateSet },
    { new: true }
  );

  if (updatedNewer) {
    return updatedNewer;
  }

  if (isModelReady(UserTopicActivity, 'findOne')) {
    const existing = await UserTopicActivity.findOne({ userId, topicSlug }).lean();
    if (existing && existing.lastSolvedAt) {
      return existing;
    }
  }

  try {
    return await UserTopicActivity.findOneAndUpdate(
      { userId, topicSlug },
      { $setOnInsert: updateSet },
      { upsert: true, new: true }
    );
  } catch (err) {
    if (err && err.code === 11000) {
      return await UserTopicActivity.findOneAndUpdate(
        { userId, topicSlug, lastSolvedAt: { $lt: activityDate } },
        { $set: updateSet },
        { new: true }
      );
    }
    throw err;
  }
}

/**
 * Recomputes a topic's latest remaining valid activity after an unmark or revocation event.
 */
async function recomputeTopicActivityForUser({
  userId,
  topic,
  userDoc = null,
}) {
  if (!userId || !isModelReady(UserTopicActivity, 'findOneAndUpdate')) return null;

  const topicSlug = getCanonicalTopicSlug(topic);
  if (!topicSlug) return null;

  const resolvedUser =
    userDoc ||
    (isModelReady(User, 'findById')
      ? await User.findById(userId).select('solvedProblems solvedHistory').lean()
      : null);

  if (!resolvedUser) return null;

  const solvedSet = new Set(
    (Array.isArray(resolvedUser.solvedProblems) ? resolvedUser.solvedProblems : []).map(String)
  );

  let allProblems = Problem.find === mongoose.Model.find ? getCachedProblems() : null;
  if (!allProblems && isModelReady(Problem, 'find')) {
    allProblems = await Problem.find({ isDeleted: { $ne: true } }).sort({ order: 1, id: 1 }).lean();
    if (Problem.find === mongoose.Model.find) {
      setCachedProblems(allProblems);
    }
  }

  const [progressDocs, evidenceDocs] = await Promise.all([
    isModelReady(UserProblemProgress, 'find')
      ? UserProblemProgress.find({ userId })
          .select('problemId personalCompletionStatus verificationStatus leaderboardEligible completedAt verifiedAt')
          .lean()
      : [],
    isModelReady(ProblemVerificationEvidence, 'find')
      ? ProblemVerificationEvidence.find({ userId, eligibilityStatus: 'ELIGIBLE' })
          .select('problemId externalSolvedAt verifiedAt')
          .lean()
      : [],
  ]);

  const topicProblemIds = new Set(
    (allProblems || [])
      .filter((p) => !p.isDeleted && getCanonicalTopicSlug(p.topic) === topicSlug && solvedSet.has(String(p.id)))
      .map((p) => Number(p.id))
  );

  if (topicProblemIds.size === 0) {
    if (isModelReady(UserTopicActivity, 'deleteOne')) {
      await UserTopicActivity.deleteOne({ userId, topicSlug });
    }
    return null;
  }

  const evidenceTimeByProblem = new Map();
  for (const ev of Array.isArray(evidenceDocs) ? evidenceDocs : []) {
    if (!ev) continue;
    const pid = Number(ev.problemId);
    const dt = toValidDate(ev.externalSolvedAt || ev.verifiedAt);
    if (!dt || !topicProblemIds.has(pid)) continue;
    const prev = evidenceTimeByProblem.get(pid);
    if (!prev || dt.getTime() > prev.getTime()) {
      evidenceTimeByProblem.set(pid, dt);
    }
  }

  let bestProblemId = null;
  let bestTimeMs = -1;
  let bestSource = 'manual';

  const consider = (problemId, rawDate, source) => {
    const pid = Number(problemId);
    if (!topicProblemIds.has(pid)) return;
    const dt = toValidDate(rawDate);
    if (!dt) return;
    const ms = dt.getTime();
    if (ms > bestTimeMs) {
      bestTimeMs = ms;
      bestProblemId = pid;
      bestSource = source;
    }
  };

  for (const h of Array.isArray(resolvedUser.solvedHistory) ? resolvedUser.solvedHistory : []) {
    if (h) consider(h.problemId, h.solvedAt, 'manual');
  }
  for (const doc of Array.isArray(progressDocs) ? progressDocs : []) {
    if (!doc || doc.personalCompletionStatus === 'NOT_SOLVED') continue;
    const isVerified = doc.leaderboardEligible && doc.verificationStatus === 'VERIFIED';
    const preferredEvidenceDate = isVerified ? evidenceTimeByProblem.get(Number(doc.problemId)) : null;
    consider(
      doc.problemId,
      preferredEvidenceDate || (isVerified ? doc.verifiedAt || doc.completedAt : doc.completedAt),
      isVerified ? 'verified' : 'manual'
    );
  }
  for (const [pid, dt] of evidenceTimeByProblem.entries()) {
    consider(pid, dt, 'verified');
  }

  if (bestProblemId === null || bestTimeMs < 0) {
    if (isModelReady(UserTopicActivity, 'deleteOne')) {
      await UserTopicActivity.deleteOne({ userId, topicSlug });
    }
    return null;
  }

  return await UserTopicActivity.findOneAndUpdate(
    { userId, topicSlug },
    {
      $set: {
        topicSlug,
        lastSolvedProblemId: bestProblemId,
        lastSolvedAt: new Date(bestTimeMs),
        source: bestSource,
      },
    },
    { upsert: true, new: true }
  );
}

module.exports = {
  recordTopicSolveActivity,
  recomputeTopicActivityForUser,
};
