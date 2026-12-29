import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getVisibleSubmissionPages } from '../../../utils/submissionHistory';

interface ProfilePaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  noun?: string;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
}

/**
 * Reusable compact pagination bar showing "1-10 of 26" range and accessible page buttons.
 */
export const ProfilePagination: React.FC<ProfilePaginationProps> = ({
  page,
  totalPages,
  totalItems,
  pageSize,
  noun = 'items',
  loading = false,
  onPageChange,
}) => {
  if (totalItems === 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalItems);
  const tokens = getVisibleSubmissionPages(page, safeTotalPages);

  return (
    <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--prof-divider)] bg-[var(--prof-panel-bg)] flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13.5px] font-medium text-[var(--prof-text-muted)] tabular-nums">
        {startIdx}–{endIdx} of {totalItems} {noun}
      </p>

      {safeTotalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="h-[34px] w-[34px] rounded-[8px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] flex items-center justify-center text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {tokens.map((token) =>
            typeof token === 'number' ? (
              <button
                key={token}
                type="button"
                disabled={loading}
                onClick={() => onPageChange(token)}
                aria-label={`Page ${token}`}
                aria-current={token === page ? 'page' : undefined}
                className={`h-[34px] min-w-[34px] px-2.5 rounded-[8px] text-[13px] font-semibold tabular-nums transition-colors ${
                  token === page
                    ? 'border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] text-[var(--prof-mint)]'
                    : 'border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)]'
                }`}
              >
                {token}
              </button>
            ) : (
              <span
                key={token}
                aria-hidden="true"
                className="px-1 text-[13px] text-[var(--prof-text-muted)] select-none"
              >
                ...
              </span>
            )
          )}

          <button
            type="button"
            disabled={loading || page >= safeTotalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="h-[34px] w-[34px] rounded-[8px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] flex items-center justify-center text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      )}
    </div>
  );
};
