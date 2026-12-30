import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  GUEST_ACTIVITY_CELLS,
  GUEST_HEATMAP_COLS,
  GUEST_HEATMAP_ROWS,
  GUEST_LEADERBOARD_ENTRIES,
  GUEST_ROADMAP_NODES,
  GUEST_STREAK_BASE,
  GUEST_STREAK_EXTENSION_CELLS,
  GUEST_STREAK_TARGET,
} from '../src/utils/guestPreviewData.ts';
import { getRoadmapPreviewTopics } from '../src/utils/getRoadmapPreviewTopics.ts';
import { getRecentActivityCells } from '../src/utils/getRecentActivityCells.ts';
import { getNearbyLeaderboardEntries } from '../src/utils/getNearbyLeaderboardEntries.ts';
import type { ResumeProgressResponse } from '../src/utils/progressApi.ts';

describe('Homepage Feature Showcase — Guest Preview Data', () => {
  test('provides isolated deterministic roadmap, 18x5 heatmap, and leaderboard guest datasets', () => {
    assert.deepEqual(
      GUEST_ROADMAP_NODES.map((n) => [n.name, n.status]),
      [
        ['Basics', 'completed'],
        ['Arrays', 'current'],
        ['Two Pointers', 'upcoming'],
      ]
    );

    assert.equal(GUEST_ACTIVITY_CELLS.length, GUEST_HEATMAP_COLS * GUEST_HEATMAP_ROWS);
    assert.equal(GUEST_ACTIVITY_CELLS.length, 90);
    assert.equal(GUEST_STREAK_BASE, 5);
    assert.equal(GUEST_STREAK_TARGET, 10);
    assert.equal(GUEST_STREAK_EXTENSION_CELLS.length, 5);

    const extIndices = new Set(GUEST_STREAK_EXTENSION_CELLS.map((c) => c.index));
    assert.equal(extIndices.size, 5);
    for (const ext of GUEST_STREAK_EXTENSION_CELLS) {
      const restingCell = GUEST_ACTIVITY_CELLS[ext.index];
      assert.ok(restingCell, `missing cell ${ext.index}`);
      assert.equal(restingCell.level, 0, 'streak extension must only light inactive resting cells');
    }

    assert.deepEqual(
      GUEST_LEADERBOARD_ENTRIES.map((e) => [e.baseRank, e.username, e.baseScore, e.isCurrentUser]),
      [
        [1, 'Anshika', 18, false],
        [2, 'pratik_singhania', 8, false],
        [3, 'You', 7, true],
      ]
    );
  });
});

describe('Homepage Feature Showcase — Roadmap Preview Window', () => {
  const orderedTopics = [
    { id: 't1', slug: 'basics', name: 'Basics', order: 1, problemCount: 10 },
    { id: 't2', slug: 'arrays', name: 'Arrays', order: 2, problemCount: 20 },
    { id: 't3', slug: 'two-pointers', name: 'Two Pointers', order: 3, problemCount: 15 },
    { id: 't4', slug: 'binary-search', name: 'Binary Search', order: 4, problemCount: 12 },
  ];

  test('shows starting topic as current and zero checkmarks for NOT_STARTED learners', () => {
    const resume: ResumeProgressResponse = {
      overallProgress: { solved: 0, total: 57, percentage: 0 },
      learningState: 'NOT_STARTED',
      ctaLabel: 'Start learning',
      hasReliableActivity: false,
      recommendedTopic: {
        id: 't1',
        slug: 'basics',
        rawSlug: 'basics',
        name: 'Basics',
        difficulty: 'Easy',
        iconKey: 'code',
        order: 1,
        solved: 0,
        total: 10,
        percentage: 0,
        lastSolvedAt: null,
        lastSolvedProblemId: null,
        nextProblemId: 1,
        isLastActive: false,
        targetPath: '/topic/basics',
      },
      recentTopics: [],
      topicProgress: {},
    };

    const result = getRoadmapPreviewTopics(orderedTopics, resume);
    assert.equal(result.isAllCompleted, false);
    assert.deepEqual(
      result.nodes.map((n) => [n.name, n.status]),
      [
        ['Basics', 'current'],
        ['Arrays', 'upcoming'],
        ['Two Pointers', 'upcoming'],
      ]
    );
  });

  test('never draws a false checkmark on incomplete preceding topics when starting mid-roadmap', () => {
    const resume: ResumeProgressResponse = {
      overallProgress: { solved: 5, total: 57, percentage: 9 },
      learningState: 'IN_PROGRESS',
      ctaLabel: 'Continue solving',
      hasReliableActivity: true,
      recommendedTopic: {
        id: 't2',
        slug: 'arrays',
        rawSlug: 'arrays',
        name: 'Arrays',
        difficulty: 'Medium',
        iconKey: 'grid',
        order: 2,
        solved: 5,
        total: 20,
        percentage: 25,
        lastSolvedAt: '2026-12-29T10:00:00Z',
        lastSolvedProblemId: 105,
        nextProblemId: 106,
        isLastActive: true,
        targetPath: '/topic/arrays#problem-106',
      },
      recentTopics: [],
      topicProgress: {
        basics: { solved: 2, total: 10, percentage: 20 },
        arrays: { solved: 5, total: 20, percentage: 25 },
      },
    };

    const result = getRoadmapPreviewTopics(orderedTopics, resume);
    assert.deepEqual(
      result.nodes.map((n) => [n.name, n.status, n.isRecommended]),
      [
        ['Basics', 'upcoming', false],
        ['Arrays', 'current', true],
        ['Two Pointers', 'upcoming', false],
      ]
    );
  });

  test('shows all nodes completed on final topics when user finishes the sheet', () => {
    const resume: ResumeProgressResponse = {
      overallProgress: { solved: 57, total: 57, percentage: 100 },
      learningState: 'COMPLETED',
      ctaLabel: 'Review topics',
      hasReliableActivity: true,
      recommendedTopic: null,
      recentTopics: [],
      topicProgress: {
        basics: { solved: 10, total: 10, percentage: 100 },
        arrays: { solved: 20, total: 20, percentage: 100 },
        'two-pointers': { solved: 15, total: 15, percentage: 100 },
        'binary-search': { solved: 12, total: 12, percentage: 100 },
      },
    };

    const result = getRoadmapPreviewTopics([...orderedTopics].reverse(), resume);
    assert.equal(result.isAllCompleted, true);
    assert.equal(result.completedTopicCount, 4);
    assert.deepEqual(
      result.nodes.map((n) => [n.name, n.status]),
      [
        ['Arrays', 'completed'],
        ['Two Pointers', 'completed'],
        ['Binary Search', 'completed'],
      ]
    );
  });
});

describe('Homepage Feature Showcase — Recent Activity Cells', () => {
  test('builds an exact 90-day local-date chronological grid ending today and ignores future entries', () => {
    const refDate = new Date(2026, 11, 29, 12, 0, 0); // Dec 29, 2026 local
    const history = [
      { problemId: '1', solvedAt: new Date(2026, 11, 29, 9, 0, 0).toISOString() },
      { problemId: '2', solvedAt: new Date(2026, 11, 29, 10, 0, 0).toISOString() },
      { problemId: '3', solvedAt: new Date(2026, 11, 28, 15, 0, 0).toISOString() },
      { problemId: '4', solvedAt: new Date(2026, 11, 26, 15, 0, 0).toISOString() }, // gap on Dec 27
      { problemId: 'future', solvedAt: new Date(2026, 11, 31, 12, 0, 0).toISOString() },
    ];

    const summary = getRecentActivityCells(history, { referenceDate: refDate });
    assert.equal(summary.cells.length, 90);
    assert.equal(summary.currentStreak, 2);
    assert.equal(summary.activeDays90d, 3);
    assert.equal(summary.submissions90d, 4);

    const todayCell = summary.cells[89];
    assert.equal(todayCell.isToday, true);
    assert.equal(todayCell.dateKey, '2026-12-29');
    assert.equal(todayCell.count, 2);
    assert.equal(todayCell.level, 2);
    assert.equal(todayCell.isStreakDay, true);

    const dec28 = summary.cells[88];
    assert.equal(dec28.dateKey, '2026-12-28');
    assert.equal(dec28.isStreakDay, true);
    assert.equal(dec28.level, 1);

    const dec26 = summary.cells[86];
    assert.equal(dec26.dateKey, '2026-12-26');
    assert.equal(dec26.isStreakDay, false);
    assert.equal(dec26.count, 1);
  });

  test('returns clean empty grid for a new user with no solve history', () => {
    const summary = getRecentActivityCells([], {
      referenceDate: new Date(2026, 11, 29, 12, 0, 0),
    });
    assert.equal(summary.cells.length, 90);
    assert.equal(summary.currentStreak, 0);
    assert.equal(summary.activeDays90d, 0);
    assert.equal(summary.totalActiveDays, 0);
    assert.ok(summary.cells.every((c) => c.level === 0 && !c.isStreakDay));
  });
});

describe('Homepage Feature Showcase — Nearby Leaderboard Normalization', () => {
  test('extracts nearby users around current learner with positive gap calculation', () => {
    const result = getNearbyLeaderboardEntries(
      {
        isEnabled: true,
        summary: { totalLearners: 120 },
        nearbyUsers: [
          { rank: 11, username: 'alice', score: 15 },
          { rank: 12, username: 'deepak_2k03', score: 11, isCurrentUser: true },
          { rank: 13, username: 'bob', score: 9 },
        ],
      },
      'deepak_2k03'
    );

    assert.equal(result.userState, 'RANKED');
    assert.equal(result.userRank, 12);
    assert.equal(result.userScore, 11);
    assert.equal(result.gapToAbove, 4);
    assert.equal(result.aboveRank, 11);
    assert.equal(result.entries.length, 3);
    assert.equal(result.entries[1].isCurrentUser, true);
  });

  test('returns null gap when tied with the user directly above', () => {
    const result = getNearbyLeaderboardEntries({
      isEnabled: true,
      nearbyUsers: [
        { rank: 1, username: 'leader', score: 20 },
        { rank: 2, username: 'deepak_2k03', score: 20, isCurrentUser: true },
      ],
    });

    assert.equal(result.userState, 'RANKED');
    assert.equal(result.gapToAbove, null);
  });

  test('handles unranked users cleanly by falling back to real podium without fake rank badges', () => {
    const result = getNearbyLeaderboardEntries({
      isEnabled: true,
      summary: { totalLearners: 50 },
      nearbyUsers: [],
      currentUser: null,
      podium: [
        { rank: 1, username: 'Anshika', score: 18 },
        { rank: 2, username: 'pratik', score: 10 },
      ],
    });

    assert.equal(result.userState, 'UNRANKED');
    assert.equal(result.userRank, null);
    assert.equal(result.entries.length, 2);
    assert.ok(result.entries.every((e) => !e.isCurrentUser));
  });

  test('respects disabled and empty leaderboard states', () => {
    const disabled = getNearbyLeaderboardEntries({ isEnabled: false });
    assert.equal(disabled.isEnabled, false);
    assert.equal(disabled.userState, 'DISABLED');

    const empty = getNearbyLeaderboardEntries({ isEnabled: true, users: [], podium: [] });
    assert.equal(empty.userState, 'EMPTY');
    assert.equal(empty.entries.length, 0);
  });
});
