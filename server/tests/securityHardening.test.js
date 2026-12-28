const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Problem = require('../models/Problem');
const POTD = require('../models/POTD');
const Visualizer = require('../models/Visualizer');
const auth = require('../middleware/auth');
const { createGlobalCorsOptions } = require('../utils/corsConfig');
const { extractClientIp } = require('../utils/rateLimiter');
const { signVisualizerPreviewToken } = require('../utils/tokenSecurity');

const createMockRes = () => ({
  statusCode: 200,
  body: null,
  headers: {},
  setHeader(k, v) {
    this.headers[k.toLowerCase()] = v;
  },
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

describe('security, concurrency, and input hardening', () => {
  it('enforces global CORS origin allowlists in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevOrigins = process.env.CORS_ALLOWED_ORIGINS;
    process.env.NODE_ENV = 'production';
    delete process.env.CORS_ALLOWED_ORIGINS;

    try {
      const opts = createGlobalCorsOptions();
      assert.equal(typeof opts.origin, 'function');

      opts.origin('https://dsa.careerquant.in', (err, allowed) => {
        assert.equal(err, null);
        assert.equal(allowed, true);
      });

      opts.origin('https://malicious-phish.example', (err, allowed) => {
        assert.equal(err, null);
        assert.equal(allowed, false);
      });
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevOrigins === undefined) delete process.env.CORS_ALLOWED_ORIGINS;
      else process.env.CORS_ALLOWED_ORIGINS = prevOrigins;
    }
  });

  it('extracts client IP safely from Express req.ip or forwarded headers', () => {
    assert.equal(extractClientIp({ ip: '203.0.113.5' }), '203.0.113.5');
    assert.equal(
      extractClientIp({ headers: { 'x-forwarded-for': '198.51.100.1, 10.0.0.1' } }),
      '198.51.100.1'
    );
    assert.equal(extractClientIp({}), 'unknown');
  });

  it('rejects visualizer preview tokens on general auth middleware', async () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-auth-secret';

    try {
      const previewToken = signVisualizerPreviewToken({
        userId: 'admin-1',
        slug: 'draft-algo',
      });
      const req = { header: (name) => (name.toLowerCase() === 'authorization' ? `Bearer ${previewToken}` : undefined) };
      const res = createMockRes();
      let calledNext = false;

      await auth(req, res, () => {
        calledNext = true;
      });

      assert.equal(calledNext, false);
      assert.equal(res.statusCode, 401);
      assert.equal(res.body.msg, 'Invalid token payload');
    } finally {
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });

  it('rejects raw session JWT in query string for draft visualizers while allowing scoped previewToken', async () => {
    const visualizersRouter = require('../routes/visualizers');
    const renderLayer = visualizersRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/render/:slug' && layer.route.methods.get
    );
    assert.ok(renderLayer);
    const handler = renderLayer.route.stack[0].handle;

    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-vis-secret';
    const origVisFindOne = Visualizer.findOne;
    const origUserFindById = User.findById;

    try {
      Visualizer.findOne = async () => ({
        _id: 'vis-1',
        name: 'Draft Algo',
        slug: 'draft-algo',
        status: 'unavailable',
        storageType: 'local',
        isDeleted: false,
      });
      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: 'admin-1', role: 'admin', isActive: true, tokenVersion: 0 }),
        }),
      });

      // Raw admin session JWT in ?token= must be denied (403)
      const sessionJwt = jwt.sign({ userId: 'admin-1', tokenVersion: 0 }, process.env.JWT_SECRET);
      const blockedRes = createMockRes();
      await handler(
        {
          params: { slug: 'draft-algo' },
          query: { token: sessionJwt },
          header: () => undefined,
        },
        blockedRes
      );
      assert.equal(blockedRes.statusCode, 403);

      // Scoped previewToken matching slug succeeds (200)
      const previewToken = signVisualizerPreviewToken({
        userId: 'admin-1',
        slug: 'draft-algo',
        tokenVersion: 0,
      });
      const allowedRes = createMockRes();
      await handler(
        {
          params: { slug: 'draft-algo' },
          query: { previewToken },
          header: () => undefined,
        },
        allowedRes
      );
      assert.equal(allowedRes.statusCode, 200);
      assert.ok(String(allowedRes.headers['content-security-policy']).includes("base-uri 'none'"));
    } finally {
      Visualizer.findOne = origVisFindOne;
      User.findById = origUserFindById;
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });

  it('escapes regex special characters on public visualizer search without throwing 500', async () => {
    const visualizersRouter = require('../routes/visualizers');
    const listLayer = visualizersRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/' && layer.route.methods.get
    );
    assert.ok(listLayer);

    const origVisFind = Visualizer.find;
    let capturedFilter = null;
    try {
      Visualizer.find = (filter) => {
        capturedFilter = filter;
        return {
          sort: () => ({
            lean: async () => [],
          }),
        };
      };
      const res = createMockRes();
      await listLayer.route.stack[0].handle({ query: { search: '[unclosed(regex*' } }, res);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(res.body, []);
      assert.ok(capturedFilter.$or);
    } finally {
      Visualizer.find = origVisFind;
    }
  });

  it('rejects non-numeric problem IDs with 400 on GET /api/problems/single/:id and handles POTD race recovery', async () => {
    const problemsRouter = require('../routes/problems');
    const singleLayer = problemsRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/single/:id' && layer.route.methods.get
    );
    const badRes = createMockRes();
    await singleLayer.route.stack[0].handle({ params: { id: 'not-a-number' } }, badRes);
    assert.equal(badRes.statusCode, 400);

    const potdLayer = problemsRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/potd' && layer.route.methods.get
    );
    const origPotdFindOne = POTD.findOne;
    const origProblemCount = Problem.countDocuments;
    const origProblemFindOne = Problem.findOne;
    const origPotdSave = POTD.prototype.save;

    try {
      let findCount = 0;
      POTD.findOne = () => ({
        populate: async () => {
          findCount += 1;
          if (findCount === 1) return null;
          return {
            date: new Date().toISOString().split('T')[0],
            problem: {
              toObject: () => ({ id: 1, title: 'Two Sum', difficulty: 'Easy', topic: 'arrays', link: 'https://leetcode.com' }),
            },
          };
        },
      });
      Problem.countDocuments = async () => 1;
      Problem.findOne = () => ({ skip: async () => ({ _id: 'p1', id: 1 }) });
      POTD.prototype.save = async () => {
        const dup = new Error('Duplicate POTD date');
        dup.code = 11000;
        throw dup;
      };

      const potdRes = createMockRes();
      await potdLayer.route.stack[0].handle({}, potdRes);
      assert.equal(potdRes.statusCode, 200);
      assert.equal(potdRes.body.title, 'Two Sum');
    } finally {
      POTD.findOne = origPotdFindOne;
      Problem.countDocuments = origProblemCount;
      Problem.findOne = origProblemFindOne;
      POTD.prototype.save = origPotdSave;
    }
  });

  it('rejects javascript: URLs on admin problem creation with 400', async () => {
    const adminRouter = require('../routes/admin');
    const createProblemLayer = adminRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/problems' && layer.route.methods.post
    );
    assert.ok(createProblemLayer);
    const handler = createProblemLayer.route.stack[createProblemLayer.route.stack.length - 1].handle;

    const res = createMockRes();
    await handler(
      {
        body: {
          title: 'XSS Link Problem',
          link: 'javascript:alert(1)',
          topic: 'arrays',
        },
      },
      res
    );
    assert.equal(res.statusCode, 400);
    assert.ok(res.body.msg.includes('http:// or https://'));
  });
});
