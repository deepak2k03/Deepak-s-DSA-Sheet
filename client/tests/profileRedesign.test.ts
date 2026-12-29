import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countLinkedCodingProfiles,
  resolvePlatformOwnershipPresentation,
} from '../src/utils/profileDisplayStatus.ts';
import {
  buildEnrichedSolvedProblems,
  calculateProfileSheetProgress,
  filterAndSortSolvedProblems,
  type ProfileProblemCatalogItem,
} from '../src/utils/solvedProblemsUtils.ts';
import { buildProfileActivityCalendar } from '../src/utils/activityCalendarUtils.ts';
import { buildSubmissionDateBounds } from '../src/utils/submissionHistory.ts';
import { formatChallengeCountdown, formatJoinDate, formatSolvedDate } from '../src/utils/profileDateFormatting.ts';
import { CODING_PLATFORMS } from '../src/utils/platformProfiles.ts';

const catalog: ProfileProblemCatalogItem[] = [
  { id: 1, title: 'Two Sum', difficulty: 'Easy', topic: 'arrays', link: 'https://leetcode.com/problems/two-sum/' },
  { id: 2, title: 'Reverse Integer', difficulty: 'Medium', topic: 'basics', link: 'https://leetcode.com/problems/reverse-integer/' },
  { id: 3, title: 'Count Digits', difficulty: 'Easy', topic: 'basic', link: 'https://takeuforward.org/count-digits' },
  { id: 4, title: 'Median of Two Sorted Arrays', difficulty: 'Hard', topic: 'binary-search', link: 'https://leetcode.com/problems/median/' },
];

test('countLinkedCodingProfiles uses dynamic CODING_PLATFORMS total and resolvePlatformOwnershipPresentation never infers Verified', () => {
  const counts = countLinkedCodingProfiles({
    leetcode: 'deepak2k03',
    geeksforgeeks: 'deepak2k03',
    codechef: 'deepak2k03',
    codeforces: '',
  });
  assert.equal(counts.linked, 3);
  assert.equal(counts.total, CODING_PLATFORMS.length);

  // Non-verifiable platform with saved username must display Linked, never Verified
  const codechefState = resolvePlatformOwnershipPresentation({
    platformKey: 'codechef',
    savedUsername: 'deepak2k03',
  });
  assert.equal(codechefState.state, 'LINKED');
  assert.equal(codechefState.label, 'Linked');
  assert.equal(codechefState.isVerifiable, false);

  // Verifiable platform without verified connection must stay Linked
  const lcUnverified = resolvePlatformOwnershipPresentation({
    platformKey: 'leetcode',
    savedUsername: 'deepak2k03',
    connection: {
      id: 'c1',
      platform: 'LEETCODE',
      username: 'deepak2k03',
      ownershipStatus: 'UNVERIFIED',
      connectionStatus: 'ACTIVE',
    },
  });
  assert.equal(lcUnverified.state, 'LINKED');
  assert.equal(lcUnverified.canEditDirectly, true);

  // Active challenge puts status in Pending
  const lcPending = resolvePlatformOwnershipPresentation({
    platformKey: 'leetcode',
    savedUsername: 'deepak2k03',
    connection: null,
    pendingChallenge: {
      id: 'ch1',
      platform: 'LEETCODE',
      expiresAt: '2026-12-30T12:00:00.000Z',
      status: 'PENDING',
    },
    nowMs: new Date('2026-12-30T11:50:00.000Z').getTime(),
  });
  assert.equal(lcPending.state, 'PENDING');

  // Verified connection blocks unsafe silent username editing directly
  const lcVerified = resolvePlatformOwnershipPresentation({
    platformKey: 'leetcode',
    savedUsername: 'deepak2k03',
    connection: {
      id: 'c1',
      platform: 'LEETCODE',
      username: 'deepak2k03',
      ownershipStatus: 'VERIFIED',
      connectionStatus: 'ACTIVE',
    },
  });
  assert.equal(lcVerified.state, 'VERIFIED');
  assert.equal(lcVerified.canEditDirectly, false);
});

test('calculateProfileSheetProgress deduplicates problems and separates verified vs manual accurately', () => {
  const progress = calculateProfileSheetProgress({
    allProblems: [...catalog, catalog[0]],
    solvedProblems: ['1', '2', '3', '1'],
    verifiedProblemIds: ['2'],
    problemProgress: [
      {
        problemId: 2,
        personalCompletionStatus: 'VERIFIED',
        verificationStatus: 'VERIFIED',
        leaderboardEligible: true,
        verifiedPlatforms: ['LEETCODE'],
        verifiedAt: '2026-12-29T10:00:00.000Z',
      },
    ],
  });

  assert.equal(progress.totalProblems, 4);
  assert.equal(progress.totalSolved, 3);
  assert.equal(progress.verifiedCount, 1);
  assert.equal(progress.manualCount, 2);
  assert.equal(progress.overallPercentage, 75);
  assert.equal(progress.Easy.solved, 2);
  assert.equal(progress.Easy.total, 2);
  assert.equal(progress.Medium.solved, 1);
  assert.equal(progress.Hard.solved, 0);
});

test('buildEnrichedSolvedProblems and filterAndSortSolvedProblems normalize canonical topics and sort deterministically', () => {
  const enriched = buildEnrichedSolvedProblems({
    allProblems: catalog,
    topicCatalog: [
      { name: 'Arrays', slug: 'arrays' },
      { name: 'Basics', slug: 'basics' },
    ],
    solvedProblems: ['1', '2', '3'],
    solvedHistory: [
      { problemId: '1', solvedAt: '2026-12-20T09:00:00.000Z' },
      { problemId: '2', solvedAt: '2026-12-29T10:00:00.000Z' },
    ],
    verifiedProblemIds: ['2'],
    problemProgress: [
      {
        problemId: 2,
        personalCompletionStatus: 'VERIFIED',
        verificationStatus: 'VERIFIED',
        leaderboardEligible: true,
        verifiedPlatforms: ['LEETCODE'],
        verifiedAt: '2026-12-29T10:00:00.000Z',
      },
    ],
  });

  assert.equal(enriched.length, 3);
  assert.equal(enriched[0].id, 2); // Dec 29 newest
  assert.equal(enriched[1].id, 1); // Dec 20
  assert.equal(enriched[2].id, 3); // missing timestamp comes last in newest-first
  assert.equal(enriched[2].solvedAt, null);

  const basicsVerified = filterAndSortSolvedProblems(enriched, {
    searchQuery: 'reverse',
    topicSlug: 'basic', // canonical alias matches 'basics'
    difficulty: 'Medium',
    completionMethod: 'verified',
    sortBy: 'newest',
  });
  assert.equal(basicsVerified.length, 1);
  assert.equal(basicsVerified[0].id, 2);

  const alphaDesc = filterAndSortSolvedProblems(enriched, {
    searchQuery: '',
    topicSlug: 'all',
    difficulty: 'All',
    completionMethod: 'all',
    sortBy: 'title_desc',
  });
  assert.deepEqual(alphaDesc.map((p) => p.title), ['Two Sum', 'Reverse Integer', 'Count Digits']);
});

test('buildProfileActivityCalendar builds Monday-first grid, tracks verified/manual day breakdowns, and preserves global streaks', () => {
  const enriched = buildEnrichedSolvedProblems({
    allProblems: catalog,
    topicCatalog: [{ name: 'Basics', slug: 'basics' }, { name: 'Arrays', slug: 'arrays' }],
    solvedProblems: ['1', '2', '3'],
    verifiedProblemIds: ['2'],
    problemProgress: [
      {
        problemId: 2,
        personalCompletionStatus: 'VERIFIED',
        verificationStatus: 'VERIFIED',
        leaderboardEligible: true,
        verifiedPlatforms: ['LEETCODE'],
        verifiedAt: '2026-12-29T14:00:00.000Z',
      },
    ],
  });

  const cal2025 = buildProfileActivityCalendar({
    solvedHistory: [
      { problemId: '1', solvedAt: '2024-02-29T10:00:00.000Z' }, // leap year day
      { problemId: '2', solvedAt: '2026-12-29T14:00:00.000Z' },
      { problemId: '3', solvedAt: '2026-12-28T11:00:00.000Z' },
    ],
    enrichedSolvedProblems: enriched,
    options: {
      year: 2026,
      referenceDate: new Date(2026, 11, 29),
    },
  });

  assert.equal(cal2025.months.length, 12);
  assert.equal(cal2025.periodSubmissions, 2);
  assert.equal(cal2025.periodActiveDays, 2);
  assert.equal(cal2025.currentStreak, 2);
  assert.equal(cal2025.maxStreak, 2);
  assert.ok(cal2025.availableYears.includes(2024));
  assert.ok(cal2025.availableYears.includes(2026));

  const decMonth = cal2025.months[11];
  const allDecDays = decMonth.weeks.flat().filter((d): d is NonNullable<typeof d> => Boolean(d));
  const dec29 = allDecDays.find((d) => d.date.getDate() === 29);
  const dec30 = allDecDays.find((d) => d.date.getDate() === 30);

  assert.equal(dec29?.count, 1);
  assert.equal(dec29?.verifiedCount, 1);
  assert.equal(dec29?.manualCount, 0);
  assert.equal(dec30?.isFuture, true);
  assert.equal(dec30?.count, 0);

  // Switching calendar view to 2024 still reflects leap day AND keeps global streaks untouched
  const cal2024 = buildProfileActivityCalendar({
    solvedHistory: [
      { problemId: '1', solvedAt: '2024-02-29T10:00:00.000Z' },
      { problemId: '2', solvedAt: '2026-12-29T14:00:00.000Z' },
      { problemId: '3', solvedAt: '2026-12-28T11:00:00.000Z' },
    ],
    enrichedSolvedProblems: enriched,
    options: {
      year: 2024,
      referenceDate: new Date(2026, 11, 29),
    },
  });
  const feb2024Days = cal2024.months[1].weeks.flat().filter((d): d is NonNullable<typeof d> => Boolean(d));
  assert.equal(feb2024Days.length, 29);
  assert.equal(cal2024.periodSubmissions, 1);
  assert.equal(cal2024.currentStreak, 2);
});

test('date formatting helpers and submission date bounds reject reversed custom ranges cleanly', () => {
  assert.equal(formatSolvedDate(null), '—');
  assert.equal(formatJoinDate('2026-03-15T10:00:00.000Z'), 'March 15, 2026');

  const reversed = buildSubmissionDateBounds('custom', '2026-12-29', '2026-12-20');
  assert.equal(reversed.valid, false);
  assert.ok(reversed.error);

  const valid = buildSubmissionDateBounds('custom', '2026-12-29', '2026-12-29');
  assert.equal(valid.valid, true);
  assert.ok(valid.dateFrom && valid.dateTo);

  const countdown = formatChallengeCountdown(
    '2026-12-30T10:05:30.000Z',
    new Date('2026-12-30T10:00:00.000Z').getTime()
  );
  assert.deepEqual(countdown, { expired: false, label: '5:30 remaining' });
});
