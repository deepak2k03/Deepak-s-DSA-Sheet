import { getCanonicalTopicSlug } from './topics.ts';
import type { TopicDefinition } from '../data/topics.ts';
import type { UserProblemProgressItem } from './auth.ts';

export interface ProfileProblemCatalogItem {
  id: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  link: string;
  solutionLink?: string;
  visualizerSlug?: string;
  hasVisualizer?: boolean;
  order?: number;
}

export interface ProfileSolvedHistoryEntry {
  problemId: string;
  solvedAt: string;
}

export type SolvedCompletionMethod = 'verified' | 'manual';

export interface EnrichedSolvedProblem extends ProfileProblemCatalogItem {
  topicSlug: string;
  topicName: string;
  solvedAt: string | null;
  verified: boolean;
  verifiedPlatforms: string[];
  completionMethod: SolvedCompletionMethod;
}

export interface DifficultyBreakdownBucket {
  solved: number;
  total: number;
  percentage: number;
  ratio: number;
}

export interface ProfileSheetProgressStats {
  totalProblems: number;
  totalSolved: number;
  overallPercentage: number;
  verifiedCount: number;
  manualCount: number;
  Easy: DifficultyBreakdownBucket;
  Medium: DifficultyBreakdownBucket;
  Hard: DifficultyBreakdownBucket;
}

export type SolvedSortOrder =
  | 'newest'
  | 'oldest'
  | 'title_asc'
  | 'title_desc'
  | 'id_asc'
  | 'id_desc';

export interface SolvedProblemsFilterOptions {
  searchQuery: string;
  topicSlug: string;
  difficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  completionMethod: 'all' | 'verified' | 'manual';
  sortBy: SolvedSortOrder;
}

const makeDifficultyBucket = (
  items: ProfileProblemCatalogItem[],
  solvedSet: Set<string>
): DifficultyBreakdownBucket => {
  const total = items.length;
  const solved = items.reduce(
    (count, p) => count + (solvedSet.has(String(p.id)) ? 1 : 0),
    0
  );
  const ratio = total > 0 ? Math.min(100, Math.max(0, (solved / total) * 100)) : 0;
  const percentage = total > 0 ? Math.min(100, Math.max(0, Math.round(ratio))) : 0;
  return { solved, total, percentage, ratio };
};

const buildVerifiedIdSet = (
  verifiedProblemIds?: string[],
  problemProgress?: UserProblemProgressItem[]
): Set<string> => {
  const set = new Set<string>();
  for (const id of Array.isArray(verifiedProblemIds) ? verifiedProblemIds : []) {
    if (id !== undefined && id !== null && String(id).trim()) {
      set.add(String(id).trim());
    }
  }
  for (const prog of Array.isArray(problemProgress) ? problemProgress : []) {
    if (prog && prog.leaderboardEligible && prog.verificationStatus === 'VERIFIED') {
      set.add(String(prog.problemId));
    }
  }
  return set;
};

/**
 * Computes deduplicated overall sheet progress, Easy/Medium/Hard breakdown,
 * and authoritative verified vs manual completion totals.
 */
export const calculateProfileSheetProgress = ({
  allProblems,
  solvedProblems = [],
  verifiedProblemIds = [],
  problemProgress = [],
}: {
  allProblems: ProfileProblemCatalogItem[];
  solvedProblems?: string[];
  verifiedProblemIds?: string[];
  problemProgress?: UserProblemProgressItem[];
}): ProfileSheetProgressStats => {
  const uniqueProblems: ProfileProblemCatalogItem[] = [];
  const seenProblemIds = new Set<string>();
  for (const problem of allProblems) {
    if (!problem || problem.id === undefined || problem.id === null) continue;
    const key = String(problem.id);
    if (seenProblemIds.has(key)) continue;
    seenProblemIds.add(key);
    uniqueProblems.push(problem);
  }

  const solvedSet = new Set(
    (Array.isArray(solvedProblems) ? solvedProblems : [])
      .map((id) => String(id).trim())
      .filter(Boolean)
  );
  const verifiedSet = buildVerifiedIdSet(verifiedProblemIds, problemProgress);

  let verifiedCount = 0;
  let manualCount = 0;
  let totalSolved = 0;

  if (uniqueProblems.length > 0) {
    for (const problem of uniqueProblems) {
      const idStr = String(problem.id);
      const isVerified = verifiedSet.has(idStr);
      const isSolved = isVerified || solvedSet.has(idStr);
      if (!isSolved) continue;
      totalSolved += 1;
      if (isVerified) verifiedCount += 1;
      else manualCount += 1;
    }
  } else {
    const unionSolved = new Set([...solvedSet, ...verifiedSet]);
    totalSolved = unionSolved.size;
    verifiedCount = verifiedSet.size;
    manualCount = Math.max(0, totalSolved - verifiedCount);
  }

  const effectiveSolvedSet = new Set([...solvedSet, ...verifiedSet]);
  const totalProblems = uniqueProblems.length;
  const overallRatio =
    totalProblems > 0 ? Math.min(100, Math.max(0, (totalSolved / totalProblems) * 100)) : 0;

  return {
    totalProblems,
    totalSolved,
    overallPercentage: totalProblems > 0 ? Math.round(overallRatio) : 0,
    verifiedCount,
    manualCount,
    Easy: makeDifficultyBucket(
      uniqueProblems.filter((p) => p.difficulty === 'Easy'),
      effectiveSolvedSet
    ),
    Medium: makeDifficultyBucket(
      uniqueProblems.filter((p) => p.difficulty === 'Medium'),
      effectiveSolvedSet
    ),
    Hard: makeDifficultyBucket(
      uniqueProblems.filter((p) => p.difficulty === 'Hard'),
      effectiveSolvedSet
    ),
  };
};

/**
 * Resolves deduplicated, timestamp-enriched solved problems ordered newest first by default.
 */
export const buildEnrichedSolvedProblems = ({
  allProblems,
  topicCatalog = [],
  solvedProblems = [],
  solvedHistory = [],
  verifiedProblemIds = [],
  problemProgress = [],
}: {
  allProblems: ProfileProblemCatalogItem[];
  topicCatalog?: Array<Pick<TopicDefinition, 'name' | 'slug'>>;
  solvedProblems?: string[];
  solvedHistory?: ProfileSolvedHistoryEntry[];
  verifiedProblemIds?: string[];
  problemProgress?: UserProblemProgressItem[];
}): EnrichedSolvedProblem[] => {
  const topicNameBySlug = new Map<string, string>();
  for (const t of topicCatalog) {
    if (!t) continue;
    const slug = getCanonicalTopicSlug(t.slug || t.name);
    if (slug && t.name) topicNameBySlug.set(slug, t.name);
  }

  const solvedSet = new Set(
    (Array.isArray(solvedProblems) ? solvedProblems : [])
      .map((id) => String(id).trim())
      .filter(Boolean)
  );
  const verifiedSet = buildVerifiedIdSet(verifiedProblemIds, problemProgress);

  const progressMap = new Map<string, UserProblemProgressItem>();
  for (const item of Array.isArray(problemProgress) ? problemProgress : []) {
    if (item) progressMap.set(String(item.problemId), item);
  }

  const latestSolvedAtById = new Map<string, string>();
  for (const entry of Array.isArray(solvedHistory) ? solvedHistory : []) {
    if (!entry?.problemId || !entry?.solvedAt) continue;
    const idStr = String(entry.problemId).trim();
    const ms = new Date(entry.solvedAt).getTime();
    if (!Number.isFinite(ms)) continue;
    const prevIso = latestSolvedAtById.get(idStr);
    if (!prevIso || ms >= new Date(prevIso).getTime()) {
      latestSolvedAtById.set(idStr, new Date(ms).toISOString());
    }
  }

  const results: EnrichedSolvedProblem[] = [];
  const seen = new Set<string>();

  for (const p of allProblems) {
    if (!p || p.id === undefined || p.id === null) continue;
    const idStr = String(p.id);
    if (seen.has(idStr)) continue;

    const isVerified = verifiedSet.has(idStr);
    const isSolved = isVerified || solvedSet.has(idStr);
    if (!isSolved) continue;

    seen.add(idStr);
    const prog = progressMap.get(idStr);
    const verifiedAtIso =
      isVerified && prog?.verifiedAt && !Number.isNaN(new Date(prog.verifiedAt).getTime())
        ? new Date(prog.verifiedAt).toISOString()
        : null;
    const historyIso = latestSolvedAtById.get(idStr) || null;

    let solvedAt = historyIso;
    if (verifiedAtIso && (!solvedAt || new Date(verifiedAtIso).getTime() >= new Date(solvedAt).getTime())) {
      solvedAt = verifiedAtIso;
    }

    const topicSlug = getCanonicalTopicSlug(p.topic || '') || 'other';
    const fallbackName = p.topic
      ? p.topic.charAt(0).toUpperCase() + p.topic.slice(1)
      : 'Other';
    const topicName = topicNameBySlug.get(topicSlug) || fallbackName;

    results.push({
      ...p,
      topicSlug,
      topicName,
      solvedAt,
      verified: isVerified,
      verifiedPlatforms: isVerified && Array.isArray(prog?.verifiedPlatforms) ? prog.verifiedPlatforms : [],
      completionMethod: isVerified ? 'verified' : 'manual',
    });
  }

  return filterAndSortSolvedProblems(results, {
    searchQuery: '',
    topicSlug: 'all',
    difficulty: 'All',
    completionMethod: 'all',
    sortBy: 'newest',
  });
};

const toTimeOrNull = (iso?: string | null): number | null => {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : null;
};

/**
 * Combines search, canonical topic filter, difficulty filter, completion method filter,
 * and deterministic sorting over enriched solved problem records.
 */
export const filterAndSortSolvedProblems = (
  items: EnrichedSolvedProblem[],
  options: SolvedProblemsFilterOptions
): EnrichedSolvedProblem[] => {
  const q = options.searchQuery.trim().toLowerCase();
  const targetTopicSlug =
    options.topicSlug === 'all' ? 'all' : getCanonicalTopicSlug(options.topicSlug);

  const filtered = items.filter((item) => {
    if (targetTopicSlug !== 'all' && item.topicSlug !== targetTopicSlug) {
      return false;
    }
    if (options.difficulty !== 'All' && item.difficulty !== options.difficulty) {
      return false;
    }
    if (options.completionMethod !== 'all' && item.completionMethod !== options.completionMethod) {
      return false;
    }
    if (q) {
      const titleMatch = item.title.toLowerCase().includes(q);
      const idMatch = String(item.id).includes(q.replace(/^#/, ''));
      const topicMatch = item.topicName.toLowerCase().includes(q);
      if (!titleMatch && !idMatch && !topicMatch) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (options.sortBy) {
      case 'oldest': {
        const aMs = toTimeOrNull(a.solvedAt);
        const bMs = toTimeOrNull(b.solvedAt);
        if (aMs !== null && bMs === null) return -1;
        if (aMs === null && bMs !== null) return 1;
        if (aMs !== null && bMs !== null && aMs !== bMs) return aMs - bMs;
        return a.id - b.id;
      }
      case 'title_asc': {
        const cmp = a.title.localeCompare(b.title);
        return cmp !== 0 ? cmp : a.id - b.id;
      }
      case 'title_desc': {
        const cmp = b.title.localeCompare(a.title);
        return cmp !== 0 ? cmp : b.id - a.id;
      }
      case 'id_asc':
        return a.id - b.id;
      case 'id_desc':
        return b.id - a.id;
      case 'newest':
      default: {
        const aMs = toTimeOrNull(a.solvedAt);
        const bMs = toTimeOrNull(b.solvedAt);
        if (aMs !== null && bMs === null) return -1;
        if (aMs === null && bMs !== null) return 1;
        if (aMs !== null && bMs !== null && aMs !== bMs) return bMs - aMs;
        return b.id - a.id;
      }
    }
  });
};
