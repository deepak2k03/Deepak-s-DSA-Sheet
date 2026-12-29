const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const UserProblemProgress = require('../models/UserProblemProgress');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const {
  DEFAULT_SUBMISSIONS_LIMIT,
  MAX_SUBMISSIONS_LIMIT,
  parseSubmissionPaging,
  extractSubmissionPlatforms,
  filterAndSortSubmissionEntries,
  buildSubmissionHistoryEntries,
  paginateSubmissions,
} = require('../utils/submissionHistory');

describe('submissionHistory utility & GET /api/auth/profile/:username/submissions', () => {
  it('defaults paging to page 1, limit 10 and clamps bounds cleanly', () => {
    assert.deepEqual(parseSubmissionPaging({}), { page: 1, limit: DEFAULT_SUBMISSIONS_LIMIT });
    assert.deepEqual(parseSubmissionPaging({ page: '-2', limit: '999' }), {
      page: 1,
      limit: MAX_SUBMISSIONS_LIMIT,
    });
    assert.deepEqual(parseSubmissionPaging({ page: '3', limit: '10' }), {
      page: 3,
      limit: 10,
    });
  });

  it('sorts reverse-chronologically, deduplicates solvedHistory, enriches verification metadata, and excludes deleted/unticked problems', () => {
    const user = {
      solvedProblems: ['1', '2', '3', '4'],
      solvedHistory: [
        { problemId: '1', solvedAt: '2026-12-01T10:00:00.000Z' },
        { problemId: '1', solvedAt: '2026-12-20T12:00:00.000Z' }, // newer duplicate
        { problemId: '2', solvedAt: '2026-12-28T08:00:00.000Z' },
        { problemId: '99', solvedAt: '2026-12-29T00:00:00.000Z' }, // unticked (not in solvedProblems)
        // problem 3 has no solvedHistory timestamp (legacy solve)
      ],
    };

    const problems = [
      { id: 1, title: 'Two Sum', difficulty: 'Easy', topic: 'array', link: 'https://leetcode.com/problems/two-sum/' },
      { id: 2, title: 'Binary Search', difficulty: 'Medium', topic: 'binary-search', link: 'https://www.geeksforgeeks.org/problems/binary-search/1', visualizerSlug: 'binary-search', hasVisualizer: true },
      { id: 3, title: 'Legacy Problem', difficulty: 'Hard', topic: 'dp', link: 'https://example.com/p3' },
      { id: 4, title: 'Deleted Problem', difficulty: 'Easy', topic: 'arrays', link: 'https://example.com/p4', isDeleted: true },
    ];

    const topics = [
      { name: 'Arrays', slug: 'arrays' },
      { name: 'Binary Search', slug: 'binary-search' },
      { name: 'Dynamic Programming', slug: 'dp' },
    ];

    const progressDocs = [
      {
        problemId: 2,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedPlatforms: ['GFG'],
        verifiedAt: new Date('2026-12-28T08:01:00.000Z'),
      },
    ];

    const evidenceDocs = [
      {
        problemId: 2,
        platform: 'GFG',
        externalSolvedAt: new Date('2026-12-28T07:45:00.000Z'),
        eligibilityStatus: 'ELIGIBLE',
      },
    ];

    const entries = buildSubmissionHistoryEntries({
      user,
      problems,
      topics,
      progressDocs,
      evidenceDocs,
    });

    assert.equal(entries.length, 3);
    assert.equal(entries[0].problemId, 2);
    assert.equal(entries[0].topic, 'Binary Search');
    assert.equal(entries[0].verified, true);
    assert.equal(entries[0].source, 'GFG');
    assert.deepEqual(entries[0].verifiedPlatforms, ['GFG']);
    assert.equal(entries[0].externalSolvedAt, '2026-12-28T07:45:00.000Z');
    assert.equal(entries[0].submittedAt, '2026-12-28T08:01:00.000Z');
    assert.equal(entries[0].hasVisualizer, true);

    assert.equal(entries[1].problemId, 1);
    assert.equal(entries[1].topic, 'Arrays');
    assert.equal(entries[1].verified, false);
    assert.equal(entries[1].source, 'MANUAL');
    assert.equal(entries[1].submittedAt, '2026-12-20T12:00:00.000Z');

    assert.equal(entries[2].problemId, 3);
    assert.equal(entries[2].topic, 'Dynamic Programming');
    assert.equal(entries[2].submittedAt, null);
  });

  it('paginates entries cleanly at 10 submissions per page', () => {
    const sample = Array.from({ length: 23 }, (_, i) => ({
      problemId: i + 1,
      verified: i % 2 === 0,
    }));

    const page1 = paginateSubmissions(sample, 1, 10);
    assert.equal(page1.items.length, 10);
    assert.equal(page1.items[0].problemId, 1);
    assert.equal(page1.total, 23);
    assert.equal(page1.totalPages, 3);
    assert.equal(page1.summary.verified, 12);
    assert.equal(page1.summary.manual, 11);

    const page3 = paginateSubmissions(sample, 3, 10);
    assert.equal(page3.items.length, 3);
    assert.equal(page3.items[0].problemId, 21);
    assert.equal(page3.pagination.pages, 3);
  });

  it('serves paginated recent 10 submissions on GET /profile/:username/submissions without leaking private fields', async () => {
    const authRouter = require('../routes/auth');
    const route = authRouter.stack.find(
      (layer) =>
        layer.route &&
        layer.route.path === '/profile/:username/submissions' &&
        layer.route.methods.get
    );
    assert.ok(route, 'GET /profile/:username/submissions route should exist');

    const invoke = async (username, query = {}) => {
      const req = { params: { username }, query };
      const res = {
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
      };
      await route.route.stack[0].handle(req, res);
      return res;
    };

    const origUserFindOne = User.findOne;
    const origProblemFind = Problem.find;
    const origTopicFind = Topic.find;
    const origProgressFind = UserProblemProgress.find;
    const origEvidenceFind = ProblemVerificationEvidence.find;

    try {
      User.findOne = () => ({
        select: () => ({
          lean: async () => null,
        }),
      });
      const notFoundRes = await invoke('missing_user');
      assert.equal(notFoundRes.statusCode, 404);

      const blankRes = await invoke('   ');
      assert.equal(blankRes.statusCode, 400);

      const solvedProblems = Array.from({ length: 15 }, (_, i) => String(i + 1));
      const baseTime = new Date('2026-12-01T00:00:00.000Z').getTime();
      const solvedHistory = solvedProblems.map((idStr, idx) => ({
        problemId: idStr,
        solvedAt: new Date(baseTime + idx * 3600 * 1000).toISOString(),
      }));

      User.findOne = () => ({
        select: () => ({
          lean: async () => ({
            _id: 'u-123',
            username: 'alice',
            displayName: 'Alice',
            email: 'secret@example.com',
            solvedProblems,
            solvedHistory,
          }),
        }),
      });

      Problem.find = () => ({
        select: () => ({
          lean: async () =>
            solvedProblems.map((idStr) => ({
              id: Number(idStr),
              title: `Problem ${idStr}`,
              difficulty: Number(idStr) % 3 === 0 ? 'Hard' : Number(idStr) % 2 === 0 ? 'Medium' : 'Easy',
              topic: 'arrays',
              link: `https://leetcode.com/problems/p-${idStr}/`,
              solutionLink: '',
              visualizerSlug: '',
              hasVisualizer: false,
            })),
        }),
      });

      Topic.find = () => ({
        select: () => ({
          lean: async () => [{ name: 'Arrays', slug: 'arrays' }],
        }),
      });

      UserProblemProgress.find = () => ({
        select: () => ({
          lean: async () => [
            {
              problemId: 15,
              leaderboardEligible: true,
              verificationStatus: 'VERIFIED',
              verifiedPlatforms: ['LEETCODE'],
              verifiedAt: new Date(baseTime + 14 * 3600 * 1000).toISOString(),
            },
          ],
        }),
      });

      ProblemVerificationEvidence.find = () => ({
        select: () => ({
          lean: async () => [
            {
              problemId: 15,
              platform: 'LEETCODE',
              platformUsername: 'private_handle',
              externalSubmissionId: 'internal-sub-id',
              externalSolvedAt: new Date(baseTime + 14 * 3600 * 1000 - 120000).toISOString(),
              eligibilityStatus: 'ELIGIBLE',
            },
          ],
        }),
      });

      const page1Res = await invoke('alice', {});
      assert.equal(page1Res.statusCode, 200);
      assert.equal(page1Res.body.user.username, 'alice');
      assert.equal(page1Res.body.user.email, undefined);
      assert.equal(page1Res.body.page, 1);
      assert.equal(page1Res.body.limit, 10);
      assert.equal(page1Res.body.total, 15);
      assert.equal(page1Res.body.totalPages, 2);
      assert.equal(page1Res.body.items.length, 10);
      assert.equal(page1Res.body.items[0].problemId, 15);
      assert.equal(page1Res.body.items[0].verified, true);
      assert.equal(page1Res.body.items[0].source, 'LEETCODE');
      assert.equal(page1Res.body.items[0].externalSubmissionId, undefined);
      assert.equal(page1Res.body.items[9].problemId, 6);

      const page2Res = await invoke('alice', { page: '2', limit: '10' });
      assert.equal(page2Res.statusCode, 200);
      assert.equal(page2Res.body.page, 2);
      assert.equal(page2Res.body.items.length, 5);
      assert.equal(page2Res.body.items[0].problemId, 5);
      assert.equal(page2Res.body.items[4].problemId, 1);
      assert.deepEqual(page2Res.body.availablePlatforms, ['LEETCODE', 'MANUAL']);

      const verifiedOnlyRes = await invoke('alice', { status: 'verified', platform: 'LEETCODE' });
      assert.equal(verifiedOnlyRes.statusCode, 200);
      assert.equal(verifiedOnlyRes.body.total, 1);
      assert.equal(verifiedOnlyRes.body.items[0].problemId, 15);

      const oldestRes = await invoke('alice', { sort: 'oldest', search: 'Problem 1' });
      assert.equal(oldestRes.statusCode, 200);
      assert.equal(oldestRes.body.items[0].problemId, 1);

      const invalidDateRes = await invoke('alice', {
        dateFrom: '2026-12-20',
        dateTo: '2026-12-10',
      });
      assert.equal(invalidDateRes.statusCode, 400);
    } finally {
      User.findOne = origUserFindOne;
      Problem.find = origProblemFind;
      Topic.find = origTopicFind;
      UserProblemProgress.find = origProgressFind;
      ProblemVerificationEvidence.find = origEvidenceFind;
    }
  });

  it('filters and extracts available platforms deterministically', () => {
    const entries = [
      {
        problemId: 10,
        title: 'Two Sum',
        topic: 'Arrays',
        submittedAt: '2026-12-20T10:00:00.000Z',
        verified: true,
        verifiedPlatforms: ['LEETCODE'],
        source: 'LEETCODE',
      },
      {
        problemId: 20,
        title: 'Count Digits',
        topic: 'Basics',
        submittedAt: '2026-12-15T10:00:00.000Z',
        verified: false,
        verifiedPlatforms: [],
        source: 'MANUAL',
      },
    ];

    assert.deepEqual(extractSubmissionPlatforms(entries), ['LEETCODE', 'MANUAL']);
    assert.equal(
      filterAndSortSubmissionEntries(entries, { status: 'manual' }).length,
      1
    );
    assert.equal(
      filterAndSortSubmissionEntries(entries, {
        dateFrom: '2026-12-19',
        dateTo: '2026-12-21',
      })[0].problemId,
      10
    );
    assert.equal(
      filterAndSortSubmissionEntries(entries, { sort: 'oldest' })[0].problemId,
      20
    );
  });
});
