import type { VisualizerAlgorithm, VisualizerType } from '../data/visualizers';

const SHORT_DESCRIPTION_BY_SLUG: Record<string, string> = {
  'binary-search': 'Halve the search range at each step.',
  'linear-search': 'Check each element in sequence.',
  'bubble-sort': 'Swap adjacent elements into order.',
  'merge-sort': 'Split, sort and merge smaller arrays.',
  'quick-sort': 'Partition elements around a pivot.',
  bfs: 'Explore a graph one level at a time.',
  'bfs-graph': 'Explore a graph one level at a time.',
  'bfs-tree': 'Traverse tree nodes level by level.',
  'selection-sort': 'Select the smallest element each pass.',
  'insertion-sort': 'Insert each element into its sorted spot.',
  dfs: 'Explore deep branches before backtracking.',
  dijkstra: 'Find shortest paths using a priority queue.',
  'floyd-warshall': 'Compute shortest paths across all node pairs.',
  'stack-lifo': 'Push and pop elements from the top.',
  'queue-fifo': 'Enqueue at the back and dequeue from the front.',
  'singly-linked-list': 'Traverse and mutate sequentially linked nodes.',
  'doubly-linked-list': 'Navigate forward and backward between linked nodes.',
  'binary-search-tree': 'Maintain ordered left and right subtrees.',
  'binary-heap': 'Extract extremes in logarithmic time.',
  'hash-table': 'Map keys to indexed buckets in constant time.',
  'disjoint-set-union': 'Merge and query connected components efficiently.',
  'trie-prefix-tree': 'Index shared string prefixes character by character.',
};

/**
 * Formats caret exponents such as `O(n^2)` or `O(V^3)` into crisp mathematical superscripts.
 */
export const formatComplexityNotation = (raw?: string | null, fallback = 'O(n)'): string => {
  const value = String(raw || '').trim() || fallback;
  return value
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^1\b/g, '¹');
};

/**
 * Resolves a concise summary string for cards while keeping backend descriptions untouched.
 */
export const getVisualizerShortDescription = (vis: Pick<VisualizerAlgorithm, 'slug' | 'description'>): string => {
  const slugKey = String(vis.slug || '').trim().toLowerCase();
  if (slugKey && SHORT_DESCRIPTION_BY_SLUG[slugKey]) {
    return SHORT_DESCRIPTION_BY_SLUG[slugKey];
  }

  const rawDesc = String(vis.description || '').trim();
  if (!rawDesc) {
    return 'Interactive step-by-step algorithm walkthrough.';
  }

  const firstSentence = rawDesc.split(/(?<=[.!?])\s+/)[0] || rawDesc;
  if (firstSentence.length <= 72) {
    return firstSentence;
  }
  if (rawDesc.length <= 72) {
    return rawDesc;
  }
  return firstSentence;
};

/**
 * Formats topic or category labels safely with clean capitalization.
 */
export const formatCategoryDisplayName = (raw?: string): string => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return 'General';
  if (/^[a-z0-9-]+$/.test(trimmed)) {
    return trimmed
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }
  return trimmed;
};

export const getEffectiveVisualizerType = (vis: Pick<VisualizerAlgorithm, 'type'>): VisualizerType => {
  if (vis.type === 'data-structure' || vis.type === 'problem') {
    return vis.type;
  }
  return 'algorithm';
};

export const getCategoryFilterValue = (vis: VisualizerAlgorithm): string => {
  const vtype = getEffectiveVisualizerType(vis);
  if (vtype === 'problem') {
    return formatCategoryDisplayName(vis.problemTopic || vis.category || 'Basics');
  }
  return formatCategoryDisplayName(vis.category || (vtype === 'data-structure' ? vis.dataStructureType || 'Data Structures' : 'Algorithms'));
};
