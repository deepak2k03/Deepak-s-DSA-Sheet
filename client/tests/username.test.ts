import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateUsernameHandle } from '../src/utils/username.ts';

describe('client username handle validation', () => {
  test('accepts valid handles with letters, digits, underscores, and hyphens', () => {
    const res1 = validateUsernameHandle('Anshika_01');
    assert.equal(res1.valid, true);
    assert.equal(res1.username, 'Anshika_01');

    const res2 = validateUsernameHandle('  rahul-dev  ');
    assert.equal(res2.valid, true);
    assert.equal(res2.username, 'rahul-dev');
  });

  test('rejects short, long, spaced, or symbol handles', () => {
    assert.equal(validateUsernameHandle('').valid, false);
    assert.equal(validateUsernameHandle('ab').valid, false);
    assert.equal(validateUsernameHandle('a'.repeat(25)).valid, false);
    assert.equal(validateUsernameHandle('ankit dubey').valid, false);
    assert.equal(validateUsernameHandle('_leading').valid, false);
    assert.equal(validateUsernameHandle('user@name').valid, false);
  });

  test('rejects reserved route names case-insensitively', () => {
    assert.equal(validateUsernameHandle('admin').valid, false);
    assert.equal(validateUsernameHandle('Leaderboard').valid, false);
    assert.equal(validateUsernameHandle('API').valid, false);
  });
});
