const { calculateLevel, calculateStreaks } = require('./leaderboardService');

/**
 * Computes catalog difficulty totals and a user's solved breakdown from active sheet problems.
 */
const buildUserSolveStats = (user, problems = []) => {
  const solvedSet = new Set(
    (Array.isArray(user?.solvedProblems) ? user.solvedProblems : []).map(String)
  );

  const easy = { solved: 0, total: 0 };
  const medium = { solved: 0, total: 0 };
  const hard = { solved: 0, total: 0 };

  for (const problem of problems) {
    if (!problem || problem.isDeleted) continue;

    const diff = problem.difficulty || 'Medium';
    const isSolved = solvedSet.has(String(problem.id));

    if (diff === 'Easy') {
      easy.total += 1;
      if (isSolved) easy.solved += 1;
    } else if (diff === 'Hard') {
      hard.total += 1;
      if (isSolved) hard.solved += 1;
    } else {
      medium.total += 1;
      if (isSolved) medium.solved += 1;
    }
  }

  const totalQuestions = easy.total + medium.total + hard.total;
  const totalSolved = easy.solved + medium.solved + hard.solved;
  const streaks = calculateStreaks(user?.solvedHistory);
  const completionPercentage =
    totalQuestions > 0 ? Number(((totalSolved / totalQuestions) * 100).toFixed(1)) : 0;

  return {
    username: user?.username || '',
    displayName: user?.displayName || '',
    totalQuestions,
    totalSolved,
    easyTotal: easy.total,
    easySolved: easy.solved,
    mediumTotal: medium.total,
    mediumSolved: medium.solved,
    hardTotal: hard.total,
    hardSolved: hard.solved,
    difficulty: {
      easy,
      medium,
      hard,
    },
    level: calculateLevel(totalSolved),
    currentStreak: streaks.currentStreak,
    maxStreak: streaks.maxStreak,
    completionPercentage,
  };
};

module.exports = {
  buildUserSolveStats,
};
