const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeLeetCodeProblemUrl,
  normalizeGfgProblemUrl,
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
} = require('../utils/externalProblemMapper');
const { planExternalReferencePopulation } = require('../scripts/populateExternalReferences');
const { planUserProgressMigration } = require('../scripts/migrateUserProgress');

describe('externalProblemMapper & migration planners', () => {
  it('normalizes LeetCode URLs with trailing paths, query strings, and fragments', () => {
    const res1 = normalizeLeetCodeProblemUrl('https://leetcode.com/problems/two-sum/description/?envType=daily');
    assert.equal(res1.platform, 'LEETCODE');
    assert.equal(res1.slug, 'two-sum');

    const res2 = normalizeLeetCodeProblemUrl('https://www.leetcode.com/problems/3sum/solutions/#top');
    assert.equal(res2.slug, '3sum');

    // Non-problem paths must return null instead of guessing
    assert.equal(normalizeLeetCodeProblemUrl('https://leetcode.com/contest/weekly-contest-400/'), null);
  });

  it('normalizes GFG practice judge URLs including /1 and /0 suffixes while rejecting article URLs', () => {
    const res1 = normalizeGfgProblemUrl('https://www.geeksforgeeks.org/problems/kadanes-algorithm-1587115620/1?itm_source=gfg');
    assert.equal(res1.platform, 'GFG');
    assert.equal(res1.slug, 'kadanes-algorithm-1587115620');

    const res2 = normalizeGfgProblemUrl('https://practice.geeksforgeeks.org/problems/key-pair5616/0');
    assert.equal(res2.slug, 'key-pair5616');

    // Tutorial article without /problems/ is ambiguous/unmapped
    assert.equal(normalizeGfgProblemUrl('https://www.geeksforgeeks.org/kadanes-algorithm/'), null);
  });

  it('deduplicates and sanitizes explicit externalReferences arrays cleanly', () => {
    const sanitized = sanitizeExternalReferences([
      { platform: 'leetcode', slug: 'Two-Sum' },
      { platform: 'LEETCODE', slug: 'two-sum' },
      { platform: 'GFG', sourceUrl: 'https://www.geeksforgeeks.org/problems/key-pair5616/1' },
      { platform: 'CODEFORCES', slug: 'ignored' },
    ]);

    assert.equal(sanitized.length, 2);
    assert.equal(sanitized[0].slug, 'two-sum');
    assert.equal(sanitized[1].platform, 'GFG');
    assert.equal(sanitized[1].slug, 'key-pair5616');
  });

  it('plans external reference migrations and preserves unmapped problems safely', () => {
    const { updates, unmapped } = planExternalReferencePopulation([
      {
        _id: 'p1',
        id: 1,
        title: 'Two Sum',
        link: 'https://leetcode.com/problems/two-sum/description/',
        externalReferences: [],
      },
      {
        _id: 'p2',
        id: 2,
        title: 'Article Only',
        link: 'https://www.geeksforgeeks.org/array-data-structure/',
        externalReferences: [],
      },
    ]);

    assert.equal(updates.length, 1);
    assert.equal(updates[0].problemId, 1);
    assert.equal(updates[0].externalReferences[0].slug, 'two-sum');
    assert.equal(unmapped.length, 1);
    assert.equal(unmapped[0].id, 2);
  });

  it('plans legacy user progress migration as SELF_REPORTED without erasing history', () => {
    const { progressOps, connectionOps } = planUserProgressMigration([
      {
        _id: 'u1',
        solvedProblems: ['1', '2'],
        solvedHistory: [{ problemId: '1', solvedAt: '2026-01-10T00:00:00Z' }],
        platformProfiles: { leetcode: 'alice_lc', geeksforgeeks: '' },
      },
    ]);

    assert.equal(progressOps.length, 2);
    assert.equal(connectionOps.length, 1);
    assert.equal(connectionOps[0].platform, 'LEETCODE');
    assert.equal(connectionOps[0].usernameLower, 'alice_lc');
  });
});
