import type { ProblemProgressSummary } from './verification.ts';

export type ProblemDisplayStatus =
  | 'MANUAL_AVAILABLE'
  | 'MANUALLY_SOLVED'
  | 'VERIFICATION_REQUIRED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'UPDATING'
  | 'UNKNOWN';

export interface GetProblemDisplayStatusInput {
  problemId: number;
  verificationRequired?: boolean | null;
  solvedIds: string[];
  progressMap: Map<number, ProblemProgressSummary>;
  pendingVerifyIds: Set<number>;
  updatingIds: Set<number>;
  progressLoading?: boolean;
}

/**
 * Pure presentation adapter translating authoritative application progress & verification flags
 * into unambiguous UI display states without inventing or bypassing eligibility rules.
 */
export const getProblemDisplayStatus = ({
  problemId,
  verificationRequired,
  solvedIds,
  progressMap,
  pendingVerifyIds,
  updatingIds,
  progressLoading = false,
}: GetProblemDisplayStatusInput): ProblemDisplayStatus => {
  if (pendingVerifyIds.has(problemId)) {
    return 'VERIFYING';
  }
  if (updatingIds.has(problemId)) {
    return 'UPDATING';
  }
  if (progressLoading || verificationRequired === null || verificationRequired === undefined) {
    return 'UNKNOWN';
  }

  const progress = progressMap.get(problemId);
  if (progress && progress.leaderboardEligible && progress.verificationStatus === 'VERIFIED') {
    return 'VERIFIED';
  }

  const isSolved =
    solvedIds.includes(String(problemId)) ||
    progress?.personalCompletionStatus === 'SELF_REPORTED';

  if (isSolved) {
    return 'MANUALLY_SOLVED';
  }

  return verificationRequired ? 'VERIFICATION_REQUIRED' : 'MANUAL_AVAILABLE';
};
