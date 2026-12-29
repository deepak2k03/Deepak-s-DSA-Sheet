import React from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import type { SolvedSortOrder } from '../../../utils/solvedProblemsUtils';

export interface SolvedTopicOption {
  slug: string;
  name: string;
  solvedCount: number;
}

interface SolvedProblemsToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  topicSlug: string;
  onTopicChange: (slug: string) => void;
  topicOptions: SolvedTopicOption[];
  difficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  onDifficultyChange: (level: 'All' | 'Easy' | 'Medium' | 'Hard') => void;
  completionMethod: 'all' | 'verified' | 'manual';
  onCompletionMethodChange: (method: 'all' | 'verified' | 'manual') => void;
  sortBy: SolvedSortOrder;
  onSortChange: (sort: SolvedSortOrder) => void;
  onResetFilters: () => void;
}

/**
 * Clean single horizontal toolbar combining search, topic, difficulty, completion method,
 * and deterministic sort selectors.
 */
export const SolvedProblemsToolbar: React.FC<SolvedProblemsToolbarProps> = ({
  searchQuery,
  onSearchChange,
  topicSlug,
  onTopicChange,
  topicOptions,
  difficulty,
  onDifficultyChange,
  completionMethod,
  onCompletionMethodChange,
  sortBy,
  onSortChange,
  onResetFilters,
}) => {
  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    topicSlug !== 'all' ||
    difficulty !== 'All' ||
    completionMethod !== 'all';

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[230px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-[17px] h-[17px] text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                onSearchChange('');
              }
            }}
            placeholder="Search solved problems..."
            aria-label="Search solved problems"
            className="w-full h-[46px] pl-10 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14.5px] text-[var(--prof-text-primary)] placeholder:text-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] focus:ring-1 focus:ring-[var(--prof-mint)]/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear solved problem search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* All topics dropdown */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter by topic"
            value={topicSlug}
            onChange={(e) => onTopicChange(e.target.value)}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="all">All topics</option>
            {topicOptions.map((topic) => (
              <option key={topic.slug} value={topic.slug}>
                {topic.name} ({topic.solvedCount})
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* All levels dropdown */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter by difficulty level"
            value={difficulty}
            onChange={(e) =>
              onDifficultyChange(e.target.value as 'All' | 'Easy' | 'Medium' | 'Hard')
            }
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="All">All levels</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* Completion method dropdown */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter by completion method"
            value={completionMethod}
            onChange={(e) =>
              onCompletionMethodChange(e.target.value as 'all' | 'verified' | 'manual')
            }
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="all">All methods</option>
            <option value="verified">Verified only</option>
            <option value="manual">Manual only</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* Sort order dropdown */}
        <div className="relative shrink-0">
          <select
            aria-label="Sort solved problems"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SolvedSortOrder)}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title_asc">Problem name A–Z</option>
            <option value="title_desc">Problem name Z–A</option>
            <option value="id_asc">Problem number ascending</option>
            <option value="id_desc">Problem number descending</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Contextual active filter pills */}
      {hasActiveFilter && (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <span className="text-[var(--prof-text-muted)]">Active filters:</span>

          {topicSlug !== 'all' && (
            <button
              type="button"
              onClick={() => onTopicChange('all')}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] px-2.5 py-1 text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)]"
            >
              <span>
                Topic: {topicOptions.find((t) => t.slug === topicSlug)?.name || topicSlug}
              </span>
              <X className="w-3 h-3" />
            </button>
          )}

          {difficulty !== 'All' && (
            <button
              type="button"
              onClick={() => onDifficultyChange('All')}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] px-2.5 py-1 text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)]"
            >
              <span>Level: {difficulty}</span>
              <X className="w-3 h-3" />
            </button>
          )}

          {completionMethod !== 'all' && (
            <button
              type="button"
              onClick={() => onCompletionMethodChange('all')}
              className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] px-2.5 py-1 text-[var(--prof-mint)]"
            >
              <span>Method: {completionMethod === 'verified' ? 'Verified' : 'Manual'}</span>
              <X className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={onResetFilters}
            className="text-[12.5px] font-medium text-[var(--prof-text-muted)] hover:text-[var(--prof-mint)] underline underline-offset-2 ml-1 transition-colors"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
};
