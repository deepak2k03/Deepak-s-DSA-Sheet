import React from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import type { ProfileSheetProgressStats } from '../../../utils/solvedProblemsUtils';

interface SheetProgressPanelProps {
  stats: ProfileSheetProgressStats;
  onFilterSolvedTab: (filters: {
    difficulty?: 'All' | 'Easy' | 'Medium' | 'Hard';
    completionMethod?: 'all' | 'verified' | 'manual';
  }) => void;
}

const DIFFICULTIES: Array<{
  key: 'Easy' | 'Medium' | 'Hard';
  barVar: string;
}> = [
  { key: 'Easy', barVar: 'var(--prof-easy)' },
  { key: 'Medium', barVar: 'var(--prof-medium)' },
  { key: 'Hard', barVar: 'var(--prof-hard)' },
];

/**
 * Left Overview card displaying total sheet completion, interactive
 * Easy/Medium/Hard progress bars, and verified/manual drill-downs.
 */
export const SheetProgressPanel: React.FC<SheetProgressPanelProps> = ({
  stats,
  onFilterSolvedTab,
}) => {
  return (
    <section
      aria-label="Sheet progress"
      className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-5 flex flex-col justify-between h-full"
    >
      <div>
        {/* Panel Title & Overall % */}
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[18px] sm:text-[19px] leading-tight font-semibold text-[var(--prof-text-primary)] tracking-[-0.015em]">
            Sheet progress
          </h2>
          <span className="text-[15px] font-semibold tabular-nums text-[var(--prof-mint)]">
            {stats.overallPercentage}%
          </span>
        </div>

        {/* Hero Count */}
        <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
          <span className="text-[28px] font-bold leading-none tracking-[-0.03em] text-[var(--prof-text-primary)]">
            {stats.totalSolved}
          </span>
          <span className="text-[16px] font-medium text-[var(--prof-text-muted)]">
            / {stats.totalProblems}
          </span>
        </div>

        {/* Difficulty Breakdown Bars */}
        <div className="mt-3 space-y-2">
          {DIFFICULTIES.map(({ key, barVar }) => {
            const bucket = stats[key];
            const isEmpty = bucket.total <= 0;

            if (isEmpty) {
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
                    <span className="font-medium text-[var(--prof-text-secondary)]">{key}</span>
                    <span className="text-[12.5px] text-[var(--prof-text-muted)]">No problems</span>
                  </div>
                  <div className="h-[6px] w-full rounded-full bg-[var(--prof-track)]" />
                </div>
              );
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => onFilterSolvedTab({ difficulty: key, completionMethod: 'all' })}
                aria-label={`View ${key} solved problems (${bucket.solved} of ${bucket.total})`}
                className="group block w-full text-left rounded-[8px] px-2 py-0.5 -mx-2 -my-0.5 hover:bg-[var(--prof-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
              >
                <div className="flex items-baseline justify-between gap-2 text-[13.5px] tabular-nums">
                  <span className="font-medium text-[var(--prof-text-secondary)] group-hover:text-[var(--prof-text-primary)] transition-colors">
                    {key}
                  </span>
                  <span>
                    <strong className="font-semibold text-[var(--prof-text-primary)]">
                      {bucket.solved}
                    </strong>
                    <span className="text-[var(--prof-text-muted)] font-normal">
                      {' '}
                      / {bucket.total} ({bucket.percentage}%)
                    </span>
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={bucket.percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1 h-[6px] w-full overflow-hidden rounded-full bg-[var(--prof-track)]"
                >
                  <div
                    className={`h-full rounded-full ${
                      bucket.ratio > 0 ? 'transition-[width] duration-600 ease-out' : ''
                    }`}
                    style={{
                      width: `${bucket.ratio}%`,
                      backgroundColor: barVar,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer: Verified & Manual counts without repeating Total */}
      <div className="mt-3 pt-2.5 border-t border-[var(--prof-divider)] flex flex-wrap items-center gap-5 text-[13.5px]">
        <button
          type="button"
          onClick={() => onFilterSolvedTab({ difficulty: 'All', completionMethod: 'verified' })}
          className="inline-flex items-center gap-2 font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-mint)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
        >
          <ShieldCheck className="w-4 h-4 text-[var(--prof-mint)] shrink-0" aria-hidden="true" />
          <span className="tabular-nums">{stats.verifiedCount} verified</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterSolvedTab({ difficulty: 'All', completionMethod: 'manual' })}
          className="inline-flex items-center gap-2 font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
        >
          <Check className="w-4 h-4 text-[var(--prof-mint)] shrink-0" strokeWidth={2.3} aria-hidden="true" />
          <span className="tabular-nums">{stats.manualCount} manual</span>
        </button>
      </div>
    </section>
  );
};
