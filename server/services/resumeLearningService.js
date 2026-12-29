const mongoose = require('mongoose');
const Topic = require('../models/Topic');
const Problem = require('../models/Problem');
const User = require('../models/User');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const UserTopicActivity = require('../models/UserTopicActivity');
const { getCachedProblems, setCachedProblems } = require('../utils/problemCache');
const { getCanonicalTopicSlug } = require('../utils/topics');

const isModelReady = (model, method) =>
  mongoose.connection.readyState === 1 || model[method] !== mongoose.Model[method];

const toValidTimeMs = (value) => {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  const ms = dt.getTime();
  return Number.isNaN(ms) ? null : ms;
};

/**
 * Deterministic next unsolved problem selector within a canonically ordered topic list.
 * Searches forward from `lastSolvedProblemId`, wraps to index 0, and returns null if 100% solved.
 */
function selectNextUnsolvedProblem(orderedProblems = [], solvedSet = new Set(), lastSolvedProblemId = null) {
  if (!Array.isArray(orderedProblems) || orderedProblems.length === 0) {
    return null;
  }

  const normalizedLastId =
    lastSolvedProblemId !== null && lastSolvedProblemId !== undefined
      ? String(lastSolvedProblemId)
      : null;

  let anchorIdx = -1;
  if (normalizedLastId) {
    anchorIdx = orderedProblems.findIndex((p) => String(p.id) === normalizedLastId);
  }

  if (anchorIdx >= 0) {
    for (let i = anchorIdx + 1; i < orderedProblems.length; i++) {
      if (!solvedSet.has(String(orderedProblems[i].id))) {
        return orderedProblems[i].id;
      }
    }
    for (let i = 0; i < anchorIdx; i++) {
      if (!solvedSet.has(String(orderedProblems[i].id))) {
        return orderedProblems[i].id;
      }
    }
    return null;
  }

  for (let i = 0; i < orderedProblems.length; i++) {
    if (!solvedSet.has(String(orderedProblems[i].id))) {
      return orderedProblems[i].id;
    }
  }

  return null;
}

/**
 * Computes global overall progress, personalized topic progress, Resume Learning CTA state,
 * recommended topic/problem target, and up to 5 recent incomplete topics.
 */
function computeResumeRecommendation({
  topics = [],
  problems = [],
  user = null,
  progressDocs = [],
  evidenceDocs = [],
  activityDocs = [],
}) {
  // 1. Canonical ordered, accessible, deduplicated topic catalog
  const activeTopicsRaw = (Array.isArray(topics) ? topics : []).filter(
    (t) => t && t.isActive !== false && !t.isDeleted && t.slug
  );
  activeTopicsRaw.sort(
    (a, b) =>
      (a.order ?? 0) - (b.order ?? 0) ||
      String(a.name || '').localeCompare(String(b.name || '')) ||
      String(a.slug || '').localeCompare(String(b.slug || ''))
  );

  const canonicalTopics = [];
  const topicByCanonicalSlug = new Map();
  for (const t of activeTopicsRaw) {
    const slug = getCanonicalTopicSlug(t.slug);
    if (!slug || topicByCanonicalSlug.has(slug)) continue;
    const entry = {
      id: t._id ? String(t._id) : t.id ? String(t.id) : slug,
      slug,
      rawSlug: String(t.slug).trim(),
      name: String(t.name || '').trim(),
      description: String(t.description || '').trim(),
      difficulty: t.difficulty || 'Medium',
      iconKey: t.iconKey || 'book-open',
      order: Number.isFinite(Number(t.order)) ? Number(t.order) : 0,
    };
    topicByCanonicalSlug.set(slug, entry);
    canonicalTopics.push(entry);
  }

  // 2. Canonical ordered, accessible, deduplicated problem catalog
  const activeProblemsRaw = (Array.isArray(problems) ? problems : []).filter(
    (p) => p && !p.isDeleted && p.id !== undefined && p.id !== null
  );
  activeProblemsRaw.sort(
    (a, b) =>
      (a.order ?? 0) - (b.order ?? 0) || Number(a.id) - Number(b.id)
  );

  const uniqueProblemsById = new Map();
  const problemsByTopicSlug = new Map();
  const problemTopicById = new Map();

  for (const p of activeProblemsRaw) {
    const pidStr = String(p.id);
    if (uniqueProblemsById.has(pidStr)) continue;
    uniqueProblemsById.set(pidStr, p);

    const slug = getCanonicalTopicSlug(p.topic || '');
    if (!slug) continue;
    problemTopicById.set(pidStr, slug);
    if (!problemsByTopicSlug.has(slug)) {
      problemsByTopicSlug.set(slug, []);
    }
    problemsByTopicSlug.get(slug).push(p);
  }

  // 3. Authoritative solved set for user
  const solvedSet = new Set(
    (Array.isArray(user?.solvedProblems) ? user.solvedProblems : []).map(String)
  );
  for (const doc of Array.isArray(progressDocs) ? progressDocs : []) {
    if (doc && doc.leaderboardEligible && doc.verificationStatus === 'VERIFIED') {
      solvedSet.add(String(doc.problemId));
    }
  }

  // Overall progress strictly counts unique active problems once
  let overallTotal = 0;
  let overallSolved = 0;
  for (const [pidStr] of uniqueProblemsById.entries()) {
    overallTotal += 1;
    if (solvedSet.has(pidStr)) {
      overallSolved += 1;
    }
  }
  const overallPercentage =
    overallTotal > 0 ? Math.min(100, Math.max(0, Math.round((overallSolved / overallTotal) * 100))) : 0;

  // 4. Derive per-problem & per-topic reliable solve timestamps (never fabricates timestamps)
  const problemBestTimestamp = new Map();
  const evidenceBestByProblem = new Map();

  for (const ev of Array.isArray(evidenceDocs) ? evidenceDocs : []) {
    if (!ev || ev.eligibilityStatus !== 'ELIGIBLE') continue;
    const pidStr = String(ev.problemId);
    if (!solvedSet.has(pidStr)) continue;
    const ms = toValidTimeMs(ev.externalSolvedAt || ev.verifiedAt);
    if (ms === null) continue;
    const prev = evidenceBestByProblem.get(pidStr);
    if (prev === undefined || ms > prev) {
      evidenceBestByProblem.set(pidStr, ms);
    }
  }

  const recordProblemTime = (problemId, ms) => {
    if (ms === null) return;
    const pidStr = String(problemId);
    if (!solvedSet.has(pidStr)) return;
    const prev = problemBestTimestamp.get(pidStr);
    if (prev === undefined || ms > prev) {
      problemBestTimestamp.set(pidStr, ms);
    }
  };

  for (const h of Array.isArray(user?.solvedHistory) ? user.solvedHistory : []) {
    if (h) recordProblemTime(h.problemId, toValidTimeMs(h.solvedAt));
  }
  for (const doc of Array.isArray(progressDocs) ? progressDocs : []) {
    if (!doc || doc.personalCompletionStatus === 'NOT_SOLVED') continue;
    const pidStr = String(doc.problemId);
    const isVerified = Boolean(doc.leaderboardEligible && doc.verificationStatus === 'VERIFIED');
    const evMs = isVerified ? evidenceBestByProblem.get(pidStr) : undefined;
    const docMs =
      evMs !== undefined
        ? evMs
        : toValidTimeMs(isVerified ? doc.verifiedAt || doc.completedAt : doc.completedAt);
    recordProblemTime(pidStr, docMs);
  }
  for (const [pidStr, evMs] of evidenceBestByProblem.entries()) {
    recordProblemTime(pidStr, evMs);
  }

  // Latest per-topic activity combining persistent UserTopicActivity + reliable per-problem evidence
  const activityByTopicSlug = new Map();
  for (const act of Array.isArray(activityDocs) ? activityDocs : []) {
    if (!act || !act.topicSlug) continue;
    const slug = getCanonicalTopicSlug(act.topicSlug);
    const ms = toValidTimeMs(act.lastSolvedAt);
    const lastPidStr = act.lastSolvedProblemId !== undefined && act.lastSolvedProblemId !== null
      ? String(act.lastSolvedProblemId)
      : null;
    if (!slug || ms === null) continue;
    // Ignore stale activity pointing at a topic where zero problems remain solved
    const topicProblems = problemsByTopicSlug.get(slug) || [];
    const hasRemainingSolved = topicProblems.some((p) => solvedSet.has(String(p.id)));
    if (!hasRemainingSolved) continue;
    const validLastPid = lastPidStr && solvedSet.has(lastPidStr) ? Number(lastPidStr) : null;
    const prev = activityByTopicSlug.get(slug);
    if (!prev || ms > prev.lastSolvedAtMs) {
      activityByTopicSlug.set(slug, {
        lastSolvedAtMs: ms,
        lastSolvedProblemId: validLastPid,
      });
    }
  }

  for (const [pidStr, ms] of problemBestTimestamp.entries()) {
    const slug = problemTopicById.get(pidStr);
    if (!slug) continue;
    const prev = activityByTopicSlug.get(slug);
    if (!prev || ms > prev.lastSolvedAtMs) {
      activityByTopicSlug.set(slug, {
        lastSolvedAtMs: ms,
        lastSolvedProblemId: Number(pidStr),
      });
    }
  }

  // 5. Build per-topic metrics
  const topicProgress = {};
  const topicSummaries = canonicalTopics.map((t) => {
    const orderedProblems = problemsByTopicSlug.get(t.slug) || [];
    const total = orderedProblems.length;
    let solved = 0;
    for (const p of orderedProblems) {
      if (solvedSet.has(String(p.id))) solved += 1;
    }
    const percentage = total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0;
    const act = activityByTopicSlug.get(t.slug) || null;
    const nextProblemId = selectNextUnsolvedProblem(
      orderedProblems,
      solvedSet,
      act?.lastSolvedProblemId ?? null
    );

    topicProgress[t.slug] = {
      solved,
      total,
      percentage,
    };

    return {
      id: t.id,
      slug: t.slug,
      rawSlug: t.rawSlug,
      name: t.name,
      difficulty: t.difficulty,
      iconKey: t.iconKey,
      order: t.order,
      solved,
      total,
      percentage,
      lastSolvedAtMs: act ? act.lastSolvedAtMs : null,
      lastSolvedAt: act ? new Date(act.lastSolvedAtMs).toISOString() : null,
      lastSolvedProblemId: act ? act.lastSolvedProblemId : null,
      nextProblemId,
      isLastActive: false,
    };
  });

  const nonEmptyTopics = topicSummaries.filter((t) => t.total > 0);
  const eligibleIncompleteTopics = nonEmptyTopics.filter((t) => t.solved > 0 && t.solved < t.total);

  // 6. Priority-based Resume Learning state resolution
  const overallProgress = {
    solved: overallSolved,
    total: overallTotal,
    percentage: overallPercentage,
  };

  if (overallTotal === 0 || nonEmptyTopics.length === 0) {
    return {
      overallProgress,
      learningState: 'EMPTY',
      ctaLabel: 'No problems available',
      hasReliableActivity: false,
      recommendedTopic: null,
      recentTopics: [],
      topicProgress,
    };
  }

  if (overallSolved === 0) {
    const firstTopic = nonEmptyTopics[0];
    return {
      overallProgress,
      learningState: 'NOT_STARTED',
      ctaLabel: 'Start learning',
      hasReliableActivity: false,
      recommendedTopic: {
        ...firstTopic,
        targetPath: `/topic/${firstTopic.slug}${firstTopic.nextProblemId ? `?resumeProblem=${firstTopic.nextProblemId}` : ''}`,
      },
      recentTopics: [],
      topicProgress,
    };
  }

  if (eligibleIncompleteTopics.length > 0) {
    const sorted = [...eligibleIncompleteTopics].sort((a, b) => {
      const aHasTime = a.lastSolvedAtMs !== null ? 1 : 0;
      const bHasTime = b.lastSolvedAtMs !== null ? 1 : 0;
      if (aHasTime !== bHasTime) return bHasTime - aHasTime;
      if (a.lastSolvedAtMs !== null && b.lastSolvedAtMs !== null && a.lastSolvedAtMs !== b.lastSolvedAtMs) {
        return b.lastSolvedAtMs - a.lastSolvedAtMs;
      }
      if (a.order !== b.order) return a.order - b.order;
      return a.slug.localeCompare(b.slug);
    });

    const hasReliableActivity = sorted.some((t) => t.lastSolvedAtMs !== null);
    if (hasReliableActivity) {
      sorted[0].isLastActive = true;
    }

    const recentTopics = sorted.slice(0, 5).map((t) => ({
      ...t,
      targetPath: `/topic/${t.slug}${t.nextProblemId ? `?resumeProblem=${t.nextProblemId}` : ''}`,
    }));

    return {
      overallProgress,
      learningState: 'IN_PROGRESS',
      ctaLabel: 'Resume learning',
      hasReliableActivity,
      recommendedTopic: recentTopics[0],
      recentTopics,
      topicProgress,
    };
  }

  // User completed 100% of overall unique sheet problems
  if (overallSolved >= overallTotal && overallTotal > 0) {
    const revisionIds = Array.isArray(user?.revisionProblems) ? user.revisionProblems.map(String) : [];
    let revisionTarget = null;
    for (const rid of revisionIds) {
      const rTopicSlug = problemTopicById.get(rid);
      if (rTopicSlug && topicByCanonicalSlug.has(rTopicSlug)) {
        revisionTarget = {
          slug: rTopicSlug,
          problemId: Number(rid),
        };
        break;
      }
    }

    const fallbackCompleted = nonEmptyTopics[0];
    const targetTopicSummary = revisionTarget
      ? topicSummaries.find((t) => t.slug === revisionTarget.slug) || fallbackCompleted
      : fallbackCompleted;

    const hasRevisions = Boolean(revisionTarget);
    const ctaLabel = hasRevisions ? 'Start revision' : 'Review topics';
    const targetPath = hasRevisions
      ? `/topic/${revisionTarget.slug}?status=revision&resumeProblem=${revisionTarget.problemId}`
      : `/topic/${targetTopicSummary.slug}`;

    return {
      overallProgress: {
        solved: overallSolved,
        total: overallTotal,
        percentage: 100,
      },
      learningState: 'COMPLETED',
      ctaLabel,
      hasReliableActivity: Boolean(targetTopicSummary.lastSolvedAtMs),
      recommendedTopic: {
        ...targetTopicSummary,
        nextProblemId: revisionTarget ? revisionTarget.problemId : null,
        targetPath,
      },
      recentTopics: [],
      topicProgress,
    };
  }

  // Priority 3: User completed 1+ topics and has remaining unstarted incomplete topics
  const incompleteTopics = nonEmptyTopics.filter((t) => t.solved < t.total);
  const completedWithTime = nonEmptyTopics
    .filter((t) => t.solved === t.total && t.lastSolvedAtMs !== null)
    .sort((a, b) => (b.lastSolvedAtMs || 0) - (a.lastSolvedAtMs || 0));

  let chosenNextTopic = incompleteTopics[0] || nonEmptyTopics[0];
  if (completedWithTime.length > 0 && incompleteTopics.length > 0) {
    const lastCompleted = completedWithTime[0];
    const lastIdx = nonEmptyTopics.findIndex((t) => t.slug === lastCompleted.slug);
    if (lastIdx >= 0) {
      let wrappedChoice = null;
      for (let i = lastIdx + 1; i < nonEmptyTopics.length; i++) {
        if (nonEmptyTopics[i].solved < nonEmptyTopics[i].total) {
          wrappedChoice = nonEmptyTopics[i];
          break;
        }
      }
      if (!wrappedChoice) {
        for (let i = 0; i < lastIdx; i++) {
          if (nonEmptyTopics[i].solved < nonEmptyTopics[i].total) {
            wrappedChoice = nonEmptyTopics[i];
            break;
          }
        }
      }
      if (wrappedChoice) {
        chosenNextTopic = wrappedChoice;
      }
    }
  }

  return {
    overallProgress,
    learningState: 'CONTINUE_NEXT_TOPIC',
    ctaLabel: 'Continue learning',
    hasReliableActivity: completedWithTime.length > 0,
    recommendedTopic: {
      ...chosenNextTopic,
      targetPath: `/topic/${chosenNextTopic.slug}${chosenNextTopic.nextProblemId ? `?resumeProblem=${chosenNextTopic.nextProblemId}` : ''}`,
    },
    recentTopics: [],
    topicProgress,
  };
}

/**
 * Fetches authoritative data in a single batched query round-trip and computes
 * Resume Learning recommendation + topic progress map for the authenticated user.
 */
async function getUserResumeSummary(userId) {
  const userDoc = await User.findById(userId)
    .select('solvedProblems solvedHistory revisionProblems isActive')
    .lean();

  if (!userDoc) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  if (!userDoc.isActive) {
    const err = new Error('Account access denied');
    err.statusCode = 403;
    throw err;
  }

  let cachedProblems = Problem.find === mongoose.Model.find ? getCachedProblems() : null;

  const [topics, loadedProblems, progressDocs, evidenceDocs, activityDocs] = await Promise.all([
    Topic.find({ isActive: true, isDeleted: { $ne: true } })
      .sort({ order: 1, name: 1 })
      .lean(),
    cachedProblems
      ? Promise.resolve(cachedProblems)
      : Problem.find({ isDeleted: { $ne: true } })
          .select('id topic order isDeleted')
          .sort({ order: 1, id: 1 })
          .lean(),
    isModelReady(UserProblemProgress, 'find')
      ? UserProblemProgress.find({ userId })
          .select('problemId personalCompletionStatus verificationStatus leaderboardEligible completedAt verifiedAt')
          .lean()
      : Promise.resolve([]),
    isModelReady(ProblemVerificationEvidence, 'find')
      ? ProblemVerificationEvidence.find({ userId, eligibilityStatus: 'ELIGIBLE' })
          .select('problemId externalSolvedAt verifiedAt eligibilityStatus')
          .lean()
      : Promise.resolve([]),
    isModelReady(UserTopicActivity, 'find')
      ? UserTopicActivity.find({ userId })
          .sort({ lastSolvedAt: -1 })
          .lean()
      : Promise.resolve([]),
  ]);

  if (!cachedProblems && Array.isArray(loadedProblems) && Problem.find === mongoose.Model.find) {
    // Only cache when full problem docs were fetched; otherwise query lightweight fields directly without polluting full problem cache
  }

  return computeResumeRecommendation({
    topics,
    problems: loadedProblems,
    user: userDoc,
    progressDocs,
    evidenceDocs,
    activityDocs,
  });
}

module.exports = {
  selectNextUnsolvedProblem,
  computeResumeRecommendation,
  getUserResumeSummary,
};
