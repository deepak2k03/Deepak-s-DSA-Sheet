export type CompletionDisplayState =
  | 'NOT_SOLVED'
  | 'SELF_REPORTED'
  | 'VERIFIED'
  | 'PENDING'
  | 'UNAVAILABLE';

export interface ProblemProgressSummary {
  problemId: number;
  personalCompletionStatus: 'NOT_SOLVED' | 'SELF_REPORTED' | 'VERIFIED';
  verificationStatus: 'UNVERIFIED' | 'VERIFIED' | 'PENDING' | 'FAILED' | 'RATE_LIMITED' | 'REVOKED';
  leaderboardEligible: boolean;
  verifiedPlatforms: Array<'LEETCODE' | 'GFG' | 'CODEFORCES'>;
  verifiedAt?: string | null;
}

const isCodeforcesProblemUrl = (parsed: URL): boolean => {
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'codeforces.com' && !host.endsWith('.codeforces.com')) {
    return false;
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (
    segments.length >= 4 &&
    segments[0].toLowerCase() === 'problemset' &&
    segments[1].toLowerCase() === 'problem'
  ) {
    return /^\d+$/.test(segments[2]) && /^[a-z0-9]+$/i.test(segments[3]);
  }
  if (
    segments.length >= 4 &&
    (segments[0].toLowerCase() === 'contest' || segments[0].toLowerCase() === 'gym') &&
    segments[2].toLowerCase() === 'problem'
  ) {
    return /^\d+$/.test(segments[1]) && /^[a-z0-9]+$/i.test(segments[3]);
  }
  return false;
};

export const requiresExternalVerificationForProblem = (problem: {
  link?: string;
  externalReferences?: Array<{ platform?: string; slug?: string; verifiedMapping?: boolean }>;
}): boolean => {
  if (!problem) return false;
  if (Array.isArray(problem.externalReferences)) {
    const hasExplicit = problem.externalReferences.some(
      (ref) =>
        ref &&
        (ref.platform === 'LEETCODE' || ref.platform === 'GFG' || ref.platform === 'CODEFORCES') &&
        Boolean(ref.slug) &&
        ref.verifiedMapping !== false
    );
    if (hasExplicit) return true;
  }

  if (!problem.link || typeof problem.link !== 'string') return false;
  try {
    const parsed = new URL(problem.link.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const segments = parsed.pathname.split('/').filter(Boolean);
    const isProblemsPath = segments.length >= 2 && segments[0].toLowerCase() === 'problems';

    if ((host === 'leetcode.com' || host === 'leetcode.cn') && isProblemsPath) {
      return true;
    }
    if ((host === 'geeksforgeeks.org' || host === 'practice.geeksforgeeks.org') && isProblemsPath) {
      return true;
    }
    if (isCodeforcesProblemUrl(parsed)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
};

const formatPlatformDisplayName = (platform: string): string => {
  if (platform === 'GFG') return 'GeeksforGeeks';
  if (platform === 'CODEFORCES') return 'Codeforces';
  return 'LeetCode';
};

export const resolveProblemCompletionState = (
  problemId: number,
  solvedIds: string[],
  progressMap: Map<number, ProblemProgressSummary>,
  pendingProblemIds: Set<number>,
  unavailableProblemIds: Set<number>,
  requiresVerification = false
): {
  state: CompletionDisplayState;
  tooltip: string;
  verifiedPlatforms: Array<'LEETCODE' | 'GFG' | 'CODEFORCES'>;
  verifiedAt?: string | null;
} => {
  if (pendingProblemIds.has(problemId)) {
    return {
      state: 'PENDING',
      tooltip: 'Checking recent accepted submissions...',
      verifiedPlatforms: [],
    };
  }

  const progress = progressMap.get(problemId);
  if (progress && progress.leaderboardEligible && progress.verificationStatus === 'VERIFIED') {
    const platformsLabel =
      progress.verifiedPlatforms && progress.verifiedPlatforms.length > 0
        ? progress.verifiedPlatforms.map(formatPlatformDisplayName).join(' & ')
        : 'External platform';
    const dateLabel = progress.verifiedAt
      ? ` on ${new Date(progress.verifiedAt).toLocaleDateString()}`
      : '';
    return {
      state: 'VERIFIED',
      tooltip: `Verified accepted submission (${platformsLabel}${dateLabel}). Click to untick.`,
      verifiedPlatforms: progress.verifiedPlatforms || [],
      verifiedAt: progress.verifiedAt,
    };
  }

  if (unavailableProblemIds.has(problemId)) {
    return {
      state: 'UNAVAILABLE',
      tooltip: 'Verification unavailable right now. Your personal progress was not changed.',
      verifiedPlatforms: [],
    };
  }

  const isSolvedManually =
    solvedIds.includes(String(problemId)) ||
    progress?.personalCompletionStatus === 'SELF_REPORTED';

  if (isSolvedManually) {
    return {
      state: 'SELF_REPORTED',
      tooltip: 'Manually marked as completed. Verify your solution to earn leaderboard credit.',
      verifiedPlatforms: [],
    };
  }

  return {
    state: 'NOT_SOLVED',
    tooltip: requiresVerification
      ? 'Verification required: solve within the last 24h on LeetCode/GFG/Codeforces and click to verify.'
      : 'Mark as completed',
    verifiedPlatforms: [],
  };
};

export const formatSyncErrorMessage = (errorCode?: string, fallback?: string): string => {
  switch (errorCode) {
    case 'ACCOUNT_NOT_CONNECTED':
      return 'Account not connected. Link your LeetCode, GeeksforGeeks, or Codeforces handle in your profile.';
    case 'OWNERSHIP_NOT_VERIFIED':
      return 'Account ownership not verified. Complete the profile verification challenge first.';
    case 'SUBMISSION_TOO_OLD':
    case 'NO_MATCHING_SUBMISSION':
      return 'This problem was not solved within the last 24 hours. Please submit an accepted solution and verify again.';
    case 'RATE_LIMITED':
      return fallback || 'Cooldown or platform rate limit reached. Please wait a moment and try again.';
    case 'PROVIDER_UNAVAILABLE':
      return fallback || 'Verification provider is temporarily unavailable or disabled.';
    case 'UNSUPPORTED_MAPPING':
      return 'This problem does not have a supported LeetCode, GeeksforGeeks, or Codeforces mapping yet.';
    case 'NETWORK_FAILURE':
      return 'Network failure while contacting the verification service.';
    default:
      return fallback || 'Unable to verify completion right now.';
  }
};
