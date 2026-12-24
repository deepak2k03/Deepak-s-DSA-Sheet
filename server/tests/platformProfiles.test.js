const { describe, it } = require('node:test');
const assert = require('node:assert');
const User = require('../models/User');
const Problem = require('../models/Problem');
const Topic = require('../models/Topic');
const AuditLog = require('../models/AuditLog');
const {
  PLATFORM_KEYS,
  normalizePlatformHandle,
  normalizeStoredPlatformProfiles,
  extractPlatformProfileUpdates,
} = require('../utils/platformProfiles');

describe('coding platform profile utilities and auth routes', () => {
  const authRouter = require('../routes/auth');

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
    send(data) {
      this.body = data;
      return this;
    },
  });

  const findRouteHandler = (path, method) => {
    const layer = authRouter.stack.find(
      (l) => l.route && l.route.path === path && l.route.methods[method]
    );
    assert.ok(layer, `Route ${method.toUpperCase()} ${path} must exist`);
    return layer.route.stack[layer.route.stack.length - 1].handle;
  };

  it('normalizes pasted platform URLs and validates handles', () => {
    assert.strictEqual(PLATFORM_KEYS.length, 10);
    assert.strictEqual(
      normalizePlatformHandle('leetcode', 'https://leetcode.com/u/deepak2k03/'),
      'deepak2k03'
    );
    assert.strictEqual(
      normalizePlatformHandle('hackerearth', 'https://www.hackerearth.com/@deepak2k03'),
      'deepak2k03'
    );
    assert.strictEqual(
      normalizePlatformHandle('interviewbit', 'deepak-singh_710_251'),
      'deepak-singh_710_251'
    );
    assert.strictEqual(normalizePlatformHandle('codeforces', '   '), '');

    assert.throws(() => normalizePlatformHandle('leetcode', 'invalid handle!'));
    assert.throws(() => normalizePlatformHandle('unknown', 'test'));
  });

  it('extracts single-platform and bulk updates cleanly', () => {
    assert.deepStrictEqual(
      extractPlatformProfileUpdates({ platform: 'LeetCode', username: 'https://leetcode.com/u/alice/' }),
      { leetcode: 'alice' }
    );
    assert.deepStrictEqual(
      extractPlatformProfileUpdates({
        platformProfiles: {
          codechef: 'alice_cc',
          atcoder: '',
        },
      }),
      { codechef: 'alice_cc', atcoder: '' }
    );

    const defaults = normalizeStoredPlatformProfiles({ leetcode: ' alice ' });
    assert.strictEqual(defaults.leetcode, 'alice');
    assert.strictEqual(defaults.algomaster, '');
  });

  it('updates and removes a platform handle on PATCH /platform-profiles', async () => {
    const handler = findRouteHandler('/platform-profiles', 'patch');

    const fakeUser = {
      _id: 'u1',
      id: 'u1',
      username: 'deepak2k03',
      displayName: 'Deepak',
      email: 'deepak@example.com',
      isActive: true,
      platformProfiles: normalizeStoredPlatformProfiles({ leetcode: 'old_handle' }),
      markModifiedCalls: [],
      saved: 0,
      markModified(field) {
        this.markModifiedCalls.push(field);
      },
      async save() {
        this.saved += 1;
      },
    };

    const originalFindById = User.findById;
    const originalAuditCreate = AuditLog.create;
    User.findById = () => ({
      select: async () => fakeUser,
    });
    AuditLog.create = async () => ({});

    try {
      const resUpdate = mockRes();
      await handler(
        {
          userId: 'u1',
          body: { platform: 'codeforces', username: 'https://codeforces.com/profile/deepak.2k03' },
          headers: {},
        },
        resUpdate
      );

      assert.strictEqual(resUpdate.statusCode, 200);
      assert.strictEqual(resUpdate.body.platformProfiles.leetcode, 'old_handle');
      assert.strictEqual(resUpdate.body.platformProfiles.codeforces, 'deepak.2k03');
      assert.strictEqual(fakeUser.saved, 1);

      const resDelete = mockRes();
      await handler(
        {
          userId: 'u1',
          body: { platform: 'leetcode', username: '' },
          headers: {},
        },
        resDelete
      );

      assert.strictEqual(resDelete.statusCode, 200);
      assert.strictEqual(resDelete.body.platformProfiles.leetcode, '');
      assert.strictEqual(resDelete.body.platformProfiles.codeforces, 'deepak.2k03');

      const resInvalid = mockRes();
      await handler(
        {
          userId: 'u1',
          body: { platform: 'leetcode', username: 'bad handle!' },
          headers: {},
        },
        resInvalid
      );
      assert.strictEqual(resInvalid.statusCode, 400);
    } finally {
      User.findById = originalFindById;
      AuditLog.create = originalAuditCreate;
    }
  });

  it('includes normalized platformProfiles in GET /profile/:username', async () => {
    const handler = findRouteHandler('/profile/:username', 'get');

    const originalUserFindOne = User.findOne;
    const originalTopicFind = Topic.find;
    const originalProblemFind = Problem.find;

    User.findOne = () => ({
      select: () => ({
        lean: async () => ({
          username: 'deepak2k03',
          displayName: 'Deepak',
          platformProfiles: { leetcode: 'deepak2k03', hackerearth: 'deepak2k03' },
          solvedProblems: [],
          solvedHistory: [],
          createdAt: new Date('2025-01-01T00:00:00Z'),
          role: 'user',
        }),
      }),
    });
    Topic.find = () => ({
      select: () => ({
        sort: () => ({
          lean: async () => [],
        }),
      }),
    });
    Problem.find = () => ({
      select: () => ({
        lean: async () => [],
      }),
    });

    try {
      const res = mockRes();
      await handler({ params: { username: 'deepak2k03' } }, res);
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.user.platformProfiles.leetcode, 'deepak2k03');
      assert.strictEqual(res.body.user.platformProfiles.hackerearth, 'deepak2k03');
      assert.strictEqual(res.body.user.platformProfiles.atcoder, '');
    } finally {
      User.findOne = originalUserFindOne;
      Topic.find = originalTopicFind;
      Problem.find = originalProblemFind;
    }
  });
});
