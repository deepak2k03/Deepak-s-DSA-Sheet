const { describe, it } = require('node:test');
const assert = require('node:assert');
const { requireExternalApiKey } = require('../middleware/externalApiKey');
const { createStatsCorsOptions } = require('../utils/corsConfig');

describe('externalApiKey middleware and CareerQuant CORS policy', () => {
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

  const makeReq = (apiKeyHeader) => ({
    header: (name) => (name.toLowerCase() === 'x-api-key' ? apiKeyHeader : undefined),
  });

  it('fails closed with 503 when no API key is configured on the server', () => {
    const prevCq = process.env.CAREERQUANT_API_KEY;
    const prevExt = process.env.EXTERNAL_API_KEY;
    delete process.env.CAREERQUANT_API_KEY;
    delete process.env.EXTERNAL_API_KEY;

    try {
      const res = mockRes();
      let nextCalled = false;
      requireExternalApiKey(makeReq('any-key'), res, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, false);
      assert.strictEqual(res.statusCode, 503);
    } finally {
      if (prevCq !== undefined) process.env.CAREERQUANT_API_KEY = prevCq;
      if (prevExt !== undefined) process.env.EXTERNAL_API_KEY = prevExt;
    }
  });

  it('rejects missing header with 401 and wrong key with 403', () => {
    const prevCq = process.env.CAREERQUANT_API_KEY;
    process.env.CAREERQUANT_API_KEY = 'secret-test-key-123';

    try {
      const resMissing = mockRes();
      let called = false;
      requireExternalApiKey(makeReq(undefined), resMissing, () => {
        called = true;
      });
      assert.strictEqual(called, false);
      assert.strictEqual(resMissing.statusCode, 401);

      const resWrong = mockRes();
      requireExternalApiKey(makeReq('wrong-test-key-123!'), resWrong, () => {
        called = true;
      });
      assert.strictEqual(called, false);
      assert.strictEqual(resWrong.statusCode, 403);
    } finally {
      if (prevCq !== undefined) process.env.CAREERQUANT_API_KEY = prevCq;
      else delete process.env.CAREERQUANT_API_KEY;
    }
  });

  it('allows request when x-api-key matches CAREERQUANT_API_KEY', () => {
    const prevCq = process.env.CAREERQUANT_API_KEY;
    process.env.CAREERQUANT_API_KEY = 'secret-test-key-123';

    try {
      const res = mockRes();
      let nextCalled = false;
      requireExternalApiKey(makeReq('secret-test-key-123'), res, () => {
        nextCalled = true;
      });
      assert.strictEqual(nextCalled, true);
    } finally {
      if (prevCq !== undefined) process.env.CAREERQUANT_API_KEY = prevCq;
      else delete process.env.CAREERQUANT_API_KEY;
    }
  });

  it('allows careerquant.in and server-to-server calls while blocking unrelated origins', () => {
    const corsOpts = createStatsCorsOptions();

    const checkOrigin = (origin) =>
      new Promise((resolve, reject) => {
        corsOpts.origin(origin, (err, allowed) => {
          if (err) reject(err);
          else resolve(allowed);
        });
      });

    return Promise.all([
      checkOrigin(undefined).then((v) => assert.strictEqual(v, true)),
      checkOrigin('https://careerquant.in').then((v) => assert.strictEqual(v, true)),
      checkOrigin('https://www.careerquant.in').then((v) => assert.strictEqual(v, true)),
      checkOrigin('https://evil-site.example.com').then((v) => assert.strictEqual(v, false)),
    ]);
  });
});
