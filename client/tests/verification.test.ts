import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSyncErrorMessage,
  requiresExternalVerificationForProblem,
  resolveProblemCompletionState,
  type ProblemProgressSummary,
} from '../src/utils/verification.ts';

describe('client problem verification display states', () => {
  test('distinguishes NOT_SOLVED, SELF_REPORTED, VERIFIED, PENDING, and UNAVAILABLE accurately', () => {
    const progressMap = new Map<number, ProblemProgressSummary>([
      [
        1,
        {
          problemId: 1,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedPlatforms: ['LEETCODE'],
          verifiedAt: '2026-12-20T00:00:00Z',
        },
      ],
      [
        2,
        {
          problemId: 2,
          personalCompletionStatus: 'SELF_REPORTED',
          verificationStatus: 'UNVERIFIED',
          leaderboardEligible: false,
          verifiedPlatforms: [],
        },
      ],
    ]);

    const verified = resolveProblemCompletionState(1, ['1', '2'], progressMap, new Set(), new Set());
    assert.equal(verified.state, 'VERIFIED');
    assert.ok(verified.tooltip.includes('LeetCode'));

    const manual = resolveProblemCompletionState(2, ['1', '2'], progressMap, new Set(), new Set());
    assert.equal(manual.state, 'SELF_REPORTED');
    assert.ok(manual.tooltip.includes('Verify your solution to earn leaderboard credit'));

    const pending = resolveProblemCompletionState(2, ['1', '2'], progressMap, new Set([2]), new Set());
    assert.equal(pending.state, 'PENDING');

    const unavailable = resolveProblemCompletionState(3, [], progressMap, new Set(), new Set([3]));
    assert.equal(unavailable.state, 'UNAVAILABLE');

    const notSolved = resolveProblemCompletionState(4, [], progressMap, new Set(), new Set());
    assert.equal(notSolved.state, 'NOT_SOLVED');
  });

  test('formats distinct user-friendly messages per failure code', () => {
    assert.ok(formatSyncErrorMessage('OWNERSHIP_NOT_VERIFIED').includes('ownership'));
    assert.ok(formatSyncErrorMessage('ACCOUNT_NOT_CONNECTED').includes('not connected'));
    assert.ok(formatSyncErrorMessage('SUBMISSION_TOO_OLD').includes('24 hours'));
    assert.ok(formatSyncErrorMessage('NO_MATCHING_SUBMISSION').includes('24 hours'));
    assert.ok(formatSyncErrorMessage('UNSUPPORTED_MAPPING').includes('mapping'));
  });

  test('detects when external verification is required (LeetCode, GFG & Codeforces)', () => {
    assert.equal(
      requiresExternalVerificationForProblem({ link: 'https://leetcode.com/problems/two-sum/' }),
      true
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://www.geeksforgeeks.org/problems/kadanes-algorithm-1587115620/1',
      }),
      true
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://codeforces.com/problemset/problem/4/A',
      }),
      true
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://codeforces.com/contest/1900/problem/B1',
      }),
      true
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://codeforces.com/profile/tourist',
      }),
      false
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://www.naukri.com/code360/problems/sample',
      }),
      false
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://www.hackerrank.com/challenges/solve-me-first/problem',
      }),
      false
    );
    assert.equal(
      requiresExternalVerificationForProblem({
        link: 'https://custom.example.com/q1',
        externalReferences: [{ platform: 'CODEFORCES', slug: '4-a', verifiedMapping: true }],
      }),
      true
    );

    const cfProgress = new Map<number, ProblemProgressSummary>([
      [
        10,
        {
          problemId: 10,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedPlatforms: ['CODEFORCES'],
          verifiedAt: '2026-12-26T00:00:00Z',
        },
      ],
    ]);
    const cfResolved = resolveProblemCompletionState(10, ['10'], cfProgress, new Set(), new Set(), true);
    assert.equal(cfResolved.state, 'VERIFIED');
    assert.ok(cfResolved.tooltip.includes('Codeforces'));
  });
});
