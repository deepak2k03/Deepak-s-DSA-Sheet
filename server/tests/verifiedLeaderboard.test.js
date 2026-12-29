const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildProcessedUsersFromVerifiedProgress,
  calculateStreaks,
  mergeSolvedActivityHistory,
} = require('../utils/leaderboardService');
const { buildUserSolveStats } = require('../utils/userStats');
const CodingPlatformConnection = require('../models/CodingPlatformConnection');
const ProblemVerificationEvidence = require('../models/ProblemVerificationEvidence');
const UserProblemProgress = require('../models/UserProblemProgress');
const PlatformSyncLog = require('../models/PlatformSyncLog');
const Problem = require('../models/Problem');
const User = require('../models/User');
const problemsRouter = require('../routes/problems');
const codingProfilesRouter = require('../routes/codingProfiles');
const {
  ExternalVerificationService,
  buildProblemSlugLookup,
  recalculateUserProblemEligibility,
  isWithinSubmissionWindow,
  recentSubmissionCache,
} = require('../services/verification/ExternalVerificationService');

describe('verified leaderboard scoring & synchronization isolation', () => {
  it('excludes self-reported solvedProblems from leaderboard and counts canonical problems once', () => {
    const users = [
      {
        _id: 'u1',
        username: 'alice',
        solvedProblems: ['1', '2', '3', '4'], // 4 manually ticked
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        _id: 'u2',
        username: 'bob',
        solvedProblems: ['1'],
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
    ];

    const now = new Date('2026-12-20T12:00:00Z');
    const verifiedDocs = [
      // Duplicate canonical entries or multi-platform records still count once for u1
      {
        userId: 'u1',
        problemId: 1,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2026-12-19T10:00:00Z'),
      },
      {
        userId: 'u1',
        problemId: 1,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2026-12-19T11:00:00Z'),
      },
      // Manual / self-reported / revoked entry for u1 must be ignored
      {
        userId: 'u1',
        problemId: 2,
        leaderboardEligible: false,
        verificationStatus: 'UNVERIFIED',
        verifiedAt: null,
      },
      {
        userId: 'u2',
        problemId: 1,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2026-12-18T10:00:00Z'),
      },
    ];

    const processed = buildProcessedUsersFromVerifiedProgress(users, verifiedDocs, now);
    const alice = processed.find((u) => u.username === 'alice');
    const bob = processed.find((u) => u.username === 'bob');

    assert.equal(alice.totalSolved, 1);
    assert.equal(alice.verifiedSolved, 1);
    assert.equal(bob.totalSolved, 1);
    assert.equal(alice.maxStreak, 1);
  });

  it('tracks both personal solved count and verified solved count in buildUserSolveStats', () => {
    const stats = buildUserSolveStats(
      {
        username: 'alice',
        solvedProblems: ['1', '2', '3'],
        solvedHistory: [],
      },
      [
        { id: 1, difficulty: 'Easy' },
        { id: 2, difficulty: 'Medium' },
        { id: 3, difficulty: 'Hard' },
      ],
      [
        { problemId: 1, leaderboardEligible: true, verificationStatus: 'VERIFIED' },
      ]
    );

    assert.equal(stats.totalSolved, 3);
    assert.equal(stats.verifiedSolved, 1);
    assert.equal(stats.selfReportedSolved, 2);
  });

  it('rejects ambiguous external slug mappings automatically', () => {
    const { slugMap, ambiguousSlugs } = buildProblemSlugLookup([
      {
        id: 10,
        link: 'https://leetcode.com/problems/two-sum/',
        externalReferences: [{ platform: 'LEETCODE', slug: 'two-sum', verifiedMapping: true }],
      },
      {
        id: 11,
        link: 'https://leetcode.com/problems/two-sum/',
        externalReferences: [{ platform: 'LEETCODE', slug: 'two-sum', verifiedMapping: true }],
      },
    ]);

    assert.equal(ambiguousSlugs.has('LEETCODE:two-sum'), true);
    assert.equal(slugMap.has('LEETCODE:two-sum'), false);
  });

  it('prevents linking an already-verified handle on another account and allows 1-second live re-verification', async () => {
    const origConnFindOne = CodingPlatformConnection.findOne;
    const origSyncLogCreate = PlatformSyncLog.create;

    try {
      CodingPlatformConnection.findOne = (filter) => {
        if (filter && filter.ownershipStatus === 'VERIFIED' && filter.userId?.$ne) {
          return { lean: async () => ({ _id: 'other-conn', userId: 'u2', username: 'shared_handle' }) };
        }
        return { lean: async () => null };
      };

      const service = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: true, GFG: false },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 120000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
      });

      await assert.rejects(
        () => service.connectAccount({ userId: 'u1', platform: 'LEETCODE', username: 'shared_handle' }),
        (err) => err.errorCode === 'ACCOUNT_ALREADY_LINKED'
      );

      // Even if recentSubmissionCache has stale data AND lastSyncedAt was just 1 second ago,
      // solving and verifying 1 second later must fetch live and verify immediately.
      recentSubmissionCache.set('u1:LEETCODE', {
        fetchedAtMs: Date.now(),
        payload: { platform: 'LEETCODE', records: [] },
      });

      const origProblemFind = Problem.findOne;
      const origProgressFindOne = UserProblemProgress.findOne;
      const origProgressFind = UserProblemProgress.find;
      const origProgressWrite = UserProblemProgress.bulkWrite;
      const origConnFind = CodingPlatformConnection.find;
      const origEvidenceUpdate = ProblemVerificationEvidence.updateOne;
      const origEvidenceFind = ProblemVerificationEvidence.find;
      const origUserFind = User.findById;
      const origUserUpdate = User.findByIdAndUpdate;

      Problem.findOne = () => ({
        lean: async () => ({
          id: 1,
          link: 'https://leetcode.com/problems/two-sum/',
          externalReferences: [],
        }),
      });
      let progressCalls = 0;
      UserProblemProgress.findOne = () => ({
        lean: async () => {
          progressCalls += 1;
          return progressCalls === 1
            ? null
            : {
                problemId: 1,
                verificationStatus: 'VERIFIED',
                leaderboardEligible: true,
                verifiedPlatforms: ['LEETCODE'],
                verifiedAt: new Date(),
              };
        },
      });
      UserProblemProgress.find = () => ({ lean: async () => [] });
      UserProblemProgress.bulkWrite = async () => {};
      ProblemVerificationEvidence.updateOne = async () => {};
      ProblemVerificationEvidence.find = () => ({
        lean: async () => [
          { problemId: 1, platform: 'LEETCODE', eligibilityStatus: 'ELIGIBLE', verifiedAt: new Date() },
        ],
      });
      User.findById = () => ({ select: () => ({ lean: async () => ({ solvedProblems: [] }) }) });
      User.findByIdAndUpdate = async () => {};
      PlatformSyncLog.create = async (d) => d;
      CodingPlatformConnection.find = async () => [
        {
          _id: 'conn-u1',
          userId: 'u1',
          platform: 'LEETCODE',
          username: 'alice_lc',
          ownershipStatus: 'VERIFIED',
          connectionStatus: 'ACTIVE',
          lastSyncedAt: new Date(), // checked just 1 second ago
          async save() {},
        },
      ];

      const liveService = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: true, GFG: false },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 120000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
        adapters: {
          LEETCODE: {
            validateUsername: (u) => u,
            fetchSolvedSubmissions: async () => ({
              platform: 'LEETCODE',
              records: [
                {
                  platform: 'LEETCODE',
                  externalSubmissionId: 'fresh-sub-1',
                  problemSlug: 'two-sum',
                  solvedAt: new Date(Date.now() - 1000), // solved 1 second ago
                },
              ],
            }),
          },
        },
      });

      const instantRes = await liveService.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(instantRes.verified, true);

      Problem.findOne = origProblemFind;
      UserProblemProgress.findOne = origProgressFindOne;
      UserProblemProgress.find = origProgressFind;
      UserProblemProgress.bulkWrite = origProgressWrite;
      CodingPlatformConnection.find = origConnFind;
      ProblemVerificationEvidence.updateOne = origEvidenceUpdate;
      ProblemVerificationEvidence.find = origEvidenceFind;
      User.findById = origUserFind;
      User.findByIdAndUpdate = origUserUpdate;
    } finally {
      CodingPlatformConnection.findOne = origConnFindOne;
      PlatformSyncLog.create = origSyncLogCreate;
    }
  });

  it('verifies a single problem only if solved within 24 hours, without syncing other problems', async () => {
    const origConnFind = CodingPlatformConnection.find;
    const origSyncLogCreate = PlatformSyncLog.create;
    const origProblemFindOne = Problem.findOne;
    const origProgressFindOne = UserProblemProgress.findOne;
    const origProgressBulkWrite = UserProblemProgress.bulkWrite;
    const origEvidenceUpdateOne = ProblemVerificationEvidence.updateOne;
    const origEvidenceFind = ProblemVerificationEvidence.find;
    const origUserFindById = User.findById;
    const origUserUpdate = User.findByIdAndUpdate;

    const upsertedProblemIds = [];

    try {
      recentSubmissionCache.clear();
      assert.equal(isWithinSubmissionWindow(new Date(Date.now() - 2 * 60 * 60 * 1000), 24), true);
      assert.equal(isWithinSubmissionWindow(new Date(Date.now() - 25 * 60 * 60 * 1000), 24), false);
      assert.equal(isWithinSubmissionWindow(null, 24), false);

      Problem.findOne = () => ({
        lean: async () => ({
          id: 1,
          link: 'https://leetcode.com/problems/two-sum/',
          externalReferences: [],
        }),
      });

      let progressCallCount = 0;
      UserProblemProgress.findOne = () => ({
        lean: async () => {
          progressCallCount += 1;
          if (progressCallCount === 1) return null;
          return {
            problemId: 1,
            verificationStatus: 'VERIFIED',
            leaderboardEligible: true,
            verifiedPlatforms: ['LEETCODE'],
            verifiedAt: new Date(),
          };
        },
      });
      UserProblemProgress.find = () => ({ lean: async () => [] });
      UserProblemProgress.bulkWrite = async () => {};
      ProblemVerificationEvidence.updateOne = async (_filter, update) => {
        upsertedProblemIds.push(update.$setOnInsert.problemId);
      };
      ProblemVerificationEvidence.find = () => ({
        lean: async () => [{ problemId: 1, platform: 'LEETCODE', eligibilityStatus: 'ELIGIBLE', verifiedAt: new Date() }],
      });
      User.findById = () => ({ select: () => ({ lean: async () => ({ solvedProblems: [] }) }) });
      User.findByIdAndUpdate = async () => {};
      PlatformSyncLog.create = async (doc) => doc;
      CodingPlatformConnection.find = async () => [
        {
          _id: 'conn-u1',
          userId: 'u1',
          platform: 'LEETCODE',
          username: 'alice_lc',
          ownershipStatus: 'VERIFIED',
          connectionStatus: 'ACTIVE',
          lastSyncedAt: new Date(Date.now() - 120000),
          async save() {},
        },
      ];

      // 1. Rejection when matching submission is older than 24 hours
      const oldService = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: true, GFG: false },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 60000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
        adapters: {
          LEETCODE: {
            validateUsername: (u) => u,
            fetchSolvedSubmissions: async () => ({
              platform: 'LEETCODE',
              records: [
                {
                  platform: 'LEETCODE',
                  problemSlug: 'two-sum',
                  solvedAt: new Date(Date.now() - 30 * 60 * 60 * 1000), // 30 hours ago
                },
                {
                  platform: 'LEETCODE',
                  problemSlug: '3sum',
                  solvedAt: new Date(Date.now() - 60 * 60 * 1000), // recent but DIFFERENT problem
                },
              ],
            }),
          },
        },
      });

      const tooOldRes = await oldService.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(tooOldRes.verified, false);
      assert.equal(tooOldRes.errorCode, 'SUBMISSION_TOO_OLD');
      assert.equal(upsertedProblemIds.length, 0);

      // 2. Acceptance ONLY for the requested problem when solved within last 24h (never bulk syncs other slugs)
      recentSubmissionCache.clear();
      progressCallCount = 0;
      const freshService = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: true, GFG: false },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 60000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
        adapters: {
          LEETCODE: {
            validateUsername: (u) => u,
            fetchSolvedSubmissions: async () => ({
              platform: 'LEETCODE',
              records: [
                {
                  platform: 'LEETCODE',
                  problemSlug: 'two-sum',
                  solvedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
                },
                {
                  platform: 'LEETCODE',
                  problemSlug: '3sum',
                  solvedAt: new Date(Date.now() - 1 * 60 * 60 * 1000), // must NOT be auto-synced
                },
              ],
            }),
          },
        },
      });

      const okRes = await freshService.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(okRes.verified, true);
      assert.deepEqual(upsertedProblemIds, [1]);
    } finally {
      CodingPlatformConnection.find = origConnFind;
      PlatformSyncLog.create = origSyncLogCreate;
      Problem.findOne = origProblemFindOne;
      UserProblemProgress.findOne = origProgressFindOne;
      UserProblemProgress.bulkWrite = origProgressBulkWrite;
      ProblemVerificationEvidence.updateOne = origEvidenceUpdateOne;
      ProblemVerificationEvidence.find = origEvidenceFind;
      User.findById = origUserFindById;
      User.findByIdAndUpdate = origUserUpdate;
    }
  });

  it('does not expose bulk sync endpoints on codingProfilesRouter', () => {
    const paths = codingProfilesRouter.stack
      .filter((l) => l.route)
      .map((l) => l.route.path);
    assert.equal(paths.includes('/leetcode/sync'), false);
    assert.equal(paths.includes('/gfg/sync'), false);
    assert.equal(paths.includes('/sync-all'), false);
  });

  it('allows unticking a verified problem and requires solving again within 24h after unticking', async () => {
    const syncLayer = problemsRouter.stack.find(
      (l) => l.route && l.route.path === '/sync' && l.route.methods.post
    );
    const handler = syncLayer.route.stack[syncLayer.route.stack.length - 1].handle;

    const origUserFindById = User.findById;
    const origUserUpdate = User.findByIdAndUpdate;
    const origProblemFindOne = Problem.findOne;
    const origProgressFindOne = UserProblemProgress.findOne;
    const origProgressFind = UserProblemProgress.find;
    const origProgressUpdate = UserProblemProgress.findOneAndUpdate;
    const origProgressWrite = UserProblemProgress.bulkWrite;
    const origEvidenceFind = ProblemVerificationEvidence.find;
    const origEvidenceDelete = ProblemVerificationEvidence.deleteMany;
    const origEvidenceUpdate = ProblemVerificationEvidence.updateOne;
    const origConnFind = CodingPlatformConnection.find;
    const origSyncLogCreate = PlatformSyncLog.create;

    let deletedEvidence = false;
    let savedUnverifiedAt = null;
    let savedResetSubIds = [];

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

    try {
      User.findById = async () => ({ _id: 'u1', isActive: true, solvedProblems: ['1'] });
      User.findByIdAndUpdate = async () => ({ solvedProblems: [] });
      Problem.findOne = () => ({
        select: async () => ({
          id: 1,
          link: 'https://leetcode.com/problems/two-sum/',
          externalReferences: [],
        }),
      });
      UserProblemProgress.findOne = () => ({
        lean: async () => ({
          problemId: 1,
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
        }),
      });
      UserProblemProgress.findOneAndUpdate = async (_f, upd) => {
        savedUnverifiedAt = upd.$set.unverifiedAt;
        savedResetSubIds = upd.$addToSet?.resetSubmissionIds?.$each || [];
        return {};
      };
      ProblemVerificationEvidence.find = () => ({
        select: () => ({
          lean: async () => [{ externalSubmissionId: 'old-sub-1' }],
        }),
      });
      ProblemVerificationEvidence.deleteMany = async () => {
        deletedEvidence = true;
        return { deletedCount: 1 };
      };

      const resUntick = mockRes();
      await handler({ userId: 'u1', body: { problemId: 1 } }, resUntick);
      assert.equal(resUntick.statusCode, 200);
      assert.deepEqual(resUntick.body, []);
      assert.equal(deletedEvidence, true);
      assert.ok(savedUnverifiedAt instanceof Date);
      assert.deepEqual(savedResetSubIds, ['old-sub-1']);

      // Re-verifying with the pre-untick submission shows the unified 24h message (never mentions "unticked")
      recentSubmissionCache.clear();
      Problem.findOne = () => ({
        lean: async () => ({
          id: 1,
          link: 'https://leetcode.com/problems/two-sum/',
          externalReferences: [],
        }),
      });
      let progressCall = 0;
      UserProblemProgress.findOne = () => ({
        lean: async () => {
          progressCall += 1;
          if (progressCall <= 2) {
            return {
              problemId: 1,
              verificationStatus: 'UNVERIFIED',
              leaderboardEligible: false,
              unverifiedAt: savedUnverifiedAt,
              resetSubmissionIds: savedResetSubIds,
            };
          }
          return {
            problemId: 1,
            verificationStatus: 'VERIFIED',
            leaderboardEligible: true,
            verifiedPlatforms: ['LEETCODE'],
            verifiedAt: new Date(),
          };
        },
      });
      UserProblemProgress.find = () => ({ lean: async () => [] });
      UserProblemProgress.bulkWrite = async () => {};
      ProblemVerificationEvidence.updateOne = async () => {};
      ProblemVerificationEvidence.find = () => ({
        lean: async () => [
          { problemId: 1, platform: 'LEETCODE', eligibilityStatus: 'ELIGIBLE', verifiedAt: new Date() },
        ],
      });
      User.findById = () => ({ select: () => ({ lean: async () => ({ solvedProblems: [] }) }) });
      PlatformSyncLog.create = async (d) => d;
      CodingPlatformConnection.find = async () => [
        {
          _id: 'conn-u1',
          userId: 'u1',
          platform: 'LEETCODE',
          username: 'alice_lc',
          ownershipStatus: 'VERIFIED',
          connectionStatus: 'ACTIVE',
          lastSyncedAt: new Date(),
          async save() {},
        },
      ];

      let submissionList = [
        {
          platform: 'LEETCODE',
          externalSubmissionId: 'old-sub-1',
          problemSlug: 'two-sum',
          solvedAt: new Date(savedUnverifiedAt.getTime() - 60000),
        },
      ];

      const service = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: true, GFG: false },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 60000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
        adapters: {
          LEETCODE: {
            validateUsername: (u) => u,
            fetchSolvedSubmissions: async () => ({
              platform: 'LEETCODE',
              records: submissionList,
            }),
          },
        },
      });

      const reverifyRes = await service.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(reverifyRes.verified, false);
      assert.equal(reverifyRes.errorCode, 'SUBMISSION_TOO_OLD');
      assert.equal(reverifyRes.msg.toLowerCase().includes('untick'), false);
      assert.ok(reverifyRes.msg.includes('last 24 hours'));

      // Solving 1 second later with a new accepted submission verifies immediately
      submissionList = [
        {
          platform: 'LEETCODE',
          externalSubmissionId: 'new-sub-2',
          problemSlug: 'two-sum',
          solvedAt: new Date(savedUnverifiedAt.getTime() + 1000),
        },
      ];
      const instantReverify = await service.verifySingleProblem({ userId: 'u1', problemId: 1 });
      assert.equal(instantReverify.verified, true);
    } finally {
      User.findById = origUserFindById;
      User.findByIdAndUpdate = origUserUpdate;
      Problem.findOne = origProblemFindOne;
      UserProblemProgress.findOne = origProgressFindOne;
      UserProblemProgress.find = origProgressFind;
      UserProblemProgress.findOneAndUpdate = origProgressUpdate;
      UserProblemProgress.bulkWrite = origProgressWrite;
      ProblemVerificationEvidence.find = origEvidenceFind;
      ProblemVerificationEvidence.deleteMany = origEvidenceDelete;
      ProblemVerificationEvidence.updateOne = origEvidenceUpdate;
      CodingPlatformConnection.find = origConnFind;
      PlatformSyncLog.create = origSyncLogCreate;
    }
  });

  it('requires verification to tick LeetCode/GFG problems on POST /sync while allowing manual ticks for other platforms', async () => {
    const syncLayer = problemsRouter.stack.find(
      (l) => l.route && l.route.path === '/sync' && l.route.methods.post
    );
    assert.ok(syncLayer);
    const handler = syncLayer.route.stack[syncLayer.route.stack.length - 1].handle;

    const origUserFindById = User.findById;
    const origUserUpdate = User.findByIdAndUpdate;
    const origProblemFindOne = Problem.findOne;
    const origProgressFindOne = UserProblemProgress.findOne;
    const origProgressUpdate = UserProblemProgress.findOneAndUpdate;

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

    try {
      User.findById = async () => ({
        _id: 'u1',
        isActive: true,
        solvedProblems: [],
      });
      User.findByIdAndUpdate = async (_id, update) => ({
        solvedProblems: [update?.$addToSet?.solvedProblems || '300'],
      });
      UserProblemProgress.findOne = () => ({ lean: async () => null });
      UserProblemProgress.findOneAndUpdate = async () => ({});

      // 1. LeetCode problem without verification -> 403 VERIFICATION_REQUIRED
      Problem.findOne = () => ({
        select: async () => ({
          id: 101,
          link: 'https://leetcode.com/problems/two-sum/',
          externalReferences: [],
        }),
      });
      const lcRes = mockRes();
      await handler({ userId: 'u1', body: { problemId: 101 } }, lcRes);
      assert.equal(lcRes.statusCode, 403);
      assert.equal(lcRes.body.errorCode, 'VERIFICATION_REQUIRED');

      // 2. GFG problem without verification -> 403 VERIFICATION_REQUIRED
      Problem.findOne = () => ({
        select: async () => ({
          id: 102,
          link: 'https://www.geeksforgeeks.org/problems/key-pair5616/1',
          externalReferences: [],
        }),
      });
      const gfgRes = mockRes();
      await handler({ userId: 'u1', body: { problemId: 102 } }, gfgRes);
      assert.equal(gfgRes.statusCode, 403);
      assert.equal(gfgRes.body.errorCode, 'VERIFICATION_REQUIRED');

      // 3. Codeforces problem without verification -> 403 VERIFICATION_REQUIRED
      Problem.findOne = () => ({
        select: async () => ({
          id: 103,
          link: 'https://codeforces.com/problemset/problem/4/A',
          externalReferences: [],
        }),
      });
      const cfRes = mockRes();
      await handler({ userId: 'u1', body: { problemId: 103 } }, cfRes);
      assert.equal(cfRes.statusCode, 403);
      assert.equal(cfRes.body.errorCode, 'VERIFICATION_REQUIRED');

      // 4. Non-LC/GFG/CF problem (CodeStudio / HackerRank) -> 200 manual tick allowed
      Problem.findOne = () => ({
        select: async () => ({
          id: 300,
          link: 'https://www.naukri.com/code360/problems/sample',
          externalReferences: [],
        }),
      });
      const csRes = mockRes();
      await handler({ userId: 'u1', body: { problemId: 300 } }, csRes);
      assert.equal(csRes.statusCode, 200);
      assert.deepEqual(csRes.body, ['300']);
    } finally {
      User.findById = origUserFindById;
      User.findByIdAndUpdate = origUserUpdate;
      Problem.findOne = origProblemFindOne;
      UserProblemProgress.findOne = origProgressFindOne;
      UserProblemProgress.findOneAndUpdate = origProgressUpdate;
    }
  });

  it('verifies a Codeforces problem solved within the last 24 hours on demand', async () => {
    const origConnFind = CodingPlatformConnection.find;
    const origSyncLogCreate = PlatformSyncLog.create;
    const origProblemFindOne = Problem.findOne;
    const origProgressFindOne = UserProblemProgress.findOne;
    const origProgressFind = UserProblemProgress.find;
    const origProgressBulkWrite = UserProblemProgress.bulkWrite;
    const origEvidenceUpdateOne = ProblemVerificationEvidence.updateOne;
    const origEvidenceFind = ProblemVerificationEvidence.find;
    const origUserFindById = User.findById;
    const origUserUpdate = User.findByIdAndUpdate;

    try {
      recentSubmissionCache.clear();
      Problem.findOne = () => ({
        lean: async () => ({
          id: 401,
          link: 'https://codeforces.com/problemset/problem/4/A',
          externalReferences: [],
        }),
      });
      let calls = 0;
      UserProblemProgress.findOne = () => ({
        lean: async () => {
          calls += 1;
          return calls === 1
            ? null
            : {
                problemId: 401,
                verificationStatus: 'VERIFIED',
                leaderboardEligible: true,
                verifiedPlatforms: ['CODEFORCES'],
                verifiedAt: new Date(),
              };
        },
      });
      UserProblemProgress.find = () => ({ lean: async () => [] });
      UserProblemProgress.bulkWrite = async () => {};
      ProblemVerificationEvidence.updateOne = async () => {};
      ProblemVerificationEvidence.find = () => ({
        lean: async () => [
          { problemId: 401, platform: 'CODEFORCES', eligibilityStatus: 'ELIGIBLE', verifiedAt: new Date() },
        ],
      });
      User.findById = () => ({ select: () => ({ lean: async () => ({ solvedProblems: [] }) }) });
      User.findByIdAndUpdate = async () => {};
      PlatformSyncLog.create = async (d) => d;
      CodingPlatformConnection.find = async () => [
        {
          _id: 'conn-cf',
          userId: 'u1',
          platform: 'CODEFORCES',
          username: 'tourist_cf',
          ownershipStatus: 'VERIFIED',
          connectionStatus: 'ACTIVE',
          async save() {},
        },
      ];

      const cfService = new ExternalVerificationService({
        configLoader: async () => ({
          providers: { LEETCODE: false, GFG: false, CODEFORCES: true },
          syncCooldownSeconds: 60,
          submissionCacheTtlMs: 120000,
          submissionMaxAgeHours: 24,
          challengeTtlMs: 900000,
        }),
        adapters: {
          CODEFORCES: {
            validateUsername: (u) => u,
            fetchSolvedSubmissions: async () => ({
              platform: 'CODEFORCES',
              records: [
                {
                  platform: 'CODEFORCES',
                  externalSubmissionId: 'cf-sub-999',
                  externalProblemId: '4A',
                  problemSlug: '4-a',
                  solvedAt: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
                },
              ],
            }),
          },
        },
      });

      const res = await cfService.verifySingleProblem({ userId: 'u1', problemId: 401 });
      assert.equal(res.verified, true);
      assert.deepEqual(res.verifiedPlatforms, ['CODEFORCES']);
    } finally {
      CodingPlatformConnection.find = origConnFind;
      PlatformSyncLog.create = origSyncLogCreate;
      Problem.findOne = origProblemFindOne;
      UserProblemProgress.findOne = origProgressFindOne;
      UserProblemProgress.find = origProgressFind;
      UserProblemProgress.bulkWrite = origProgressBulkWrite;
      ProblemVerificationEvidence.updateOne = origEvidenceUpdateOne;
      ProblemVerificationEvidence.find = origEvidenceFind;
      User.findById = origUserFindById;
      User.findByIdAndUpdate = origUserUpdate;
    }
  });

  it('counts both manual and verified problems in leaderboard streaks while keeping score verified-only', () => {
    const now = new Date('2026-12-29T12:00:00Z');
    const users = [
      {
        _id: 'u-both',
        username: 'streak_master',
        solvedProblems: ['1', '2', '3'],
        // Problem 2 manually solved on Dec 27, problem 3 manually solved on Dec 28
        solvedHistory: [
          { problemId: '2', solvedAt: new Date('2026-12-27T09:00:00Z') },
          { problemId: '3', solvedAt: new Date('2026-12-28T09:00:00Z') },
        ],
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
    ];

    const verifiedDocs = [
      // Problem 1 verified on Dec 26, problem 4 verified on Dec 29
      {
        userId: 'u-both',
        problemId: 1,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2026-12-26T10:00:00Z'),
      },
      {
        userId: 'u-both',
        problemId: 4,
        leaderboardEligible: true,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date('2026-12-29T10:00:00Z'),
      },
    ];

    const processed = buildProcessedUsersFromVerifiedProgress(users, verifiedDocs, now);
    const entry = processed[0];

    // Leaderboard counts remain strictly verified-only (2), NOT 4
    assert.equal(entry.totalSolved, 2);
    assert.equal(entry.verifiedSolved, 2);
    // Streak spans all 4 consecutive days (Dec 26 verified + Dec 27-28 manual + Dec 29 verified)
    assert.equal(entry.maxStreak, 4);
  });

  it('merges manual solvedHistory and UserProblemProgress verified timestamps without same-day duplicates or unticked leaks', () => {
    const merged = mergeSolvedActivityHistory(
      [
        { problemId: '2', solvedAt: '2026-12-27T10:00:00.000Z' },
        { problemId: '1', solvedAt: '2026-12-28T11:00:00.000Z' },
      ],
      [
        // Same problem + same day should not duplicate
        {
          problemId: 1,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedAt: '2026-12-28T14:00:00.000Z',
        },
        // Verified problem missing from User.solvedHistory must appear
        {
          problemId: 3,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedAt: '2026-12-29T12:00:00.000Z',
        },
        // Unticked problem (NOT_SOLVED) must stay excluded even with stale completedAt
        {
          problemId: 4,
          personalCompletionStatus: 'NOT_SOLVED',
          verificationStatus: 'UNVERIFIED',
          leaderboardEligible: false,
          completedAt: '2026-12-25T12:00:00.000Z',
        },
      ]
    );

    assert.equal(merged.length, 3);
    const { maxStreak } = calculateStreaks(merged);
    assert.equal(maxStreak, 3); // Dec 27 (manual) -> Dec 28 (verified) -> Dec 29 (verified)
  });

  it('persists verified completion date into User.solvedHistory even when solvedProblems already contains the problemId', async () => {
    const origProgressFind = UserProblemProgress.find;
    const origProgressBulkWrite = UserProblemProgress.bulkWrite;
    const origEvidenceFind = ProblemVerificationEvidence.find;
    const origUserFindById = User.findById;
    const origUserUpdate = User.findByIdAndUpdate;

    const verifiedDate = new Date('2026-12-29T15:00:00Z');
    let pushedUpdate = null;

    try {
      UserProblemProgress.find = () => ({ lean: async () => [] });
      UserProblemProgress.bulkWrite = async () => {};
      ProblemVerificationEvidence.find = () => ({
        lean: async () => [
          {
            problemId: 42,
            platform: 'LEETCODE',
            eligibilityStatus: 'ELIGIBLE',
            verifiedAt: verifiedDate,
          },
        ],
      });
      User.findById = () => ({
        select: () => ({
          lean: async () => ({
            solvedProblems: ['42'], // Already ticked / migrated previously, but missing solvedHistory timestamp
            solvedHistory: [],
          }),
        }),
      });
      User.findByIdAndUpdate = async (_uid, updateDoc) => {
        pushedUpdate = updateDoc;
        return {};
      };

      await recalculateUserProblemEligibility('u1', [42]);
      assert.ok(pushedUpdate, 'Expected User.findByIdAndUpdate to record missing solvedHistory');
      assert.equal(pushedUpdate.$addToSet, undefined);
      assert.equal(pushedUpdate.$push.solvedHistory.$each.length, 1);
      assert.equal(pushedUpdate.$push.solvedHistory.$each[0].problemId, '42');
    } finally {
      UserProblemProgress.find = origProgressFind;
      UserProblemProgress.bulkWrite = origProgressBulkWrite;
      ProblemVerificationEvidence.find = origEvidenceFind;
      User.findById = origUserFindById;
      User.findByIdAndUpdate = origUserUpdate;
    }
  });
});
