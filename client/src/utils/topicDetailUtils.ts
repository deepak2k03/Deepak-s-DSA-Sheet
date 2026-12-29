import type { ProblemProgressSummary } from './verification.ts';

export type TopicCompletionFilter =
  | 'all'
  | 'unsolved'
  | 'solved'
  | 'verified'
  | 'manual'
  | 'verification_required'
  | 'manual_available';

export interface DifficultyBucketStats {
  total: number;
  solved: number;
  verified: number;
  manual: number;
  percentage: number;
  ratio: number;
}

export interface TopicDetailedStats {
  overall: DifficultyBucketStats;
  Easy: DifficultyBucketStats;
  Medium: DifficultyBucketStats;
  Hard: DifficultyBucketStats;
}

export interface TopicProblemItem {
  id: number;
  title: string;
  link?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic?: string;
  externalReferences?: Array<{ platform?: string; slug?: string; verifiedMapping?: boolean }>;
}

const makeBucket = (
  items: TopicProblemItem[],
  solvedSet: Set<string>,
  progressMap: Map<number, ProblemProgressSummary>
): DifficultyBucketStats => {
  const seen = new Set<string>();
  let total = 0;
  let solved = 0;
  let verified = 0;
  let manual = 0;

  for (const item of items) {
    if (!item || item.id === undefined || item.id === null) continue;
    const pidStr = String(item.id);
    if (seen.has(pidStr)) continue;
    seen.add(pidStr);

    total += 1;
    const prog = progressMap.get(Number(item.id));
    const isVerified = Boolean(
      prog && prog.leaderboardEligible && prog.verificationStatus === 'VERIFIED'
    );
    const isSolved =
      isVerified ||
      solvedSet.has(pidStr) ||
      prog?.personalCompletionStatus === 'SELF_REPORTED';

    if (isVerified) {
      verified += 1;
      solved += 1;
    } else if (isSolved) {
      manual += 1;
      solved += 1;
    }
  }

  const ratio = total > 0 ? Math.min(100, Math.max(0, (solved / total) * 100)) : 0;
  const percentage = total > 0 ? Math.min(100, Math.max(0, Math.round(ratio))) : 0;

  return {
    total,
    solved,
    verified,
    manual,
    percentage,
    ratio,
  };
};

/**
 * Computes overall topic progress, verified/manual breakdown, and difficulty metrics
 * using unique problem counts so no problem is double-counted.
 */
export const calculateTopicProgress = (
  problems: TopicProblemItem[],
  solvedIds: string[],
  progressMap: Map<number, ProblemProgressSummary>
): TopicDetailedStats => {
  const solvedSet = new Set(solvedIds.map(String));
  return {
    overall: makeBucket(problems, solvedSet, progressMap),
    Easy: makeBucket(
      problems.filter((p) => p.difficulty === 'Easy'),
      solvedSet,
      progressMap
    ),
    Medium: makeBucket(
      problems.filter((p) => p.difficulty === 'Medium'),
      solvedSet,
      progressMap
    ),
    Hard: makeBucket(
      problems.filter((p) => p.difficulty === 'Hard'),
      solvedSet,
      progressMap
    ),
  };
};

/**
 * Identifies the most recently solved problem ID within the current topic from authoritative timestamps.
 */
export const findMostRecentSolvedInTopic = (
  problems: TopicProblemItem[],
  solvedIds: string[],
  solvedHistory: Array<{ problemId?: string; solvedAt?: string }> | undefined,
  progressMap: Map<number, ProblemProgressSummary>
): number | null => {
  const topicIds = new Set(problems.map((p) => Number(p.id)));
  const solvedSet = new Set(solvedIds.map(String));
  for (const [pid, prog] of progressMap.entries()) {
    if (prog && prog.leaderboardEligible && prog.verificationStatus === 'VERIFIED') {
      solvedSet.add(String(pid));
    }
  }

  let bestId: number | null = null;
  let bestMs = -1;

  const consider = (pidRaw: unknown, dateRaw?: string | null) => {
    const pid = Number(pidRaw);
    if (!topicIds.has(pid) || !solvedSet.has(String(pid)) || !dateRaw) return;
    const ms = new Date(dateRaw).getTime();
    if (!Number.isNaN(ms) && ms > bestMs) {
      bestMs = ms;
      bestId = pid;
    }
  };

  for (const item of Array.isArray(solvedHistory) ? solvedHistory : []) {
    if (item) consider(item.problemId, item.solvedAt);
  }
  for (const [pid, prog] of progressMap.entries()) {
    if (!prog || prog.personalCompletionStatus === 'NOT_SOLVED') continue;
    consider(pid, prog.verifiedAt || undefined);
  }

  return bestId;
};

/**
 * Deterministic next unsolved problem selector matching Resume Learning wrap-around behavior.
 */
export const selectNextUnsolvedInTopic = (
  orderedProblems: TopicProblemItem[],
  solvedIds: string[],
  progressMap: Map<number, ProblemProgressSummary>,
  lastSolvedProblemId: number | null
): number | null => {
  if (!orderedProblems.length) return null;

  const solvedSet = new Set(solvedIds.map(String));
  for (const [pid, prog] of progressMap.entries()) {
    if (prog && prog.leaderboardEligible && prog.verificationStatus === 'VERIFIED') {
      solvedSet.add(String(pid));
    }
  }

  const isSolved = (pid: number) => solvedSet.has(String(pid));
  const anchorIdx =
    lastSolvedProblemId !== null
      ? orderedProblems.findIndex((p) => Number(p.id) === Number(lastSolvedProblemId))
      : -1;

  if (anchorIdx >= 0) {
    for (let i = anchorIdx + 1; i < orderedProblems.length; i++) {
      if (!isSolved(orderedProblems[i].id)) return orderedProblems[i].id;
    }
    for (let i = 0; i < anchorIdx; i++) {
      if (!isSolved(orderedProblems[i].id)) return orderedProblems[i].id;
    }
    return null;
  }

  const firstUnsolved = orderedProblems.find((p) => !isSolved(p.id));
  return firstUnsolved ? firstUnsolved.id : null;
};

export interface ProblemFilterOptions<T extends TopicProblemItem> {
  searchQuery: string;
  difficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  statusFilter: TopicCompletionFilter;
  revisionOnly: boolean;
  solvedSet: Set<string>;
  progressMap: Map<number, ProblemProgressSummary>;
  revisionSet: Set<string>;
  requiresVerification: (problem: T) => boolean;
}

export const filterTopicProblems = <T extends TopicProblemItem>(
  problems: T[],
  options: ProblemFilterOptions<T>
): T[] => {
  const q = options.searchQuery.trim().toLowerCase();

  return problems.filter((problem) => {
    if (options.difficulty !== 'All' && problem.difficulty !== options.difficulty) {
      return false;
    }

    const pidStr = String(problem.id);
    if (options.revisionOnly && !options.revisionSet.has(pidStr)) {
      return false;
    }

    if (options.statusFilter !== 'all') {
      const prog = options.progressMap.get(problem.id);
      const isVerified = Boolean(
        prog && prog.leaderboardEligible && prog.verificationStatus === 'VERIFIED'
      );
      const isSolved =
        isVerified ||
        options.solvedSet.has(pidStr) ||
        prog?.personalCompletionStatus === 'SELF_REPORTED';
      const isManual = isSolved && !isVerified;
      const needsVerify = options.requiresVerification(problem);

      switch (options.statusFilter) {
        case 'unsolved':
          if (isSolved) return false;
          break;
        case 'solved':
          if (!isSolved) return false;
          break;
        case 'verified':
          if (!isVerified) return false;
          break;
        case 'manual':
          if (!isManual) return false;
          break;
        case 'verification_required':
          if (isSolved || !needsVerify) return false;
          break;
        case 'manual_available':
          if (isSolved || needsVerify) return false;
          break;
      }
    }

    if (q) {
      const titleMatch = (problem.title || '').toLowerCase().includes(q);
      const idMatch = String(problem.id).includes(q);
      if (!titleMatch && !idMatch) {
        return false;
      }
    }

    return true;
  });
};
