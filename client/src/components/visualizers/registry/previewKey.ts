export type PreviewKey =
  | 'binary-search'
  | 'linear-search'
  | 'bubble-sort'
  | 'merge-sort'
  | 'quick-sort'
  | 'bfs-graph'
  | 'bfs-tree'
  | 'selection-sort'
  | 'insertion-sort';

export type FallbackPresetKey =
  | 'array'
  | 'stack'
  | 'queue'
  | 'linked-list'
  | 'tree'
  | 'graph'
  | 'sorting'
  | 'searching'
  | 'dp-grid';

export type PreviewPresetKey = PreviewKey | FallbackPresetKey;
export type PreviewPresetValue = '' | PreviewPresetKey;

export interface PreviewPresetOption {
  value: PreviewPresetValue;
  label: string;
  badge: string;
  badgeColor: 'slate' | 'emerald' | 'teal';
  description: string;
}

export const PREVIEW_PRESET_OPTIONS: PreviewPresetOption[] = [
  {
    value: '',
    label: 'Auto (Match Slug / Category)',
    badge: 'Auto',
    badgeColor: 'slate',
    description: 'Automatically matches bespoke slug animations or category fallback.',
  },
  // Custom algorithm animations
  {
    value: 'binary-search',
    label: 'Binary Search',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Sorted midpoint search pointer and interval halving.',
  },
  {
    value: 'linear-search',
    label: 'Linear Search',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Sequential element scan with progressive checkmarks.',
  },
  {
    value: 'bubble-sort',
    label: 'Bubble Sort',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Adjacent bar comparison with curved swap arc.',
  },
  {
    value: 'merge-sort',
    label: 'Merge Sort',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Split sorted halves merging into the lower array.',
  },
  {
    value: 'quick-sort',
    label: 'Quick Sort',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Pivot selection and left/right partition bar swaps.',
  },
  {
    value: 'bfs-graph',
    label: 'Graph Traversal (BFS)',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Level-by-level graph node discovery across edges.',
  },
  {
    value: 'bfs-tree',
    label: 'Binary Tree Traversal (BFS)',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: '7-node balanced binary tree level-order sweep.',
  },
  {
    value: 'selection-sort',
    label: 'Selection Sort',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Unsorted pass scanning and swapping minimum candidate.',
  },
  {
    value: 'insertion-sort',
    label: 'Insertion Sort',
    badge: 'Algorithm',
    badgeColor: 'emerald',
    description: 'Shifting bars into a dashed slot to insert the key.',
  },
  // Data structure & pattern presets
  {
    value: 'array',
    label: 'Array / Sequence Scan',
    badge: 'Pattern',
    badgeColor: 'teal',
    description: 'Clean indexed array cells cycling focus across elements.',
  },
  {
    value: 'stack',
    label: 'Stack (LIFO)',
    badge: 'Data Structure',
    badgeColor: 'teal',
    description: 'Vertical stack container highlighting and lifting TOP.',
  },
  {
    value: 'queue',
    label: 'Queue (FIFO)',
    badge: 'Data Structure',
    badgeColor: 'teal',
    description: 'Horizontal queue rail progressing from FRONT to REAR.',
  },
  {
    value: 'linked-list',
    label: 'Linked List Nodes',
    badge: 'Data Structure',
    badgeColor: 'teal',
    description: 'Pointer-linked boxes stepping head to tail.',
  },
  {
    value: 'tree',
    label: 'Binary Tree / Heap / Trie',
    badge: 'Data Structure',
    badgeColor: 'teal',
    description: 'Hierarchical parent-child tree node activation.',
  },
  {
    value: 'graph',
    label: 'Graph Network',
    badge: 'Data Structure',
    badgeColor: 'teal',
    description: 'Connected vertex network animating path discovery.',
  },
  {
    value: 'sorting',
    label: 'Sorting Bars (Generic)',
    badge: 'Pattern',
    badgeColor: 'teal',
    description: 'Bar chart sequence scanning unsorted elements.',
  },
  {
    value: 'searching',
    label: 'Sorted Pointer Search',
    badge: 'Pattern',
    badgeColor: 'teal',
    description: 'Array cells with a sliding lookup pointer.',
  },
  {
    value: 'dp-grid',
    label: 'Matrix / DP Table Pattern',
    badge: 'Pattern',
    badgeColor: 'teal',
    description: '4x4 dynamic programming or matrix cell fill pattern.',
  },
];

export const PREVIEW_ALIAS_MAP: Record<string, PreviewKey> = {
  'binary-search': 'binary-search',
  binarysearch: 'binary-search',
  'linear-search': 'linear-search',
  linearsearch: 'linear-search',
  'bubble-sort': 'bubble-sort',
  bubblesort: 'bubble-sort',
  'merge-sort': 'merge-sort',
  mergesort: 'merge-sort',
  'quick-sort': 'quick-sort',
  quicksort: 'quick-sort',
  bfs: 'bfs-graph',
  'bfs-graph': 'bfs-graph',
  'graph-bfs': 'bfs-graph',
  'breadth-first-search': 'bfs-graph',
  'breadth-first-search-bfs-for-graphs': 'bfs-graph',
  'bfs-tree': 'bfs-tree',
  'tree-bfs': 'bfs-tree',
  'bfs-for-trees': 'bfs-tree',
  'selection-sort': 'selection-sort',
  selectionsort: 'selection-sort',
  'insertion-sort': 'insertion-sort',
  insertionsort: 'insertion-sort',
};

const FALLBACK_PRESET_SET = new Set<string>([
  'array',
  'stack',
  'queue',
  'linked-list',
  'tree',
  'graph',
  'sorting',
  'searching',
  'dp-grid',
]);

const VALID_PRESET_SET = new Set<string>(
  PREVIEW_PRESET_OPTIONS.map((opt) => opt.value).filter((v): v is PreviewPresetKey => Boolean(v))
);

/**
 * Normalizes an explicit previewPreset string to a supported preset key, or '' when auto/unset.
 */
export const normalizePreviewPreset = (raw?: string | null): PreviewPresetValue => {
  const norm = String(raw || '').trim().toLowerCase();
  if (!norm || norm === 'auto') return '';
  if (VALID_PRESET_SET.has(norm)) {
    return norm as PreviewPresetKey;
  }
  return '';
};

export const getPreviewPresetLabel = (raw?: string | null): string => {
  const norm = normalizePreviewPreset(raw);
  const match = PREVIEW_PRESET_OPTIONS.find((opt) => opt.value === norm);
  return match ? match.label : 'Auto';
};

/**
 * Resolves the registered miniature algorithm preview key.
 * When `previewPreset` is explicitly set to a fallback preset (e.g. 'dp-grid'), returns null so DefaultPreview handles it.
 */
export const resolvePreviewKey = (
  slug?: string,
  category?: string,
  name?: string,
  previewPreset?: string
): PreviewKey | null => {
  const explicit = normalizePreviewPreset(previewPreset);
  if (explicit) {
    return PREVIEW_ALIAS_MAP[explicit] || null;
  }

  const normSlug = String(slug || '').trim().toLowerCase();
  if (normSlug && PREVIEW_ALIAS_MAP[normSlug]) {
    return PREVIEW_ALIAS_MAP[normSlug];
  }

  const normCat = String(category || '').trim().toLowerCase();
  const normName = String(name || '').trim().toLowerCase();
  if (normName.includes('bfs') || normName.includes('breadth-first')) {
    return normCat.includes('tree') || normName.includes('tree') ? 'bfs-tree' : 'bfs-graph';
  }

  return null;
};

/**
 * Resolves which DefaultPreview preset diagram should render from explicit override or item metadata.
 */
export const resolveFallbackPreset = (
  slug?: string,
  category?: string,
  name?: string,
  visualizerType?: string,
  previewPreset?: string
): FallbackPresetKey => {
  const explicit = normalizePreviewPreset(previewPreset);
  if (explicit && FALLBACK_PRESET_SET.has(explicit)) {
    return explicit as FallbackPresetKey;
  }

  const normSlug = String(slug || '').trim().toLowerCase();
  const normCat = String(category || '').trim().toLowerCase();
  const normName = String(name || '').trim().toLowerCase();

  if (
    (normSlug.includes('queue') || normCat.includes('queue') || normName.includes('queue')) &&
    !normSlug.includes('priority') &&
    !normCat.includes('heap')
  ) {
    return 'queue';
  }
  if (normSlug.includes('stack') || normCat.includes('stack')) {
    return 'stack';
  }
  if (normCat.includes('search')) {
    return 'searching';
  }
  if (normCat.includes('sort')) {
    return 'sorting';
  }
  if (
    normCat.includes('tree') ||
    normCat.includes('heap') ||
    normCat.includes('trie') ||
    normSlug.includes('tree') ||
    normSlug.includes('heap') ||
    normSlug.includes('trie')
  ) {
    return 'tree';
  }
  if (
    normCat.includes('graph') ||
    normSlug.includes('dfs') ||
    normSlug.includes('dijkstra') ||
    normSlug.includes('disjoint')
  ) {
    return 'graph';
  }
  if (normCat.includes('linked') || normSlug.includes('list')) {
    return 'linked-list';
  }
  if (
    visualizerType === 'problem' ||
    normCat.includes('basic') ||
    normCat.includes('dp') ||
    normCat.includes('dynamic')
  ) {
    return 'dp-grid';
  }

  return 'array';
};
