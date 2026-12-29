import { getCanonicalTopicSlug } from './topics.ts';

export type TopicCompletionStatusFilter = 'all' | 'not_started' | 'in_progress' | 'completed';

export interface TopicProgressCalculation {
  solved: number;
  total: number;
  ratio: number;
  percentage: number;
}

/**
 * Computes clamped exact fill ratio and rounded percentage safely without zero-division.
 */
export const calculateProgressStats = (solvedRaw: number, totalRaw: number): TopicProgressCalculation => {
  const total = Number.isFinite(totalRaw) && totalRaw > 0 ? Math.floor(totalRaw) : 0;
  const solved = Number.isFinite(solvedRaw) && solvedRaw > 0 ? Math.min(Math.floor(solvedRaw), total || Math.floor(solvedRaw)) : 0;
  if (total <= 0) {
    return { solved: 0, total: 0, ratio: 0, percentage: 0 };
  }
  const exactRatio = Math.min(100, Math.max(0, (solved / total) * 100));
  const roundedPercentage = Math.min(100, Math.max(0, Math.round(exactRatio)));
  return {
    solved,
    total,
    ratio: exactRatio,
    percentage: roundedPercentage,
  };
};

export const resolveTopicCompletionStatus = (
  solved: number,
  total: number
): 'not_started' | 'in_progress' | 'completed' | 'empty' => {
  if (!total || total <= 0) return 'empty';
  if (solved <= 0) return 'not_started';
  if (solved >= total) return 'completed';
  return 'in_progress';
};

export const TOPIC_SHORT_DESCRIPTIONS: Record<string, string> = {
  basics: 'Loops, conditions and logic.',
  'number-theory': 'Primes, factors and GCD.',
  arrays: 'Arrays and matrices.',
  'two-pointers': 'Scan from both ends.',
  hashing: 'Maps, sets and lookups.',
  strings: 'Text and pattern matching.',
  'binary-search': 'Halve the search space.',
  recursion: 'Base cases and recursive calls.',
  'linked-lists': 'Nodes, links and traversal.',
  sorting: 'Order and compare elements.',
  'bit-manipulation': 'XOR, shifts and bit masks.',
  'stacks-queues': 'LIFO stacks and FIFO queues.',
  trees: 'DFS, BFS and tree traversals.',
  'binary-search-trees': 'Ordered subtrees and BST search.',
  graphs: 'Traversals, shortest paths and DAGs.',
  heaps: 'Priority queues and top-k.',
  greedy: 'Optimal local choices.',
  'dynamic-programming': 'Memoization and tabulation states.',
  backtracking: 'Explore and prune state space.',
  tries: 'Prefix trees and word lookup.',
  'sliding-window': 'Dynamic subarray boundaries.',
  'range-queries': 'Segment and Fenwick range trees.',
  'segment-trees': 'Segment and Fenwick range trees.',
};

/**
 * Returns crisp, scannable short card descriptions without modifying stored backend topic text.
 */
export const getTopicShortDescription = (
  slug?: string,
  backendDescription?: string
): string => {
  const canonical = getCanonicalTopicSlug(slug || '');
  if (canonical && TOPIC_SHORT_DESCRIPTIONS[canonical]) {
    return TOPIC_SHORT_DESCRIPTIONS[canonical];
  }
  const clean = String(backendDescription || '').trim();
  return clean || 'Core DSA problems and pattern practice.';
};

export interface FilterableTopicItem {
  slug: string;
  name: string;
  difficulty: string;
  problemCount?: number;
}

export const filterTopicEntries = <T extends FilterableTopicItem>(
  topics: T[],
  options: {
    searchQuery: string;
    difficulty: string;
    completionStatus: TopicCompletionStatusFilter;
    getProgress: (topic: T) => { solved: number; total: number };
  }
): T[] => {
  const q = String(options.searchQuery || '').trim().toLowerCase();
  const diffFilter = options.difficulty || 'All';
  const statusFilter = options.completionStatus || 'all';

  return topics.filter((topic) => {
    const name = String(topic.name || '').toLowerCase();
    if (q && !name.includes(q)) {
      return false;
    }

    if (diffFilter !== 'All' && String(topic.difficulty || '') !== diffFilter) {
      return false;
    }

    if (statusFilter !== 'all') {
      const { solved, total } = options.getProgress(topic);
      const status = resolveTopicCompletionStatus(solved, total);
      if (status !== statusFilter) {
        return false;
      }
    }

    return true;
  });
};
