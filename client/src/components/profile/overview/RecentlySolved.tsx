import React from 'react';
import { ArrowRight, ArrowUpRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EnrichedSolvedProblem } from '../../../utils/solvedProblemsUtils';
import { formatSolvedDate, formatTimestampTooltip } from '../../../utils/profileDateFormatting';
import { DifficultyIndicator } from '../shared/DifficultyIndicator';
import { ProfileEmptyState } from '../shared/ProfileEmptyState';

interface RecentlySolvedProps {
  problems: EnrichedSolvedProblem[];
  totalSolvedCount: number;
  isOwnProfile: boolean;
  onViewAll: () => void;
}

/**
 * Full-width borderless list displaying up to the 5 most recently solved unique problems.
 */
export const RecentlySolved: React.FC<RecentlySolvedProps> = ({
  problems,
  totalSolvedCount,
  isOwnProfile,
  onViewAll,
}) => {
  const recentFive = problems.slice(0, 5);

  return (
    <section
      aria-label="Recently solved problems"
      className="mt-5 rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[var(--prof-divider)] flex items-center justify-between gap-4">
        <h2 className="text-[18px] sm:text-[19px] leading-tight font-semibold tracking-[-0.015em] text-[var(--prof-text-primary)]">
          Recently solved
        </h2>
        {totalSolvedCount > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--prof-mint)] hover:text-[var(--prof-mint-hover)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {recentFive.length === 0 ? (
        <div className="px-5 py-8">
          <ProfileEmptyState
            variant="embedded"
            icon={<BookOpen className="w-5 h-5" />}
            title={isOwnProfile ? 'Your learning journey starts here' : 'No problems solved yet'}
            description={
              isOwnProfile
                ? 'Start practicing problems from the DSA Sheet to see your recent progress here.'
                : 'This learner has not recorded any solved problems yet.'
            }
            actionLabel="Explore topics"
            actionTo="/topics"
          />
        </div>
      ) : (
        <div className="divide-y divide-[var(--prof-divider)]">
          {recentFive.map((item) => {
            const hasLink = Boolean(item.link && item.link.trim() && item.link.trim() !== '#');
            return (
              <div
                key={item.id}
                className="px-5 py-3.5 hover:bg-[var(--prof-row-hover)] transition-colors grid grid-cols-1 md:grid-cols-[minmax(0,2.2fr)_minmax(110px,1fr)_105px_120px_90px] items-center gap-2 md:gap-4"
              >
                {/* Problem Title */}
                <div className="min-w-0">
                  {hasLink ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[14.5px] sm:text-[15px] font-medium text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors truncate block"
                    >
                      {item.title}
                    </a>
                  ) : (
                    <span className="text-[14.5px] sm:text-[15px] font-medium text-[var(--prof-text-primary)] truncate block">
                      {item.title}
                    </span>
                  )}
                </div>

                {/* Metadata row on mobile, explicit columns on desktop */}
                <div className="flex flex-wrap items-center gap-3 md:contents text-[13.5px]">
                  <Link
                    to={`/topic/${item.topicSlug}`}
                    className="text-[13.5px] text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors truncate"
                  >
                    {item.topicName}
                  </Link>

                  <DifficultyIndicator difficulty={item.difficulty} />

                  <span
                    className="text-[13.5px] text-[var(--prof-text-muted)] tabular-nums"
                    title={formatTimestampTooltip(item.solvedAt) || undefined}
                  >
                    {formatSolvedDate(item.solvedAt)}
                  </span>

                  <div className="ml-auto md:ml-0 md:text-right">
                    <Link
                      to={`/problem/${item.id}/solution`}
                      className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[var(--prof-mint)] hover:text-[var(--prof-mint-hover)] transition-colors whitespace-nowrap"
                    >
                      <span>Solution</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
