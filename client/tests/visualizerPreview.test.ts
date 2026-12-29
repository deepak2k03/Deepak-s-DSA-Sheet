import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getPreviewPresetLabel,
  normalizePreviewPreset,
  PREVIEW_PRESET_OPTIONS,
  resolveFallbackPreset,
  resolvePreviewKey,
} from '../src/components/visualizers/registry/previewKey.ts';
import {
  formatCategoryDisplayName,
  formatComplexityNotation,
  getCategoryFilterValue,
  getEffectiveVisualizerType,
  getVisualizerShortDescription,
} from '../src/utils/visualizerDisplay.ts';

describe('visualizer preview registry & display helpers', () => {
  test('maps all nine primary algorithm slugs and disambiguates graph vs tree BFS', () => {
    assert.equal(resolvePreviewKey('binary-search'), 'binary-search');
    assert.equal(resolvePreviewKey('linear-search'), 'linear-search');
    assert.equal(resolvePreviewKey('bubble-sort'), 'bubble-sort');
    assert.equal(resolvePreviewKey('merge-sort'), 'merge-sort');
    assert.equal(resolvePreviewKey('quick-sort'), 'quick-sort');
    assert.equal(resolvePreviewKey('bfs'), 'bfs-graph');
    assert.equal(resolvePreviewKey('bfs-graph'), 'bfs-graph');
    assert.equal(resolvePreviewKey('bfs-tree'), 'bfs-tree');
    assert.equal(resolvePreviewKey('selection-sort'), 'selection-sort');
    assert.equal(resolvePreviewKey('insertion-sort'), 'insertion-sort');
    assert.notEqual(resolvePreviewKey('bfs'), resolvePreviewKey('bfs-tree'));
    assert.equal(resolvePreviewKey('unknown-slug', 'Trees', 'Custom Tree Walk'), null);
  });

  test('formats mathematical superscripts cleanly for complexities', () => {
    assert.equal(formatComplexityNotation('O(n^2)'), 'O(n²)');
    assert.equal(formatComplexityNotation('O(V^3)'), 'O(V³)');
    assert.equal(formatComplexityNotation('O(log n)'), 'O(log n)');
    assert.equal(formatComplexityNotation(undefined, 'O(1)'), 'O(1)');
  });

  test('resolves concise card descriptions without mutating backend entries', () => {
    assert.equal(
      getVisualizerShortDescription({
        slug: 'binary-search',
        description: 'A very long verbose description that exceeds one concise line.',
      }),
      'Halve the search range at each step.'
    );
    assert.equal(
      getVisualizerShortDescription({
        slug: 'custom-algo',
        description: 'First concise sentence. Second sentence ignored.',
      }),
      'First concise sentence.'
    );
  });

  test('normalizes pillar types and lowercase category slugs', () => {
    assert.equal(formatCategoryDisplayName('basics'), 'Basics');
    assert.equal(
      getCategoryFilterValue({
        id: '1',
        slug: 'problem-248',
        name: 'Pattern',
        type: 'problem',
        problemTopic: 'basics',
        category: 'basics',
        difficulty: 'Easy',
        description: '',
        status: 'available',
        timeComplexity: { best: 'O(1)', average: 'O(n^2)', worst: 'O(n^2)' },
        spaceComplexity: 'O(1)',
        tags: [],
        keyConcepts: [],
      }),
      'Basics'
    );
    assert.equal(getEffectiveVisualizerType({ type: undefined }), 'algorithm');
    assert.equal(getEffectiveVisualizerType({ type: 'data-structure' }), 'data-structure');
  });

  test('resolves explicit previewPreset overrides across custom algorithms and fallback patterns', () => {
    assert.ok(PREVIEW_PRESET_OPTIONS.length >= 19);
    assert.equal(normalizePreviewPreset('  QUICK-SORT '), 'quick-sort');
    assert.equal(normalizePreviewPreset('auto'), '');
    assert.equal(normalizePreviewPreset('unlisted-preset'), '');
    assert.equal(getPreviewPresetLabel('queue'), 'Queue (FIFO)');

    // Admin preset overrides slug heuristic in both directions
    assert.equal(resolvePreviewKey('custom-sort', 'Sorting', 'Tim Sort', 'merge-sort'), 'merge-sort');
    assert.equal(resolvePreviewKey('binary-search', 'Searching', 'Binary Search', 'dp-grid'), null);
    assert.equal(resolveFallbackPreset('binary-search', 'Searching', 'Binary Search', 'algorithm', 'dp-grid'), 'dp-grid');
    assert.equal(resolveFallbackPreset('custom-pq', 'Heaps', 'Priority Queue', 'data-structure', 'queue'), 'queue');
    assert.equal(resolveFallbackPreset('fifo-queue', 'Queues', 'Simple Queue', 'data-structure'), 'queue');
    assert.equal(resolveFallbackPreset('priority-queue', 'Heaps', 'Priority Queue', 'data-structure'), 'tree');
  });
});
