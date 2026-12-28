const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const {
  createPlainToken,
  hashToken,
  signVisualizerPreviewToken,
  verifyVisualizerPreviewToken,
} = require('../utils/tokenSecurity');

describe('tokenSecurity utility', () => {
  test('createPlainToken generates a 64-character hexadecimal string', () => {
    const token = createPlainToken();
    assert.equal(typeof token, 'string');
    assert.equal(token.length, 64);
    assert.match(token, /^[0-9a-f]{64}$/);
  });

  test('createPlainToken produces unique values on successive calls', () => {
    const token1 = createPlainToken();
    const token2 = createPlainToken();
    assert.notEqual(token1, token2);
  });

  test('hashToken produces a 64-character sha256 hash', () => {
    const input = 'sample-plain-token';
    const hash = hashToken(input);
    assert.equal(typeof hash, 'string');
    assert.equal(hash.length, 64);
    assert.match(hash, /^[0-9a-f]{64}$/);
  });

  test('hashToken is deterministic for the same input', () => {
    const token = 'consistent-test-token-value';
    const hash1 = hashToken(token);
    const hash2 = hashToken(token);
    assert.equal(hash1, hash2);
  });

  test('hashToken produces different hashes for different inputs', () => {
    const hash1 = hashToken('tokenA');
    const hash2 = hashToken('tokenB');
    assert.notEqual(hash1, hash2);
  });

  test('signVisualizerPreviewToken issues slug-scoped preview tokens and rejects wrong slugs or session tokens', () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-preview-secret';

    try {
      const previewToken = signVisualizerPreviewToken({
        userId: 'admin-123',
        slug: 'binary-search',
        tokenVersion: 2,
      });

      const verified = verifyVisualizerPreviewToken(previewToken, 'binary-search');
      assert.ok(verified);
      assert.equal(verified.viewerId, 'admin-123');
      assert.equal(verified.slug, 'binary-search');
      assert.equal(verified.tokenVersion, 2);

      // Must reject mismatching visualizer slugs
      assert.equal(verifyVisualizerPreviewToken(previewToken, 'quick-sort'), null);

      // Must reject full session tokens passed as preview tokens
      const sessionToken = jwt.sign({ userId: 'admin-123', tokenVersion: 2 }, process.env.JWT_SECRET);
      assert.equal(verifyVisualizerPreviewToken(sessionToken, 'binary-search'), null);
    } finally {
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });
});
