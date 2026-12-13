const { describe, it } = require('node:test');
const assert = require('node:assert');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const {
  validateUsername,
  sanitizeUsernameSeed,
  generateUniqueUsername,
} = require('../utils/username');
const { planUsernameMigrations } = require('../scripts/migrateUsernames');

describe('username utilities and auth routes', () => {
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

  it('validates handles, sanitizes display names, and generates unique handles', async () => {
    assert.strictEqual(validateUsername('ankit dubey').valid, false);
    assert.strictEqual(validateUsername('admin').valid, false);
    assert.strictEqual(validateUsername('John_Doe-1').valid, true);

    assert.strictEqual(sanitizeUsernameSeed('Ankit Dubey'), 'ankit_dubey');
    assert.strictEqual(sanitizeUsernameSeed('  !!a  '), 'a_user');
    assert.strictEqual(sanitizeUsernameSeed('___'), 'learner');
    assert.strictEqual(sanitizeUsernameSeed('admin'), 'admin_1');

    const originalFindOne = User.findOne;
    let calls = 0;
    User.findOne = () => ({
      select: () => ({
        lean: async () => {
          calls += 1;
          return calls === 1 ? { _id: '1', username: 'ankit_dubey' } : null;
        },
      }),
    });

    try {
      const handle = await generateUniqueUsername(User, 'Ankit Dubey');
      assert.strictEqual(handle, 'ankit_dubey_2');
    } finally {
      User.findOne = originalFindOne;
    }
  });

  it('rejects invalid and duplicate usernames on POST /signup', async () => {
    const handler = findRouteHandler('/signup', 'post');

    const resInvalid = mockRes();
    await handler({ body: { username: 'bad name', email: 'a@b.com', password: 'password123' } }, resInvalid);
    assert.strictEqual(resInvalid.statusCode, 400);

    const originalFindOne = User.findOne;
    let lookupCount = 0;
    User.findOne = () => {
      lookupCount += 1;
      if (lookupCount === 1) {
        return Promise.resolve(null); // email lookup
      }
      return {
        select: () => ({
          lean: async () => ({ _id: 'u1', username: 'johndoe' }),
        }),
      };
    };

    try {
      const resTaken = mockRes();
      await handler({ body: { username: 'JohnDoe', email: 'new@b.com', password: 'password123' } }, resTaken);
      assert.strictEqual(resTaken.statusCode, 409);
      assert.strictEqual(resTaken.body.msg, 'Username is already taken.');
    } finally {
      User.findOne = originalFindOne;
    }
  });

  it('checks availability on GET /username-available', async () => {
    const handler = findRouteHandler('/username-available', 'get');

    const resBad = mockRes();
    await handler({ query: { username: 'no space' }, header: () => '' }, resBad);
    assert.strictEqual(resBad.statusCode, 200);
    assert.strictEqual(resBad.body.available, false);
    assert.strictEqual(resBad.body.valid, false);

    const originalFindOne = User.findOne;
    User.findOne = () => ({
      select: () => ({
        lean: async () => null,
      }),
    });

    try {
      const resFree = mockRes();
      await handler({ query: { username: 'clean_handle' }, header: () => '' }, resFree);
      assert.strictEqual(resFree.statusCode, 200);
      assert.strictEqual(resFree.body.available, true);
      assert.strictEqual(resFree.body.username, 'clean_handle');
    } finally {
      User.findOne = originalFindOne;
    }
  });

  it('updates handle on PATCH /username and rejects taken handles', async () => {
    const handler = findRouteHandler('/username', 'patch');

    const originalFindById = User.findById;
    const originalFindOne = User.findOne;
    const originalAuditCreate = AuditLog.create;

    let saved = false;
    const mockUserDoc = {
      _id: 'user-1',
      id: 'user-1',
      username: 'Old Name',
      usernameLower: undefined,
      email: 'u@example.com',
      isActive: true,
      role: 'user',
      solvedProblems: [],
      solvedHistory: [],
      save: async () => {
        saved = true;
      },
    };

    User.findById = () => ({
      select: async () => mockUserDoc,
    });
    User.findOne = () => ({
      select: () => ({
        lean: async () => null,
      }),
    });
    AuditLog.create = async () => ({});

    try {
      const res = mockRes();
      await handler({ userId: 'user-1', body: { username: 'new_handle' }, headers: {} }, res);
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(saved, true);
      assert.strictEqual(res.body.user.username, 'new_handle');
      assert.strictEqual(mockUserDoc.usernameLower, 'new_handle');
    } finally {
      User.findById = originalFindById;
      User.findOne = originalFindOne;
      AuditLog.create = originalAuditCreate;
    }
  });

  it('plans collision-free idempotent username migrations oldest-first', () => {
    const users = [
      { _id: '1', username: 'Anshika', email: 'a@test.com' },
      { _id: '2', username: 'ankit dubey', email: 'b@test.com' },
      { _id: '3', username: 'Ankit Dubey', email: 'c@test.com' },
      { _id: '4', username: 'admin', email: 'd@test.com' },
    ];

    const plan = planUsernameMigrations(users);
    assert.strictEqual(plan.length, 4);
    assert.deepStrictEqual(
      plan.map((p) => p.nextUsername),
      ['Anshika', 'ankit_dubey', 'ankit_dubey_2', 'admin_1']
    );
    assert.strictEqual(plan[1].nextDisplayName, 'ankit dubey');
    assert.strictEqual(plan[0].nextDisplayName, '');
  });
});
