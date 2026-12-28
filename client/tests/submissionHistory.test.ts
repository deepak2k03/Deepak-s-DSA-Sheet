import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RECENT_SUBMISSIONS_PAGE_SIZE,
  formatSubmissionExactTime,
  formatSubmissionPlatformName,
  formatSubmissionRelativeTime,
  formatSubmissionVerificationLabel,
  getVisibleSubmissionPages,
} from '../src/utils/submissionHistory.ts';

describe('client submission history helpers', () => {
  test('uses 10 submissions per page as default page size', () => {
    assert.equal(RECENT_SUBMISSIONS_PAGE_SIZE, 10);
  });

  test('formats platform display names and verification labels cleanly', () => {
    assert.equal(formatSubmissionPlatformName('LEETCODE'), 'LeetCode');
    assert.equal(formatSubmissionPlatformName('GFG'), 'GeeksforGeeks');
    assert.equal(formatSubmissionPlatformName('CODEFORCES'), 'Codeforces');
    assert.equal(formatSubmissionPlatformName('MANUAL'), 'Manual');

    assert.equal(
      formatSubmissionVerificationLabel({
        verified: true,
        verifiedPlatforms: ['LEETCODE'],
        source: 'LEETCODE',
      }),
      'Verified · LeetCode'
    );
    assert.equal(
      formatSubmissionVerificationLabel({
        verified: true,
        verifiedPlatforms: ['LEETCODE', 'GFG'],
        source: 'LEETCODE',
      }),
      'Verified · LeetCode & GeeksforGeeks'
    );
    assert.equal(
      formatSubmissionVerificationLabel({
        verified: false,
        verifiedPlatforms: [],
        source: 'MANUAL',
      }),
      'Manual'
    );
  });

  test('formats relative and exact timestamps across time windows', () => {
    const now = new Date('2026-12-28T14:00:00.000Z').getTime();

    assert.equal(formatSubmissionRelativeTime(null, now), 'Recorded');
    assert.equal(formatSubmissionRelativeTime('invalid-date', now), 'Recorded');
    assert.equal(formatSubmissionRelativeTime('2026-12-28T13:59:35.000Z', now), 'Just now');
    assert.equal(formatSubmissionRelativeTime('2026-12-28T13:45:00.000Z', now), '15m ago');
    assert.equal(formatSubmissionRelativeTime('2026-12-28T10:00:00.000Z', now), '4h ago');
    assert.equal(formatSubmissionRelativeTime('2026-12-25T14:00:00.000Z', now), '3d ago');

    const older = formatSubmissionRelativeTime('2026-11-10T10:00:00.000Z', now);
    assert.ok(older.includes('Nov'));
    assert.ok(older.includes('2026'));

    const exact = formatSubmissionExactTime('2026-12-28T14:00:00.000Z');
    assert.ok(exact.includes('2026'));
  });

  test('computes compact pagination button tokens with ellipses for large page counts', () => {
    assert.deepEqual(getVisibleSubmissionPages(1, 1), [1]);
    assert.deepEqual(getVisibleSubmissionPages(2, 4), [1, 2, 3, 4]);
    assert.deepEqual(getVisibleSubmissionPages(1, 10), [1, 2, 'ellipsis-right', 10]);
    assert.deepEqual(getVisibleSubmissionPages(5, 10), [
      1,
      'ellipsis-left',
      4,
      5,
      6,
      'ellipsis-right',
      10,
    ]);
    assert.deepEqual(getVisibleSubmissionPages(10, 10), [1, 'ellipsis-left', 9, 10]);
  });
});
