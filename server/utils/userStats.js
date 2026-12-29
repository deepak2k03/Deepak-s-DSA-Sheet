const { calculateLevel, calculateStreaks, mergeSolvedActivityHistory } = require('./leaderboardService');
const { normalizeStoredPlatformProfiles } = require('./platformProfiles');
const { sanitizePublicAvatarFields } = require('./userAccess');

/**
 * Computes catalog difficulty totals and a user's solved breakdown from active sheet problems.
 */
const buildUserSolveStats = (user, problems = [], verifiedProgressDocs = []) => {
  const solvedSet = new Set(
    (Array.isArray(user?.solvedProblems) ? user.solvedProblems : []).map(String)
  );
  const verifiedSet = new Set(
    (Array.isArray(verifiedProgressDocs) ? verifiedProgressDocs : [])
      .filter((doc) => doc && doc.leaderboardEligible && doc.verificationStatus === 'VERIFIED')
      .map((doc) => String(doc.problemId))
  );

  const easy = { solved: 0, verified: 0, total: 0 };
  const medium = { solved: 0, verified: 0, total: 0 };
  const hard = { solved: 0, verified: 0, total: 0 };

  for (const problem of problems) {
    if (!problem || problem.isDeleted) continue;

    const diff = problem.difficulty || 'Medium';
    const pidStr = String(problem.id);
    const isSolved = solvedSet.has(pidStr);
    const isVerified = verifiedSet.has(pidStr);

    if (diff === 'Easy') {
      easy.total += 1;
      if (isSolved) easy.solved += 1;
      if (isVerified) easy.verified += 1;
    } else if (diff === 'Hard') {
      hard.total += 1;
      if (isSolved) hard.solved += 1;
      if (isVerified) hard.verified += 1;
    } else {
      medium.total += 1;
      if (isSolved) medium.solved += 1;
      if (isVerified) medium.verified += 1;
    }
  }

  const totalQuestions = easy.total + medium.total + hard.total;
  const totalSolved = easy.solved + medium.solved + hard.solved;
  const verifiedSolved = easy.verified + medium.verified + hard.verified;
  const selfReportedSolved = Math.max(0, totalSolved - verifiedSolved);
  const unifiedHistory = mergeSolvedActivityHistory(user?.solvedHistory, verifiedProgressDocs);
  const streaks = calculateStreaks(unifiedHistory);
  const completionPercentage =
    totalQuestions > 0 ? Number(((totalSolved / totalQuestions) * 100).toFixed(1)) : 0;

  return {
    username: user?.username || '',
    displayName: user?.displayName || '',
    ...sanitizePublicAvatarFields(user),
    platformProfiles: normalizeStoredPlatformProfiles(user?.platformProfiles),
    totalQuestions,
    totalSolved,
    verifiedSolved,
    selfReportedSolved,
    easyTotal: easy.total,
    easySolved: easy.solved,
    mediumTotal: medium.total,
    mediumSolved: medium.solved,
    hardTotal: hard.total,
    hardSolved: hard.solved,
    difficulty: {
      easy: { solved: easy.solved, total: easy.total },
      medium: { solved: medium.solved, total: medium.total },
      hard: { solved: hard.solved, total: hard.total },
    },
    verifiedDifficulty: {
      easy: { solved: easy.verified, total: easy.total },
      medium: { solved: medium.verified, total: medium.total },
      hard: { solved: hard.verified, total: hard.total },
    },
    level: calculateLevel(totalSolved),
    verifiedLevel: calculateLevel(verifiedSolved),
    currentStreak: streaks.currentStreak,
    maxStreak: streaks.maxStreak,
    completionPercentage,
  };
};

module.exports = {
  buildUserSolveStats,
};
