import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  CODING_PLATFORMS,
  buildPlatformProfileUrl,
  createEmptyPlatformProfiles,
  normalizeStoredPlatformProfiles,
  stripPlatformUrlPrefix,
  validatePlatformUsername,
} from '../src/utils/platformProfiles.ts';

describe('client coding platform profile helpers', () => {
  test('includes all 10 supported coding platforms with expected prefixes', () => {
    const keys = CODING_PLATFORMS.map((p) => p.key);
    assert.deepEqual(keys, [
      'leetcode',
      'codestudio',
      'geeksforgeeks',
      'interviewbit',
      'codechef',
      'codeforces',
      'hackerrank',
      'hackerearth',
      'atcoder',
      'algomaster',
    ]);
  });

  test('strips full profile URLs, @ prefix on HackerEarth, and trailing slashes', () => {
    assert.equal(
      stripPlatformUrlPrefix('leetcode', 'https://leetcode.com/u/deepak2k03/'),
      'deepak2k03'
    );
    assert.equal(
      stripPlatformUrlPrefix('codestudio', 'https://www.naukri.com/code360/profile/deepak2k03'),
      'deepak2k03'
    );
    assert.equal(
      stripPlatformUrlPrefix('hackerearth', 'https://www.hackerearth.com/@deepak2k03/'),
      'deepak2k03'
    );
    assert.equal(stripPlatformUrlPrefix('hackerearth', '@deepak2k03'), 'deepak2k03');
    assert.equal(
      stripPlatformUrlPrefix('codeforces', 'https://codeforces.com/profile/deepak.2k03?tab=submissions'),
      'deepak.2k03'
    );
  });

  test('validates handles and builds clean external profile URLs', () => {
    assert.deepEqual(validatePlatformUsername('interviewbit', 'deepak-singh_710_251'), {
      valid: true,
      handle: 'deepak-singh_710_251',
    });
    assert.deepEqual(validatePlatformUsername('algomaster', '   '), {
      valid: true,
      handle: '',
    });

    const invalid = validatePlatformUsername('leetcode', 'invalid handle!');
    assert.equal(invalid.valid, false);
    assert.ok(invalid.msg);

    assert.equal(
      buildPlatformProfileUrl('hackerearth', 'deepak2k03'),
      'https://www.hackerearth.com/@deepak2k03'
    );
    assert.equal(buildPlatformProfileUrl('atcoder', ''), null);
  });

  test('normalizes stored partial objects safely into full 10-platform shape', () => {
    const empty = createEmptyPlatformProfiles();
    assert.equal(empty.leetcode, '');
    assert.equal(Object.keys(empty).length, 10);

    const normalized = normalizeStoredPlatformProfiles({
      leetcode: ' deepak2k03 ',
      codeforces: 'deepak.2k03',
    });
    assert.equal(normalized.leetcode, 'deepak2k03');
    assert.equal(normalized.codeforces, 'deepak.2k03');
    assert.equal(normalized.algomaster, '');
  });
});
