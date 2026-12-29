import assert from 'node:assert/strict';
import test from 'node:test';
import { getProblemDisplayStatus } from '../src/utils/problemStatus.ts';
import {
  calculateTopicProgress,
  filterTopicProblems,
  findMostRecentSolvedInTopic,
  selectNextUnsolvedInTopic,
  type TopicProblemItem,
} from '../src/utils/topicDetailUtils.ts';
import type { ProblemProgressSummary } from '../src/utils/verification.ts';

const sampleProblems: TopicProblemItem[] = [
  {
    id: 1,
    title: 'Two Sum',
    difficulty: 'Easy',
    link: 'https://leetcode.com/problems/two-sum/',
    externalReferences: [{ platform: 'LEETCODE', slug: 'two-sum', verifiedMapping: true }],
  },
  {
    id: 2,
    title: 'Rectangular Star Pattern',
    difficulty: 'Easy',
    link: 'https://takeuforward.org/strivers-a2z-dsa-course/must-do-pattern-problems-before-starting-dsa/',
    externalReferences: [],
  },
  {
    id: 3,
    title: 'Aggressive Cows',
    difficulty: 'Medium',
    link: 'https://practice.geeksforgeeks.org/problems/aggressive-cows/0',
    externalReferences: [{ platform: 'GFG', slug: 'aggressive-cows', verifiedMapping: true }],
  },
  {
    id: 4,
    title: 'Median of Two Sorted Arrays',
    difficulty: 'Hard',
    link: 'https://leetcode.com/problems/median-of-two-sorted-arrays/',
    externalReferences: [
      { platform: 'LEETCODE', slug: 'median-of-two-sorted-arrays', verifiedMapping: true },
    ],
  },
  {
    id: 5,
    title: 'Print Divisor List',
    difficulty: 'Medium',
    link: 'https://www.naukri.com/code360/problems/print-all-divisors-of-a-number_1164188',
    externalReferences: [],
  },
];

const verifiedProgress: ProblemProgressSummary = {
  problemId: 1,
  personalCompletionStatus: 'VERIFIED',
  verificationStatus: 'VERIFIED',
  leaderboardEligible: true,
  verifiedPlatforms: ['LEETCODE'],
  verifiedAt: '2026-12-20T10:00:00.000Z',
};

test('getProblemDisplayStatus prioritizes pending/updating/unknown states and distinguishes verified vs manual', () => {
  const progressMap = new Map<number, ProblemProgressSummary>([[1, verifiedProgress]]);

  assert.equal(
    getProblemDisplayStatus({
      problemId: 3,
      verificationRequired: true,
      solvedIds: [],
      progressMap,
      pendingVerifyIds: new Set([3]),
      updatingIds: new Set([3]),
    }),
    'VERIFYING'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 2,
      verificationRequired: false,
      solvedIds: [],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set([2]),
    }),
    'UPDATING'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 3,
      verificationRequired: true,
      solvedIds: [],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set(),
      progressLoading: true,
    }),
    'UNKNOWN'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 1,
      verificationRequired: true,
      solvedIds: ['1'],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set(),
    }),
    'VERIFIED'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 2,
      verificationRequired: false,
      solvedIds: ['2'],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set(),
    }),
    'MANUALLY_SOLVED'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 3,
      verificationRequired: true,
      solvedIds: [],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set(),
    }),
    'VERIFICATION_REQUIRED'
  );

  assert.equal(
    getProblemDisplayStatus({
      problemId: 5,
      verificationRequired: false,
      solvedIds: [],
      progressMap,
      pendingVerifyIds: new Set(),
      updatingIds: new Set(),
    }),
    'MANUAL_AVAILABLE'
  );
});

test('calculateTopicProgress deduplicates problems, computes overall and difficulty breakdowns accurately', () => {
  const progressMap = new Map<number, ProblemProgressSummary>([
    [1, verifiedProgress],
    [
      2,
      {
        problemId: 2,
        personalCompletionStatus: 'SELF_REPORTED',
        verificationStatus: 'UNVERIFIED',
        leaderboardEligible: false,
      },
    ],
  ]);

  const duplicatedInput = [...sampleProblems, sampleProblems[0]];
  const stats = calculateTopicProgress(duplicatedInput, ['1', '2', '5'], progressMap);

  assert.equal(stats.overall.total, 5);
  assert.equal(stats.overall.solved, 3);
  assert.equal(stats.overall.verified, 1);
  assert.equal(stats.overall.manual, 2);
  assert.equal(stats.overall.percentage, 60);

  assert.equal(stats.Easy.total, 2);
  assert.equal(stats.Easy.solved, 2);
  assert.equal(stats.Easy.percentage, 100);

  assert.equal(stats.Medium.total, 2);
  assert.equal(stats.Medium.solved, 1);
  assert.equal(stats.Medium.percentage, 50);

  assert.equal(stats.Hard.total, 1);
  assert.equal(stats.Hard.solved, 0);

  const withoutHard = calculateTopicProgress(
    sampleProblems.filter((p) => p.difficulty !== 'Hard'),
    [],
    new Map()
  );
  assert.equal(withoutHard.Hard.total, 0);
  assert.equal(withoutHard.Hard.ratio, 0);
  assert.equal(withoutHard.Hard.percentage, 0);
});

test('findMostRecentSolvedInTopic scopes timestamps strictly to current topic', () => {
  const progressMap = new Map<number, ProblemProgressSummary>([[1, verifiedProgress]]);
  const recent = findMostRecentSolvedInTopic(
    sampleProblems,
    ['1', '2', '999'],
    [
      { problemId: '999', solvedAt: '2026-12-29T12:00:00.000Z' },
      { problemId: '2', solvedAt: '2026-12-25T15:00:00.000Z' },
    ],
    progressMap
  );
  assert.equal(recent, 2);
});

test('selectNextUnsolvedInTopic picks forward unsolved problem and wraps around', () => {
  const progressMap = new Map<number, ProblemProgressSummary>([[1, verifiedProgress]]);

  assert.equal(
    selectNextUnsolvedInTopic(sampleProblems, ['1', '2', '4'], progressMap, 2),
    3
  );

  // When anchor is last item (5 solved) and earlier item (3) is unsolved -> wrap around to 3
  assert.equal(
    selectNextUnsolvedInTopic(sampleProblems, ['1', '2', '4', '5'], progressMap, 5),
    3
  );

  // Fallback when anchor is null
  assert.equal(
    selectNextUnsolvedInTopic(sampleProblems, ['1'], progressMap, null),
    2
  );

  // Returns null when every problem is solved
  assert.equal(
    selectNextUnsolvedInTopic(sampleProblems, ['1', '2', '3', '4', '5'], progressMap, 5),
    null
  );
});

test('filterTopicProblems applies search (#id + title), difficulty, revision, and all 7 status filters together', () => {
  const progressMap = new Map<number, ProblemProgressSummary>([[1, verifiedProgress]]);
  const solvedSet = new Set(['1', '2']);
  const revisionSet = new Set(['2', '3']);
  const needsVerify = (p: TopicProblemItem) =>
    Boolean(p.externalReferences && p.externalReferences.length > 0);

  const base = {
    searchQuery: '',
    difficulty: 'All' as const,
    revisionOnly: false,
    solvedSet,
    progressMap,
    revisionSet,
    requiresVerification: needsVerify,
  };

  assert.deepEqual(
    filterTopicProblems(sampleProblems, { ...base, statusFilter: 'verified' }).map((p) => p.id),
    [1]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, { ...base, statusFilter: 'manual' }).map((p) => p.id),
    [2]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, { ...base, statusFilter: 'solved' }).map((p) => p.id),
    [1, 2]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, { ...base, statusFilter: 'unsolved' }).map((p) => p.id),
    [3, 4, 5]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, {
      ...base,
      statusFilter: 'verification_required',
    }).map((p) => p.id),
    [3, 4]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, {
      ...base,
      statusFilter: 'manual_available',
    }).map((p) => p.id),
    [5]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, {
      ...base,
      statusFilter: 'all',
      difficulty: 'Medium',
      revisionOnly: true,
      searchQuery: 'cows',
    }).map((p) => p.id),
    [3]
  );
  assert.deepEqual(
    filterTopicProblems(sampleProblems, {
      ...base,
      statusFilter: 'all',
      searchQuery: '5',
    }).map((p) => p.id),
    [5]
  );
});
