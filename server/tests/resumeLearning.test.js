const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const User = require('../models/User');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const UserTopicActivity = require('../models/UserTopicActivity');

const {
  selectNextUnsolvedProblem,
  computeResumeRecommendation,
} = require('../services/resumeLearningService');
const {
  recordTopicSolveActivity,
  recomputeTopicActivityForUser,
} = require('../services/topicActivityService');
const {
  ExternalVerificationService,
} = require('../services/verification/ExternalVerificationService');

const buildCatalog = () => {
  const topics = [
    { _id: 't1', slug: 'basics', name: 'Basics', difficulty: 'Easy', iconKey: 'book-open', order: 1, isActive: true, isDeleted: false },
    { _id: 't2', slug: 'arrays', name: 'Arrays', difficulty: 'Easy', iconKey: 'grid-3x3', order: 2, isActive: true, isDeleted: false },
    { _id: 't3', slug: 'binary-search', name: 'Binary Search', difficulty: 'Medium', iconKey: 'search', order: 3, isActive: true, isDeleted: false },
    { _id: 't4', slug: 'graphs', name: 'Graphs', difficulty: 'Hard', iconKey: 'network', order: 4, isActive: true, isDeleted: false },
  ];

  const problems = [
    // Basics: 1..30
    ...Array.from({ length: 30 }, (_, i) => ({
      id: i + 1,
      title: `Basics ${i + 1}`,
      topic: 'basics',
      difficulty: 'Easy',
      order: i + 1,
      isDeleted: false,
    })),
    // Arrays: 101..144
    ...Array.from({ length: 44 }, (_, i) => ({
      id: 101 + i,
      title: `Arrays ${i + 1}`,
      topic: 'arrays',
      difficulty: 'Easy',
      order: i + 1,
      isDeleted: false,
    })),
    // Binary Search: 201..232
    ...Array.from({ length: 32 }, (_, i) => ({
      id: 201 + i,
      title: `Binary Search ${i + 1}`,
      topic: 'binary-search',
      difficulty: 'Medium',
      order: i + 1,
      isDeleted: false,
    })),
    // Graphs: 301..325
    ...Array.from({ length: 25 }, (_, i) => ({
      id: 301 + i,
      title: `Graphs ${i + 1}`,
      topic: 'graphs',
      difficulty: 'Hard',
      order: i + 1,
      isDeleted: false,
    })),
  ];

  return { topics, problems };
};

describe('Resume Learning recommendation engine & activity rules', () => {
  it('Test Case 1: New user (0 solved) sees Start learning targeting first topic first problem and empty dropdown', () => {
    const { topics, problems } = buildCatalog();
    const result = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: [], solvedHistory: [], revisionProblems: [] },
    });

    assert.equal(result.overallProgress.solved, 0);
    assert.equal(result.overallProgress.total, 131);
    assert.equal(result.overallProgress.percentage, 0);
    assert.equal(result.learningState, 'NOT_STARTED');
    assert.equal(result.ctaLabel, 'Start learning');
    assert.equal(result.recentTopics.length, 0);
    assert.equal(result.recommendedTopic.slug, 'basics');
    assert.equal(result.recommendedTopic.nextProblemId, 1);
    assert.equal(result.recommendedTopic.targetPath, '/topic/basics?resumeProblem=1');
  });

  it('Test Case 2: Single partially completed topic recommends that topic and its next unsolved problem', () => {
    const { topics, problems } = buildCatalog();
    const solved = Array.from({ length: 26 }, (_, i) => String(i + 1));
    const solvedHistory = solved.map((pid, idx) => ({
      problemId: pid,
      solvedAt: new Date(Date.now() - (30 - idx) * 60000).toISOString(),
    }));

    const result = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: solved, solvedHistory },
    });

    assert.equal(result.ctaLabel, 'Resume learning');
    assert.equal(result.learningState, 'IN_PROGRESS');
    assert.equal(result.recommendedTopic.slug, 'basics');
    assert.equal(result.recommendedTopic.nextProblemId, 27);
    assert.equal(result.recentTopics.length, 1);
    assert.equal(result.recentTopics[0].isLastActive, true);
  });

  it('Test Case 3 & 4: Multiple active topics rank strictly by most recent meaningful solve, ignoring unstarted topics', () => {
    const { topics, problems } = buildCatalog();
    const now = Date.now();
    const basicsSolved = Array.from({ length: 26 }, (_, i) => String(i + 1));
    const arraysSolved = Array.from({ length: 12 }, (_, i) => String(101 + i));
    const bsSolved = Array.from({ length: 5 }, (_, i) => String(201 + i));

    const result = computeResumeRecommendation({
      topics,
      problems,
      user: {
        solvedProblems: [...basicsSolved, ...arraysSolved, ...bsSolved],
        solvedHistory: [
          { problemId: '26', solvedAt: new Date(now - 24 * 3600 * 1000).toISOString() },
          { problemId: '205', solvedAt: new Date(now - 2 * 3600 * 1000).toISOString() },
          { problemId: '112', solvedAt: new Date(now - 10 * 60 * 1000).toISOString() },
        ],
      },
    });

    assert.equal(result.overallProgress.solved, 43);
    assert.equal(result.recommendedTopic.slug, 'arrays');
    assert.equal(result.recommendedTopic.nextProblemId, 113);
    assert.deepStrictEqual(
      result.recentTopics.map((t) => t.slug),
      ['arrays', 'binary-search', 'basics']
    );
    assert.equal(result.recentTopics[0].isLastActive, true);
    assert.equal(result.recentTopics[1].isLastActive, false);
    assert.equal(result.recentTopics[2].isLastActive, false);
    // Graphs has 0 solved and must never appear in recentTopics
    assert.equal(result.recentTopics.some((t) => t.slug === 'graphs'), false);
  });

  it('Test Case 5 & Priority 3: Completing a topic removes it from recentTopics and promotes remaining or next topic', () => {
    const { topics, problems } = buildCatalog();
    const now = Date.now();
    const allArraysSolved = Array.from({ length: 44 }, (_, i) => String(101 + i));
    const basicsSolved = Array.from({ length: 26 }, (_, i) => String(i + 1));

    const withOtherIncomplete = computeResumeRecommendation({
      topics,
      problems,
      user: {
        solvedProblems: [...allArraysSolved, ...basicsSolved],
        solvedHistory: [
          { problemId: '144', solvedAt: new Date(now - 1000).toISOString() },
          { problemId: '26', solvedAt: new Date(now - 3600000).toISOString() },
        ],
      },
    });

    assert.equal(withOtherIncomplete.recentTopics.some((t) => t.slug === 'arrays'), false);
    assert.equal(withOtherIncomplete.recommendedTopic.slug, 'basics');
    assert.equal(withOtherIncomplete.topicProgress.arrays.percentage, 100);

    // Completed only Arrays; no partial topics remain -> Priority 3 Continue learning -> next after Arrays (Binary Search)
    const onlyCompletedArrays = computeResumeRecommendation({
      topics,
      problems,
      user: {
        solvedProblems: allArraysSolved,
        solvedHistory: [{ problemId: '144', solvedAt: new Date(now - 1000).toISOString() }],
      },
    });

    assert.equal(onlyCompletedArrays.learningState, 'CONTINUE_NEXT_TOPIC');
    assert.equal(onlyCompletedArrays.ctaLabel, 'Continue learning');
    assert.equal(onlyCompletedArrays.recentTopics.length, 0);
    assert.equal(onlyCompletedArrays.recommendedTopic.slug, 'binary-search');
    assert.equal(onlyCompletedArrays.recommendedTopic.nextProblemId, 201);
  });

  it('Test Case 6: Out-of-order solving wraps around after lastSolvedProblemId deterministically', () => {
    const ordered = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
    assert.equal(selectNextUnsolvedProblem(ordered, new Set(['1', '2', '3']), 3), 4);
    assert.equal(selectNextUnsolvedProblem(ordered, new Set(['1', '3', '4']), 4), 5);
    assert.equal(selectNextUnsolvedProblem(ordered, new Set(['1', '3', '5']), 5), 2);
    assert.equal(selectNextUnsolvedProblem(ordered, new Set(['1', '2', '3', '4', '5']), 5), null);
    assert.equal(selectNextUnsolvedProblem(ordered, new Set(['2', '4']), null), 1);
  });

  it('Test Case 9: Caps recentTopics to at most 5 most recent incomplete topics when >5 exist', () => {
    const topics = Array.from({ length: 8 }, (_, i) => ({
      slug: `topic-${i + 1}`,
      name: `Topic ${i + 1}`,
      difficulty: 'Medium',
      iconKey: 'book-open',
      order: i + 1,
      isActive: true,
    }));
    const problems = topics.flatMap((t, idx) => [
      { id: idx * 10 + 1, topic: t.slug, order: 1, isDeleted: false },
      { id: idx * 10 + 2, topic: t.slug, order: 2, isDeleted: false },
    ]);

    const solvedProblems = topics.map((_, idx) => String(idx * 10 + 1));
    const now = Date.now();
    const solvedHistory = topics.map((_, idx) => ({
      problemId: String(idx * 10 + 1),
      solvedAt: new Date(now - (8 - idx) * 60000).toISOString(),
    }));

    const result = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems, solvedHistory },
    });

    assert.equal(result.recentTopics.length, 5);
    assert.deepStrictEqual(
      result.recentTopics.map((t) => t.slug),
      ['topic-8', 'topic-7', 'topic-6', 'topic-5', 'topic-4']
    );
  });

  it('Test Case 10 & Priority 6: Full sheet completion triggers revision/review; empty sheet returns EMPTY safely', () => {
    const topics = [
      { slug: 'arrays', name: 'Arrays', difficulty: 'Easy', order: 1, isActive: true },
    ];
    const problems = [
      { id: 1, topic: 'arrays', order: 1, isDeleted: false },
      { id: 2, topic: 'arrays', order: 2, isDeleted: false },
    ];

    const completedNoRevision = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: ['1', '2'], revisionProblems: [] },
    });
    assert.equal(completedNoRevision.learningState, 'COMPLETED');
    assert.equal(completedNoRevision.ctaLabel, 'Review topics');
    assert.equal(completedNoRevision.overallProgress.percentage, 100);
    assert.equal(completedNoRevision.recentTopics.length, 0);

    const completedWithRevision = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: ['1', '2'], revisionProblems: ['2'] },
    });
    assert.equal(completedWithRevision.learningState, 'COMPLETED');
    assert.equal(completedWithRevision.ctaLabel, 'Start revision');
    assert.equal(completedWithRevision.recommendedTopic.targetPath, '/topic/arrays?status=revision&resumeProblem=2');

    const empty = computeResumeRecommendation({
      topics,
      problems: [],
      user: { solvedProblems: [] },
    });
    assert.equal(empty.learningState, 'EMPTY');
    assert.equal(empty.overallProgress.percentage, 0);
    assert.equal(empty.recommendedTopic, null);
  });

  it('Test Case 13 & 14: Legacy users without timestamps never receive fabricated Last active badges; older delayed submissions lose to newer solves', () => {
    const { topics, problems } = buildCatalog();

    // Legacy progress: solvedProblems exists, NO solvedHistory / activityDocs / progress timestamps
    const legacy = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: ['101', '201'], solvedHistory: [] },
    });
    assert.equal(legacy.learningState, 'IN_PROGRESS');
    assert.equal(legacy.ctaLabel, 'Resume learning');
    assert.equal(legacy.hasReliableActivity, false);
    assert.equal(legacy.recommendedTopic.slug, 'arrays');
    assert.equal(legacy.recentTopics.every((t) => t.isLastActive === false), true);

    // Delayed external verification event in Basics (solved yesterday) vs manual solve in Arrays (10 min ago)
    const now = Date.now();
    const delayed = computeResumeRecommendation({
      topics,
      problems,
      user: {
        solvedProblems: ['1', '101'],
        solvedHistory: [{ problemId: '101', solvedAt: new Date(now - 10 * 60000).toISOString() }],
      },
      progressDocs: [
        {
          problemId: 1,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedAt: new Date(now - 1000).toISOString(), // verified just now, but solved yesterday!
        },
      ],
      evidenceDocs: [
        {
          problemId: 1,
          eligibilityStatus: 'ELIGIBLE',
          externalSolvedAt: new Date(now - 24 * 3600000).toISOString(),
          verifiedAt: new Date(now - 1000).toISOString(),
        },
      ],
    });

    assert.equal(delayed.recommendedTopic.slug, 'arrays');
    assert.equal(delayed.recentTopics[0].isLastActive, true);
  });

  it('Deduplicates unique problems cleanly in overall progress calculation', () => {
    const topics = [
      { slug: 'arrays', name: 'Arrays', order: 1, isActive: true },
    ];
    const problems = [
      { id: 10, topic: 'arrays', order: 1, isDeleted: false },
      { id: 10, topic: 'arrays', order: 2, isDeleted: false },
      { id: 11, topic: 'arrays', order: 3, isDeleted: false },
    ];
    const result = computeResumeRecommendation({
      topics,
      problems,
      user: { solvedProblems: ['10'] },
    });
    assert.equal(result.overallProgress.solved, 1);
    assert.equal(result.overallProgress.total, 2);
    assert.equal(result.overallProgress.percentage, 50);
  });

  it('recordTopicSolveActivity prevents older delayed events from overwriting newer topic activity', async () => {
    const origUpdate = UserTopicActivity.findOneAndUpdate;
    const origFindOne = UserTopicActivity.findOne;
    const origTopicFind = Topic.findOne;

    const existingNewer = {
      userId: 'u1',
      topicSlug: 'arrays',
      lastSolvedProblemId: 112,
      lastSolvedAt: new Date('2026-12-30T10:00:00.000Z'),
    };

    let updateAttemptCount = 0;
    Topic.findOne = () => ({ select: () => ({ lean: async () => ({ _id: 't2' }) }) });
    UserTopicActivity.findOneAndUpdate = async (filter) => {
      updateAttemptCount += 1;
      if (filter.lastSolvedAt?.$lt) {
        // Simulates condition failing because existing lastSolvedAt >= activityDate
        return null;
      }
      throw new Error('Must not upsert overwrite newer record');
    };
    UserTopicActivity.findOne = () => ({ lean: async () => existingNewer });

    try {
      const result = await recordTopicSolveActivity({
        userId: 'u1',
        problemId: 101,
        topic: 'arrays',
        solvedAt: new Date('2026-12-29T10:00:00.000Z'),
        source: 'verified',
      });

      assert.equal(updateAttemptCount, 1);
      assert.equal(result.lastSolvedProblemId, 112);
    } finally {
      UserTopicActivity.findOneAndUpdate = origUpdate;
      UserTopicActivity.findOne = origFindOne;
      Topic.findOne = origTopicFind;
    }
  });

  it('Test Case 8: Duplicate verifySingleProblem short-circuits before mutating activity timestamps', async () => {
    const origProbFind = Problem.findOne;
    const origProgFind = UserProblemProgress.findOne;
    const origActivityUpdate = UserTopicActivity.findOneAndUpdate;

    let activityTouched = false;
    Problem.findOne = () => ({ lean: async () => ({ id: 1, topic: 'arrays', link: 'https://leetcode.com/problems/two-sum/' }) });
    UserProblemProgress.findOne = () => ({
      lean: async () => ({
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedPlatforms: ['LEETCODE'],
        verifiedAt: new Date('2026-12-28T00:00:00Z'),
      }),
    });
    UserTopicActivity.findOneAndUpdate = async () => {
      activityTouched = true;
      return {};
    };

    try {
      const service = new ExternalVerificationService();
      const res = await service.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(res.alreadyVerified, true);
      assert.equal(activityTouched, false);
    } finally {
      Problem.findOne = origProbFind;
      UserProblemProgress.findOne = origProgFind;
      UserTopicActivity.findOneAndUpdate = origActivityUpdate;
    }
  });

  it('recomputeTopicActivityForUser removes stale topic activity when all problems in topic are unmarked', async () => {
    const origActivityUpdate = UserTopicActivity.findOneAndUpdate;
    const origActivityDelete = UserTopicActivity.deleteOne;
    const origProblemFind = Problem.find;
    const origProgFind = UserProblemProgress.find;
    const origEvFind = ProblemVerificationEvidence.find;

    let deletedFilter = null;
    UserTopicActivity.findOneAndUpdate = async () => ({});
    UserTopicActivity.deleteOne = async (filter) => {
      deletedFilter = filter;
      return { deletedCount: 1 };
    };
    Problem.find = () => ({
      sort: () => ({
        lean: async () => [{ id: 101, topic: 'arrays', order: 1, isDeleted: false }],
      }),
    });
    UserProblemProgress.find = () => ({ select: () => ({ lean: async () => [] }) });
    ProblemVerificationEvidence.find = () => ({ select: () => ({ lean: async () => [] }) });

    try {
      await recomputeTopicActivityForUser({
        userId: 'u1',
        topic: 'arrays',
        userDoc: { solvedProblems: [], solvedHistory: [] },
      });
      assert.deepStrictEqual(deletedFilter, { userId: 'u1', topicSlug: 'arrays' });
    } finally {
      UserTopicActivity.findOneAndUpdate = origActivityUpdate;
      UserTopicActivity.deleteOne = origActivityDelete;
      Problem.find = origProblemFind;
      UserProblemProgress.find = origProgFind;
      ProblemVerificationEvidence.find = origEvFind;
    }
  });

  it('GET /api/progress/resume enforces auth middleware and resolves userId from req.userId', () => {
    const progressRouter = require('../routes/progress');
    const authMiddleware = require('../middleware/auth');
    const layer = progressRouter.stack.find((l) => l.route && l.route.path === '/resume');
    assert.ok(layer, 'GET /resume route must exist');
    assert.ok(layer.route.methods.get);
    assert.ok(
      layer.route.stack.some((s) => s.handle === authMiddleware),
      'GET /api/progress/resume must be protected by auth middleware'
    );
  });
});
