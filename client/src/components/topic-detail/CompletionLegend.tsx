import React from 'react';
import { Check, Shield } from 'lucide-react';

interface CompletionLegendProps {
    visibleCount: number;
    totalCount: number;
    isFiltered: boolean;
}

/**
 * Displays filtered/total problem counts alongside the manual vs verified legend.
 */
export const CompletionLegend: React.FC<CompletionLegendProps> = ({
    visibleCount,
    totalCount,
    isFiltered,
}) => {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 py-1">
            <div className="text-[14.5px] sm:text-[15px] text-[var(--detail-text-secondary)]">
                {isFiltered ? (
                    <>
                        <span className="font-bold text-[var(--detail-text-primary)] tabular-nums">
                            {visibleCount}
                        </span>
                        <span className="text-[var(--detail-text-muted)]">
                            {' '}
                            of{' '}
                            <span className="tabular-nums font-medium text-[var(--detail-text-secondary)]">
                                {totalCount}
                            </span>{' '}
                            {totalCount === 1 ? 'problem' : 'problems'}
                        </span>
                    </>
                ) : (
                    <>
                        <span className="font-bold text-[var(--detail-text-primary)] tabular-nums">
                            {totalCount}
                        </span>{' '}
                        <span className="font-semibold text-[var(--detail-text-primary)]">
                            {totalCount === 1 ? 'problem' : 'problems'}
                        </span>
                    </>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-5 text-[13px] text-[var(--detail-text-secondary)]">
                <span
                    className="inline-flex items-center gap-1.5 cursor-default"
                    title="Problems without automated platform verification can be ticked manually for personal progress."
                >
                    <Check
                        className="w-3.5 h-3.5 text-[var(--detail-text-primary)]"
                        strokeWidth={2.3}
                        aria-hidden="true"
                    />
                    <span>Mark manually</span>
                </span>
                <span
                    className="inline-flex items-center gap-1.5 cursor-default"
                    title="LeetCode, GeeksforGeeks, and Codeforces problems require submitting an accepted solution within the last 24 hours and verifying here."
                >
                    <Shield
                        className="w-3.5 h-3.5 text-[var(--detail-text-muted)]"
                        strokeWidth={2}
                        aria-hidden="true"
                    />
                    <span>Verification required</span>
                </span>
            </div>
        </div>
    );
};
