const { getCanonicalTopicSlug } = require('./topics');

const DEFAULT_SUBMISSIONS_LIMIT = 10;
const MAX_SUBMISSIONS_LIMIT = 50;

const parseSubmissionPaging = (query = {}) => {
  const parsedPage = Number.parseInt(query.page, 10);
  const parsedLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const limit = Number.isFinite(parsedLimit) && parsedLimit >= 1
    ? Math.min(parsedLimit, MAX_SUBMISSIONS_LIMIT)
    : DEFAULT_SUBMISSIONS_LIMIT;
  return { page, limit };
};

const toTimestampMs = (value) => {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
};

const toIsoOrNull = (value) => {
  const ms = toTimestampMs(value);
  return ms !== null ? new Date(ms).toISOString() : null;
};

const formatTopicFallbackName = (rawTopic = '') => {
  const trimmed = String(rawTopic || '').trim();
  if (!trimmed) return 'Other';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

const resolveSubmissionSource = (verifiedPlatforms = [], verified = false) => {
  if (verified && Array.isArray(verifiedPlatforms) && verifiedPlatforms.length > 0) {
    return String(verifiedPlatforms[0]).toUpperCase();
  }
  return 'MANUAL';
};

/**
 * Builds reverse-chronological submission history entries for a user's solved problems,
 * enriching each item with problem metadata, topic naming, and verification provenance.
 */
const buildSubmissionHistoryEntries = ({
  user,
  problems = [],
  topics = [],
  progressDocs = [],
  evidenceDocs = [],
}) => {
  if (!user) return [];

  const solvedProblemIds = Array.from(
    new Set(
      (Array.isArray(user.solvedProblems) ? user.solvedProblems : [])
        .map((id) => String(id).trim())
        .filter(Boolean)
    )
  );
  if (solvedProblemIds.length === 0) return [];

  const topicNameBySlug = new Map();
  for (const topic of topics) {
    if (!topic) continue;
    const slug = getCanonicalTopicSlug(topic.slug || topic.name);
    if (slug && topic.name) {
      topicNameBySlug.set(slug, topic.name);
    }
  }

  const problemById = new Map();
  for (const problem of problems) {
    if (!problem || problem.isDeleted) continue;
    problemById.set(String(problem.id), problem);
  }

  const latestHistoryById = new Map();
  const solvedHistory = Array.isArray(user.solvedHistory) ? user.solvedHistory : [];
  solvedHistory.forEach((entry, index) => {
    if (!entry || entry.problemId === undefined || entry.problemId === null) return;
    const key = String(entry.problemId).trim();
    if (!key) return;
    const ms = toTimestampMs(entry.solvedAt);
    const prev = latestHistoryById.get(key);
    if (!prev || (ms !== null && (prev.ms === null || ms >= prev.ms))) {
      latestHistoryById.set(key, { ms, index });
    } else if (ms === null && prev.ms === null && index > prev.index) {
      latestHistoryById.set(key, { ms: null, index });
    }
  });

  const progressById = new Map();
  for (const doc of progressDocs) {
    if (!doc || doc.problemId === undefined || doc.problemId === null) continue;
    progressById.set(String(doc.problemId), doc);
  }

  const externalSolvedMsById = new Map();
  for (const ev of evidenceDocs) {
    if (!ev || ev.problemId === undefined || ev.problemId === null) continue;
    if (ev.eligibilityStatus && ev.eligibilityStatus !== 'ELIGIBLE') continue;
    const key = String(ev.problemId);
    const ms = toTimestampMs(ev.externalSolvedAt);
    if (ms === null) continue;
    const prevMs = externalSolvedMsById.get(key);
    if (prevMs === undefined || ms > prevMs) {
      externalSolvedMsById.set(key, ms);
    }
  }

  const sortableEntries = [];

  for (const idStr of solvedProblemIds) {
    const problem = problemById.get(idStr);
    if (!problem) continue;

    const historyInfo = latestHistoryById.get(idStr);
    const progress = progressById.get(idStr);
    const isVerified = Boolean(
      progress && progress.leaderboardEligible && progress.verificationStatus === 'VERIFIED'
    );
    const verifiedPlatforms = isVerified && Array.isArray(progress.verifiedPlatforms)
      ? progress.verifiedPlatforms
      : [];

    const verifiedMs = isVerified ? toTimestampMs(progress.verifiedAt) : null;
    const completedMs = toTimestampMs(progress?.completedAt);
    const externalSolvedMs = isVerified ? externalSolvedMsById.get(idStr) ?? null : null;

    // Pick newest CareerQuant record timestamp (matching activity heatmap timing)
    const candidateMs = [historyInfo?.ms ?? null, verifiedMs, completedMs].filter(
      (ms) => ms !== null
    );
    const submittedMs =
      candidateMs.length > 0 ? Math.max(...candidateMs) : externalSolvedMs;

    const topicSlug = getCanonicalTopicSlug(problem.topic) || 'other';
    const topicName =
      topicNameBySlug.get(topicSlug) || formatTopicFallbackName(problem.topic);

    sortableEntries.push({
      sortMs: submittedMs,
      historyIndex: historyInfo ? historyInfo.index : -1,
      item: {
        problemId: Number(problem.id),
        title: problem.title || `Problem #${problem.id}`,
        difficulty: problem.difficulty || 'Medium',
        topic: topicName,
        topicSlug,
        link: problem.link || '',
        solutionLink: problem.solutionLink || '',
        tutorialLink: problem.tutorialLink || '',
        videoSolutionUrl: problem.videoSolutionUrl || '',
        visualizerSlug: problem.visualizerSlug || '',
        hasVisualizer: Boolean(problem.hasVisualizer || problem.visualizerSlug),
        submittedAt: submittedMs !== null ? new Date(submittedMs).toISOString() : null,
        verified: isVerified,
        verifiedPlatforms,
        verifiedAt: verifiedMs !== null ? new Date(verifiedMs).toISOString() : null,
        externalSolvedAt:
          externalSolvedMs !== null ? new Date(externalSolvedMs).toISOString() : null,
        source: resolveSubmissionSource(verifiedPlatforms, isVerified),
      },
    });
  }

  sortableEntries.sort((a, b) => {
    if (a.sortMs !== null && b.sortMs === null) return -1;
    if (a.sortMs === null && b.sortMs !== null) return 1;
    if (a.sortMs !== null && b.sortMs !== null && a.sortMs !== b.sortMs) {
      return b.sortMs - a.sortMs;
    }
    if (a.historyIndex !== b.historyIndex) {
      return b.historyIndex - a.historyIndex;
    }
    return b.item.problemId - a.item.problemId;
  });

  return sortableEntries.map((entry) => entry.item);
};

const paginateSubmissions = (entries = [], page = 1, limit = DEFAULT_SUBMISSIONS_LIMIT) => {
  const safeLimit = Math.min(Math.max(Number(limit) || DEFAULT_SUBMISSIONS_LIMIT, 1), MAX_SUBMISSIONS_LIMIT);
  const safePage = Math.max(Number(page) || 1, 1);
  const total = entries.length;
  const totalPages = Math.max(Math.ceil(total / safeLimit), 1);
  const start = (safePage - 1) * safeLimit;
  const items = entries.slice(start, start + safeLimit);

  const verified = entries.reduce((count, entry) => count + (entry.verified ? 1 : 0), 0);
  const manual = Math.max(0, total - verified);

  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
    pages: totalPages,
    summary: {
      total,
      verified,
      manual,
    },
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      pages: totalPages,
      totalPages,
    },
  };
};

module.exports = {
  DEFAULT_SUBMISSIONS_LIMIT,
  MAX_SUBMISSIONS_LIMIT,
  parseSubmissionPaging,
  buildSubmissionHistoryEntries,
  paginateSubmissions,
};
