import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FolderOpen, RotateCcw, SearchX, Star } from 'lucide-react';

export type ProblemEmptyVariant =
    | 'empty-topic'
    | 'all-solved'
    | 'no-revision'
    | 'no-matches';

interface ProblemEmptyStateProps {
    variant: ProblemEmptyVariant;
    revisionCount?: number;
    onClearFilters: () => void;
    onShowRevision?: () => void;
}

/**
 * Contextual empty states distinguishing empty topics, completed tracks,
 * empty revision queues, and zero-match search/filter queries.
 */
export const ProblemEmptyState: React.FC<ProblemEmptyStateProps> = ({
    variant,
    revisionCount = 0,
    onClearFilters,
    onShowRevision,
}) => {
    if (variant === 'empty-topic') {
        return (
            <div className="rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] px-6 py-14 text-center">
                <div className="mx-auto mb-4 w-11 h-11 rounded-[12px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] flex items-center justify-center text-[var(--detail-text-muted)]">
                    <FolderOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-[18px] font-semibold text-[var(--detail-text-primary)] mb-1.5">
                    No problems in this track yet
                </h2>
                <p className="text-[14px] text-[var(--detail-text-muted)] max-w-md mx-auto mb-5">
                    Problems for this topic have not been added yet. Explore other curriculum tracks in the meantime.
                </p>
                <Link
                    to="/topics"
                    className="inline-flex items-center justify-center h-[38px] px-4 rounded-[10px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] text-[13.5px] font-semibold text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)] transition-colors"
                >
                    Browse topics
                </Link>
            </div>
        );
    }

    if (variant === 'all-solved') {
        return (
            <div className="rounded-[16px] border border-[var(--detail-mint-border)] bg-[var(--detail-progress-bg)] px-6 py-14 text-center">
                <div className="mx-auto mb-4 w-11 h-11 rounded-[12px] border border-[var(--detail-mint-border)] bg-[var(--detail-mint-tint)] flex items-center justify-center text-[var(--detail-mint)]">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-[18px] font-semibold text-[var(--detail-text-primary)] mb-1.5">
                    All problems completed
                </h2>
                <p className="text-[14px] text-[var(--detail-text-muted)] max-w-md mx-auto mb-5">
                    You have solved every problem in this track. Revisit starred questions or switch filters to review completed problems.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                    {revisionCount > 0 && onShowRevision && (
                        <button
                            type="button"
                            onClick={onShowRevision}
                            className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--detail-btn-bg)] hover:bg-[var(--detail-btn-hover)] text-[var(--detail-btn-text)] text-[13.5px] font-semibold transition-colors"
                        >
                            <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                            <span>Start revision ({revisionCount})</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClearFilters}
                        className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[10px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] text-[13.5px] font-medium text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)] transition-colors"
                    >
                        <span>Show all problems</span>
                    </button>
                </div>
            </div>
        );
    }

    if (variant === 'no-revision') {
        return (
            <div className="rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] px-6 py-14 text-center">
                <div className="mx-auto mb-4 w-11 h-11 rounded-[12px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] flex items-center justify-center text-[var(--detail-star)]">
                    <Star className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-[18px] font-semibold text-[var(--detail-text-primary)] mb-1.5">
                    No problems marked for revision
                </h2>
                <p className="text-[14px] text-[var(--detail-text-muted)] max-w-md mx-auto mb-5">
                    Star any problem in the table to build a focused revision queue for this topic.
                </p>
                <button
                    type="button"
                    onClick={onClearFilters}
                    className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[10px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] text-[13.5px] font-semibold text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)] transition-colors"
                >
                    <span>Show all problems</span>
                </button>
            </div>
        );
    }

    return (
        <div className="rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] px-6 py-14 text-center">
            <div className="mx-auto mb-4 w-11 h-11 rounded-[12px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] flex items-center justify-center text-[var(--detail-text-muted)]">
                <SearchX className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-[18px] font-semibold text-[var(--detail-text-primary)] mb-1.5">
                No matching problems
            </h2>
            <p className="text-[14px] text-[var(--detail-text-muted)] max-w-md mx-auto mb-5">
                No problems in this topic match your active search query or filters.
            </p>
            <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--detail-btn-bg)] hover:bg-[var(--detail-btn-hover)] text-[var(--detail-btn-text)] text-[13.5px] font-semibold transition-colors"
            >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear filters</span>
            </button>
        </div>
    );
};
