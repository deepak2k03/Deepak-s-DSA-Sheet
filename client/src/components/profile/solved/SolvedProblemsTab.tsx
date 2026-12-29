import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, SearchX } from 'lucide-react';
import {
  filterAndSortSolvedProblems,
  type EnrichedSolvedProblem,
  type SolvedSortOrder,
} from '../../../utils/solvedProblemsUtils';
import type { TopicDefinition } from '../../../data/topics';
import { getCanonicalTopicSlug } from '../../../utils/topics';
import { ProfileEmptyState } from '../shared/ProfileEmptyState';
import { ProfilePagination } from '../shared/ProfilePagination';
import { SolvedProblemsTable } from './SolvedProblemsTable';
import { SolvedProblemsToolbar, type SolvedTopicOption } from './SolvedProblemsToolbar';

const SOLVED_PAGE_SIZE = 10;

interface SolvedProblemsTabProps {
  enrichedSolvedProblems: EnrichedSolvedProblem[];
  topicCatalog: TopicDefinition[];
  isOwnProfile: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  topicSlug: string;
  onTopicChange: (slug: string) => void;
  difficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  onDifficultyChange: (level: 'All' | 'Easy' | 'Medium' | 'Hard') => void;
  completionMethod: 'all' | 'verified' | 'manual';
  onCompletionMethodChange: (method: 'all' | 'verified' | 'manual') => void;
  sortBy: SolvedSortOrder;
  onSortChange: (sort: SolvedSortOrder) => void;
  onResetFilters: () => void;
}

export const SolvedProblemsTab: React.FC<SolvedProblemsTabProps> = ({
  enrichedSolvedProblems,
  topicCatalog,
  isOwnProfile,
  searchQuery,
  onSearchChange,
  topicSlug,
  onTopicChange,
  difficulty,
  onDifficultyChange,
  completionMethod,
  onCompletionMethodChange,
  sortBy,
  onSortChange,
  onResetFilters,
}) => {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, topicSlug, difficulty, completionMethod, sortBy]);

  const topicOptions: SolvedTopicOption[] = useMemo(() => {
    const countBySlug = new Map<string, number>();
    const nameBySlug = new Map<string, string>();

    for (const t of topicCatalog) {
      const s = getCanonicalTopicSlug(t.slug || t.name);
      if (s && t.name) nameBySlug.set(s, t.name);
    }

    for (const p of enrichedSolvedProblems) {
      countBySlug.set(p.topicSlug, (countBySlug.get(p.topicSlug) || 0) + 1);
      if (!nameBySlug.has(p.topicSlug)) {
        nameBySlug.set(p.topicSlug, p.topicName);
      }
    }

    const ordered: SolvedTopicOption[] = [];
    const seen = new Set<string>();

    for (const t of topicCatalog) {
      const s = getCanonicalTopicSlug(t.slug || t.name);
      if (!s || seen.has(s)) continue;
      seen.add(s);
      const count = countBySlug.get(s) || 0;
      if (count > 0) {
        ordered.push({ slug: s, name: nameBySlug.get(s) || t.name, solvedCount: count });
      }
    }

    for (const [s, count] of countBySlug.entries()) {
      if (!seen.has(s) && count > 0) {
        ordered.push({ slug: s, name: nameBySlug.get(s) || s, solvedCount: count });
      }
    }

    return ordered;
  }, [topicCatalog, enrichedSolvedProblems]);

  const filtered = useMemo(
    () =>
      filterAndSortSolvedProblems(enrichedSolvedProblems, {
        searchQuery,
        topicSlug,
        difficulty,
        completionMethod,
        sortBy,
      }),
    [enrichedSolvedProblems, searchQuery, topicSlug, difficulty, completionMethod, sortBy]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / SOLVED_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * SOLVED_PAGE_SIZE;
    return filtered.slice(start, start + SOLVED_PAGE_SIZE);
  }, [filtered, safePage]);

  if (enrichedSolvedProblems.length === 0) {
    return (
      <div className="profile-tab-panel">
        <ProfileEmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No solved problems yet."
          description={
            isOwnProfile
              ? 'Start practicing problems from the DSA Sheet to build your problem-solving history.'
              : 'This learner has not recorded any solved problems yet.'
          }
          actionLabel={isOwnProfile ? 'Explore topics' : undefined}
          actionTo={isOwnProfile ? '/topics' : undefined}
        />
      </div>
    );
  }

  return (
    <div className="profile-tab-panel">
      <SolvedProblemsToolbar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        topicSlug={topicSlug}
        onTopicChange={onTopicChange}
        topicOptions={topicOptions}
        difficulty={difficulty}
        onDifficultyChange={onDifficultyChange}
        completionMethod={completionMethod}
        onCompletionMethodChange={onCompletionMethodChange}
        sortBy={sortBy}
        onSortChange={onSortChange}
        onResetFilters={onResetFilters}
      />

      {filtered.length === 0 ? (
        <ProfileEmptyState
          icon={<SearchX className="w-5 h-5" />}
          title="No matching problems found."
          description="Try clearing your search query or adjusting topic, difficulty, and completion method filters."
          actionLabel="Clear filters"
          onAction={onResetFilters}
        />
      ) : (
        <section
          aria-label="Solved problems list"
          className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden"
        >
          <SolvedProblemsTable problems={paginated} />
          <ProfilePagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={SOLVED_PAGE_SIZE}
            noun="problems"
            onPageChange={setPage}
          />
        </section>
      )}
    </div>
  );
};
