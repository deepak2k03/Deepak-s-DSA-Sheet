import React from 'react';

const SKELETON_ROWS = Array.from({ length: 8 }, (_, idx) => idx);
const MOBILE_ROWS = Array.from({ length: 5 }, (_, idx) => idx);

/**
 * Prevents layout shift while topic problems load from the API.
 */
export const ProblemTableSkeleton: React.FC = () => {
    return (
        <div aria-busy="true" aria-label="Loading topic problems">
            {/* Desktop Table Skeleton */}
            <div className="hidden md:block rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] overflow-hidden">
                <div className="h-[46px] bg-[var(--detail-thead-bg)] border-b border-[var(--detail-border)] px-5 flex items-center gap-6">
                    <div className="h-3 w-4 rounded bg-[var(--detail-progress-track)] opacity-60" />
                    <div className="h-3 w-20 rounded bg-[var(--detail-progress-track)] opacity-60" />
                    <div className="h-3 w-28 rounded bg-[var(--detail-progress-track)] opacity-60 flex-1 max-w-[220px]" />
                    <div className="h-3 w-20 rounded bg-[var(--detail-progress-track)] opacity-60" />
                    <div className="h-3 w-14 rounded bg-[var(--detail-progress-track)] opacity-60" />
                </div>

                <div className="divide-y divide-[var(--detail-row-divider)] animate-pulse">
                    {SKELETON_ROWS.map((row) => (
                        <div
                            key={row}
                            className="h-[54px] px-5 flex items-center justify-between gap-4"
                        >
                            <div className="h-3.5 w-6 rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-[28px] w-[90px] rounded-[8px] bg-[var(--detail-progress-track)]" />
                            <div className="h-4 flex-1 max-w-[240px] rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-4 w-[110px] rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-[24px] w-[70px] rounded-[8px] bg-[var(--detail-progress-track)]" />
                            <div className="h-6 w-6 rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-6 w-6 rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-6 w-14 rounded bg-[var(--detail-progress-track)]" />
                        </div>
                    ))}
                </div>
            </div>

            {/* Mobile Card Skeleton */}
            <div className="md:hidden space-y-3 animate-pulse">
                {MOBILE_ROWS.map((row) => (
                    <div
                        key={row}
                        className="rounded-[14px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] p-4 space-y-3"
                    >
                        <div className="flex items-center justify-between">
                            <div className="h-3.5 w-28 rounded bg-[var(--detail-progress-track)]" />
                            <div className="h-5 w-16 rounded-[7px] bg-[var(--detail-progress-track)]" />
                        </div>
                        <div className="h-4 w-3/4 rounded bg-[var(--detail-progress-track)]" />
                        <div className="pt-3 border-t border-[var(--detail-row-divider)] flex items-center justify-between">
                            <div className="h-7 w-24 rounded-[8px] bg-[var(--detail-progress-track)]" />
                            <div className="h-7 w-28 rounded bg-[var(--detail-progress-track)]" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
