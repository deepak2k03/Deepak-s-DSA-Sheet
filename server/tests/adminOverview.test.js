const { describe, it } = require('node:test');
const assert = require('node:assert');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const POTD = require('../models/POTD');
const Visualizer = require('../models/Visualizer');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');

describe('admin overview telemetry route', () => {
  const adminRouter = require('../routes/admin');

  const findOverviewHandler = () => {
    const layer = adminRouter.stack.find(
      (item) => item.route && item.route.path === '/overview' && item.route.methods.get
    );
    assert.ok(layer, 'GET /overview route must exist');
    return layer.route.stack[layer.route.stack.length - 1].handle;
  };

  const mockRes = () => ({
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  });

  const makeChain = (rows) => ({
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    populate() {
      return this;
    },
    lean: async () => rows,
  });

  it('returns timeframe trends, sparklines, topTopics, pendingVerifications, and sorted recentActivity', async () => {
    const handler = findOverviewHandler();

    const origProblemFind = Problem.find;
    const origTopicFind = Topic.find;
    const origPotdFindOne = POTD.findOne;
    const origVisCount = Visualizer.countDocuments;
    const origUserFind = User.find;
    const origConnCount = CodingPlatformConnection.countDocuments;
    const origAuditFind = AuditLog.find;
    const origEvidenceFind = ProblemVerificationEvidence.find;

    const now = new Date();
    const todayKey = now.toISOString().split('T')[0];
    const twoDaysAgo = new Date(now.getTime() - 2 * 86400000);
    const oldDate = new Date(now.getTime() - 40 * 86400000);

    Problem.find = () =>
      makeChain([
        { _id: 'p1', id: 1, title: 'Two Sum', topic: 'Arrays', createdAt: twoDaysAgo },
        { _id: 'p2', id: 2, title: 'Reverse String', topic: 'Strings', createdAt: oldDate },
        { _id: 'p3', id: 3, title: 'Binary Search', topic: 'Binary Search', createdAt: now },
      ]);
    Topic.find = () =>
      makeChain([
        { slug: 'arrays', name: 'Arrays' },
        { slug: 'strings', name: 'Strings' },
        { slug: 'binary-search', name: 'Binary Search' },
      ]);
    POTD.findOne = () =>
      makeChain({
        date: todayKey,
        problem: {
          _id: 'p1',
          id: 1,
          title: 'Two Sum',
          difficulty: 'Easy',
          topic: 'Arrays',
          link: 'https://leetcode.com/problems/two-sum/',
        },
        customFocusArea: 'Hash Map',
      });
    Visualizer.countDocuments = async () => 12;
    User.find = () =>
      makeChain([
        {
          _id: 'u1',
          role: 'admin',
          isActive: true,
          createdAt: oldDate,
          solvedProblems: ['1', '2'],
          solvedHistory: [
            { problemId: '1', solvedAt: now },
            { problemId: '2', solvedAt: twoDaysAgo },
          ],
        },
        {
          _id: 'u2',
          role: 'user',
          isActive: true,
          createdAt: now,
          solvedProblems: ['1'],
          solvedHistory: [{ problemId: '1', solvedAt: now }],
        },
        {
          _id: 'u3',
          role: 'user',
          isActive: false,
          createdAt: twoDaysAgo,
          solvedProblems: [],
          solvedHistory: [],
        },
      ]);
    CodingPlatformConnection.countDocuments = async () => 3;
    AuditLog.find = () =>
      makeChain([
        {
          _id: 'a1',
          action: 'admin.problem.create',
          entityType: 'problem',
          entityId: '3',
          metadata: { id: 3 },
          createdAt: new Date(now.getTime() - 5000),
        },
        {
          _id: 'a2',
          action: 'admin.potd.set',
          entityType: 'potd',
          entityId: todayKey,
          metadata: {},
          createdAt: new Date(now.getTime() - 60000),
        },
      ]);
    ProblemVerificationEvidence.find = () =>
      makeChain([
        {
          _id: 'ev1',
          problemId: 1,
          platform: 'LEETCODE',
          verifiedAt: new Date(now.getTime() - 1000),
        },
      ]);

    try {
      const req = { query: { days: '14' } };
      const res = mockRes();
      await handler(req, res);

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.days, 14);
      assert.deepStrictEqual(res.body.stats, {
        users: 3,
        activeUsers: 2,
        admins: 1,
        problems: 3,
        topics: 3,
        visualizers: 12,
        totalSolved: 3,
        pendingVerifications: 3,
      });

      assert.strictEqual(res.body.trends.newUsersByDay.length, 14);
      assert.strictEqual(res.body.trends.solvesByDay.length, 14);
      assert.strictEqual(res.body.trends.activeUsersByDay.length, 14);
      assert.strictEqual(res.body.trends.totalUsersSparkline.length, 14);
      assert.strictEqual(res.body.trends.totalProblemsSparkline.length, 14);

      const todaySolves = res.body.trends.solvesByDay[13].value;
      const todayActiveUsers = res.body.trends.activeUsersByDay[13].value;
      assert.strictEqual(todaySolves, 2);
      assert.strictEqual(todayActiveUsers, 2);

      // Cumulative sparkline ends at total count
      assert.strictEqual(res.body.trends.totalUsersSparkline[13].value, 3);
      assert.strictEqual(res.body.trends.totalProblemsSparkline[13].value, 3);

      // Top solved topics ordered descending
      assert.strictEqual(res.body.trends.topTopics[0].slug, 'arrays');
      assert.strictEqual(res.body.trends.topTopics[0].solves, 2);

      // Recent activity merges verified evidence + audit logs newest-first
      assert.strictEqual(res.body.recentActivity.length, 3);
      assert.strictEqual(res.body.recentActivity[0].type, 'Verification');
      assert.strictEqual(res.body.recentActivity[0].title, 'Solution verified (Problem #1)');
      assert.strictEqual(res.body.recentActivity[1].title, 'Problem #3 added');
      assert.strictEqual(res.body.recentActivity[2].type, 'POTD');

      assert.strictEqual(res.body.potd.problemId, 'p1');
      assert.strictEqual(res.body.potd.customFocusArea, 'Hash Map');
    } finally {
      Problem.find = origProblemFind;
      Topic.find = origTopicFind;
      POTD.findOne = origPotdFindOne;
      Visualizer.countDocuments = origVisCount;
      User.find = origUserFind;
      CodingPlatformConnection.countDocuments = origConnCount;
      AuditLog.find = origAuditFind;
      ProblemVerificationEvidence.find = origEvidenceFind;
    }
  });

  it('defaults days to 7 for unsupported query values and returns null potd when unscheduled', async () => {
    const handler = findOverviewHandler();

    const origProblemFind = Problem.find;
    const origTopicFind = Topic.find;
    const origPotdFindOne = POTD.findOne;
    const origVisCount = Visualizer.countDocuments;
    const origUserFind = User.find;

    Problem.find = () => makeChain([]);
    Topic.find = () => makeChain([]);
    POTD.findOne = () => makeChain(null);
    Visualizer.countDocuments = async () => 0;
    User.find = () => makeChain([]);

    try {
      const req = { query: { days: '90' } };
      const res = mockRes();
      await handler(req, res);

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.days, 7);
      assert.strictEqual(res.body.trends.solvesByDay.length, 7);
      assert.strictEqual(res.body.potd, null);
    } finally {
      Problem.find = origProblemFind;
      Topic.find = origTopicFind;
      POTD.findOne = origPotdFindOne;
      Visualizer.countDocuments = origVisCount;
      User.find = origUserFind;
    }
  });
});
