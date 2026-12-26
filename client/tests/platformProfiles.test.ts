import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  CODING_PLATFORMS,
  buildPlatformProfileUrl,
  createEmptyPlatformProfiles,
  normalizeStoredPlatformProfiles,
  resolveProblemPlatformInfo,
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

  test('resolves real platform names for current and future problem URLs', () => {
    assert.equal(
      resolveProblemPlatformInfo('https://leetcode.com/problems/two-sum/').name,
      'LeetCode'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.geeksforgeeks.org/problems/key-pair5616/1').name,
      'GeeksforGeeks'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://practice.geeksforgeeks.org/problems/kadanes-algorithm/0').name,
      'GeeksforGeeks'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://codeforces.com/problemset/problem/4/A').name,
      'Codeforces'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.naukri.com/code360/problems/two-sum_839653').name,
      'Code360'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.codingninjas.com/studio/problems/two-sum').name,
      'CodeStudio'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.interviewbit.com/problems/pick-from-both-sides/').name,
      'InterviewBit'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.spoj.com/problems/TEST/').name,
      'SPOJ'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://cses.fi/problemset/task/1068').name,
      'CSES'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://takeuforward.org/data-structure/two-sum/').name,
      'takeUforward'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://www.codechef.com/problems/FLOW001').name,
      'CodeChef'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://atcoder.jp/contests/abc300/tasks/abc300_a').name,
      'AtCoder'
    );
    assert.equal(
      resolveProblemPlatformInfo('https://judge.future-platform.io/problems/123').name,
      'Future Platform'
    );
    assert.equal(
      resolveProblemPlatformInfo('', [{ platform: 'CODEFORCES', verifiedMapping: true }]).name,
      'Codeforces'
    );
  });
});
