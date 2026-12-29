import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getCanonicalTopicSlug } from '../src/utils/topics.ts';
import {
  calculateProgressStats,
  filterTopicEntries,
  getTopicShortDescription,
  resolveTopicCompletionStatus,
} from '../src/utils/topicMeta.ts';

describe('client topics utility', () => {
  test('handles empty and nullish topic inputs', () => {
    assert.equal(getCanonicalTopicSlug(''), '');
    assert.equal(getCanonicalTopicSlug(null as unknown as string), '');
    assert.equal(getCanonicalTopicSlug(undefined as unknown as string), '');
  });

  test('correctly normalizes canonical aliases', () => {
    assert.equal(getCanonicalTopicSlug('arrays'), 'arrays');
    assert.equal(getCanonicalTopicSlug('array'), 'arrays');
    assert.equal(getCanonicalTopicSlug('string'), 'strings');
    assert.equal(getCanonicalTopicSlug('strings'), 'strings');
    assert.equal(getCanonicalTopicSlug('dp'), 'dynamic-programming');
    assert.equal(getCanonicalTopicSlug('dynamic programming'), 'dynamic-programming');
    assert.equal(getCanonicalTopicSlug('stacks & queues'), 'stacks-queues');
    assert.equal(getCanonicalTopicSlug('linked lists'), 'linked-lists');
    assert.equal(getCanonicalTopicSlug('binary search'), 'binary-search');
  });

  test('cleans and trims input properly', () => {
    assert.equal(getCanonicalTopicSlug('  Heaps  '), 'heaps');
    assert.equal(getCanonicalTopicSlug('BIT MANIPULATION'), 'bit-manipulation');
  });

  test('computes clamped topic progress percentages safely without dividing by zero', () => {
    assert.deepEqual(calculateProgressStats(0, 0), { solved: 0, total: 0, ratio: 0, percentage: 0 });
    assert.deepEqual(calculateProgressStats(26, 30), {
      solved: 26,
      total: 30,
      ratio: (26 / 30) * 100,
      percentage: 87,
    });
    assert.equal(calculateProgressStats(45, 44).percentage, 100);
    assert.equal(resolveTopicCompletionStatus(0, 0), 'empty');
    assert.equal(resolveTopicCompletionStatus(0, 10), 'not_started');
    assert.equal(resolveTopicCompletionStatus(5, 10), 'in_progress');
    assert.equal(resolveTopicCompletionStatus(10, 10), 'completed');
  });

  test('resolves concise descriptions and combines search, difficulty, and completion status filters', () => {
    assert.equal(getTopicShortDescription('arrays', 'Long description'), 'Arrays and matrices.');
    assert.equal(getTopicShortDescription('custom-slug', 'Custom description'), 'Custom description');

    const topics = [
      { slug: 'binary-search', name: 'Binary Search', difficulty: 'Medium' },
      { slug: 'linear-search-patterns', name: 'Linear Search Patterns', difficulty: 'Medium' },
      { slug: 'arrays', name: 'Arrays', difficulty: 'Easy' },
      { slug: 'trees', name: 'Trees', difficulty: 'Medium' },
      { slug: 'empty-search', name: 'Empty Search', difficulty: 'Medium' },
    ];
    const progressBySlug: Record<string, { solved: number; total: number }> = {
      'binary-search': { solved: 5, total: 32 },
      'linear-search-patterns': { solved: 10, total: 10 },
      arrays: { solved: 12, total: 44 },
      trees: { solved: 0, total: 20 },
      'empty-search': { solved: 0, total: 0 },
    };

    const filtered = filterTopicEntries(topics, {
      searchQuery: '  search ',
      difficulty: 'Medium',
      completionStatus: 'in_progress',
      getProgress: (t) => progressBySlug[t.slug],
    });

    assert.deepEqual(
      filtered.map((t) => t.slug),
      ['binary-search']
    );
  });
});

