const { describe, it } = require('node:test');
const assert = require('node:assert');
const User = require('../models/User');
const Problem = require('../models/Problem');
const { clearProblemsCache } = require('../utils/problemCache');
const { buildUserSolveStats } = require('../utils/userStats');

describe('user solve stats helper and GET /api/auth/stats/:username', () => {
  const authRouter = require('../routes/auth');

  const mockRes = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  });

  const findStatsHandler = () => {
    const layer = authRouter.stack.find(
      (l) => l.route && l.route.path === '/stats/:username' && l.route.methods.get
    );
    assert.ok(layer, 'GET /stats/:username route must exist');
    return layer.route.stack[layer.route.stack.length - 1].handle;
  };

  it('computes totalQuestions and solved counts per difficulty cleanly', () => {
    const user = {
      username: 'Anshika',
      displayName: 'Anshika Singh',
      solvedProblems: ['1', '3', '5', '999'],
      solvedHistory: [
        { problemId: '1', solvedAt: new Date('2026-12-12T10:00:00Z') },
        { problemId: '3', solvedAt: new Date('2026-12-13T10:00:00Z') },
      ],
    };

    const problems = [
      { id: 1, difficulty: 'Easy' },
      { id: 2, difficulty: 'Easy' },
      { id: 3, difficulty: 'Medium' },
      { id: 4, difficulty: 'Medium' },
      { id: 5, difficulty: 'Hard' },
      { id: 6, difficulty: 'Hard', isDeleted: true },
    ];

    const stats = buildUserSolveStats(user, problems);

    assert.strictEqual(stats.username, 'Anshika');
    assert.strictEqual(stats.displayName, 'Anshika Singh');
    assert.strictEqual(stats.totalQuestions, 5);
    assert.strictEqual(stats.totalSolved, 3);
    assert.strictEqual(stats.easyTotal, 2);
    assert.strictEqual(stats.easySolved, 1);
    assert.strictEqual(stats.mediumTotal, 2);
    assert.strictEqual(stats.mediumSolved, 1);
    assert.strictEqual(stats.hardTotal, 1);
    assert.strictEqual(stats.hardSolved, 1);
    assert.strictEqual(stats.completionPercentage, 60);
    assert.deepStrictEqual(stats.difficulty, {
      easy: { solved: 1, total: 2 },
      medium: { solved: 1, total: 2 },
      hard: { solved: 1, total: 1 },
    });
  });

  it('returns 404 on GET /stats/:username when user does not exist', async () => {
    const handler = findStatsHandler();
    const originalUserFindOne = User.findOne;
    User.findOne = () => ({
      select: () => ({
        lean: async () => null,
      }),
    });

    try {
      const res = mockRes();
      await handler({ params: { username: 'missing_user' } }, res);
      assert.strictEqual(res.statusCode, 404);
      assert.strictEqual(res.body.msg, 'User not found');
    } finally {
      User.findOne = originalUserFindOne;
    }
  });

  it('mounts CORS and API key protection middlewares before stats handler', () => {
    const layer = authRouter.stack.find(
      (l) => l.route && l.route.path === '/stats/:username' && l.route.methods.get
    );
    assert.ok(layer, 'GET /stats/:username route must exist');
    assert.strictEqual(
      layer.route.stack.length,
      3,
      'Route should mount CORS, API key guard, and handler'
    );
  });

  it('returns cached difficulty stats and Cache-Control header on GET /stats/:username', async () => {
    const handler = findStatsHandler();
    clearProblemsCache();

    const originalUserFindOne = User.findOne;
    const originalProblemFind = Problem.find;

    User.findOne = () => ({
      select: () => ({
        lean: async () => ({
          username: 'rahul_dev',
          displayName: '',
          solvedProblems: ['10', '20'],
          solvedHistory: [],
        }),
      }),
    });

    let problemQueryCount = 0;
    Problem.find = () => {
      problemQueryCount += 1;
      return {
        sort: () => ({
          lean: async () => [
            { id: 10, difficulty: 'Easy' },
            { id: 20, difficulty: 'Hard' },
            { id: 30, difficulty: 'Medium' },
          ],
        }),
      };
    };

    try {
      const res1 = mockRes();
      await handler({ params: { username: 'Rahul_Dev' } }, res1);
      assert.strictEqual(res1.statusCode, 200);
      assert.strictEqual(res1.body.totalQuestions, 3);
      assert.strictEqual(res1.body.totalSolved, 2);
      assert.strictEqual(res1.body.easySolved, 1);
      assert.strictEqual(res1.body.mediumSolved, 0);
      assert.strictEqual(res1.body.hardSolved, 1);
      assert.ok(res1.headers['Cache-Control'].includes('private'));

      // Second request should hit in-memory problem cache rather than querying MongoDB again
      const res2 = mockRes();
      await handler({ params: { username: 'rahul_dev' } }, res2);
      assert.strictEqual(res2.statusCode, 200);
      assert.strictEqual(problemQueryCount, 1);
    } finally {
      User.findOne = originalUserFindOne;
      Problem.find = originalProblemFind;
      clearProblemsCache();
    }
  });
});
