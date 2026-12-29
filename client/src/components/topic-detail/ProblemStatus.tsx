import React from 'react';
import { Check, Circle, Loader2, Shield } from 'lucide-react';
import type { ProblemDisplayStatus } from '../../utils/problemStatus';

interface ProblemStatusProps {
    status: ProblemDisplayStatus;
    problemTitle: string;
    platformLabel?: string;
    verifiedAt?: string | null;
    verifiedPlatforms?: string[];
    tooltip?: string;
    onToggleManual: () => void;
    onVerify: () => void;
}

const formatVerifiedDate = (iso?: string | null): string => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

/**
 * Renders the single authoritative problem status action/badge matching the
 * distinction between manual completion and external verification.
 */
export const ProblemStatus: React.FC<ProblemStatusProps> = ({
    status,
    problemTitle,
    platformLabel,
    verifiedAt,
    verifiedPlatforms = [],
    tooltip,
    onToggleManual,
    onVerify,
}) => {
    if (status === 'UNKNOWN') {
        return (
            <button
                type="button"
                disabled
                aria-label={`Loading status for ${problemTitle}`}
                className="inline-flex items-center justify-center h-[30px] w-[88px] rounded-[8px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] opacity-60 cursor-wait animate-pulse"
            >
                <span className="h-2.5 w-12 rounded bg-[var(--detail-progress-track)]" />
            </button>
        );
    }

    if (status === 'VERIFYING') {
        return (
            <button
                type="button"
                disabled
                aria-busy="true"
                aria-label={`Verifying ${problemTitle}`}
                className="inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-[8px] border border-[var(--detail-mint-border)] bg-[var(--detail-mint-tint)] text-[var(--detail-mint)] text-[12.5px] font-medium whitespace-nowrap cursor-wait"
            >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Verifying</span>
            </button>
        );
    }

    if (status === 'UPDATING') {
        return (
            <button
                type="button"
                disabled
                aria-busy="true"
                aria-label={`Updating progress for ${problemTitle}`}
                className="inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-[8px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] text-[var(--detail-text-muted)] text-[12.5px] font-medium whitespace-nowrap cursor-wait"
            >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Saving</span>
            </button>
        );
    }

    if (status === 'VERIFIED') {
        const formattedDate = formatVerifiedDate(verifiedAt);
        const platformsNote =
            verifiedPlatforms.length > 0
                ? ` on ${verifiedPlatforms.join(', ')}`
                : '';
        const dateNote = formattedDate ? ` (${formattedDate})` : '';
        const titleText =
            tooltip ||
            `Verified accepted submission${platformsNote}${dateNote}. Click to reset (requires solving again within 24 hours to re-verify).`;

        return (
            <button
                type="button"
                onClick={onToggleManual}
                title={titleText}
                aria-label={`Verified: ${problemTitle}. Click to reset completion.`}
                className="detail-status-pop group inline-flex items-center gap-1.5 h-[30px] px-1 rounded-[7px] text-[13.5px] font-semibold text-[var(--detail-mint)] hover:opacity-80 transition-opacity whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
            >
                <svg
                    viewBox="0 0 20 20"
                    className="w-[17px] h-[17px] shrink-0"
                    aria-hidden="true"
                >
                    <path
                        d="M10 1.75L3.25 4.4V9.35C3.25 13.72 6.13 17.71 10 18.75C13.87 17.71 16.75 13.72 16.75 9.35V4.4L10 1.75Z"
                        fill="currentColor"
                    />
                    <path
                        d="M7.2 10.15L9.1 12.05L13.1 8.05"
                        stroke="var(--detail-btn-text)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                    />
                </svg>
                <span>Verified</span>
            </button>
        );
    }

    if (status === 'MANUALLY_SOLVED') {
        return (
            <button
                type="button"
                onClick={onToggleManual}
                title={
                    tooltip ||
                    'Manually marked as completed (personal progress). Click to unmark.'
                }
                aria-label={`Completed manually: ${problemTitle}. Click to mark unsolved.`}
                className="detail-status-pop group inline-flex items-center gap-1.5 h-[30px] px-1 rounded-[7px] text-[13.5px] font-medium text-[var(--detail-text-primary)] hover:text-[var(--detail-text-muted)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
            >
                <Check
                    className="w-[15px] h-[15px] text-[var(--detail-text-primary)] group-hover:text-[var(--detail-text-muted)] shrink-0 transition-colors"
                    strokeWidth={2.4}
                    aria-hidden="true"
                />
                <span>Manual</span>
            </button>
        );
    }

    if (status === 'VERIFICATION_REQUIRED') {
        return (
            <button
                type="button"
                onClick={onVerify}
                title={
                    tooltip ||
                    `Solve on ${platformLabel || 'the platform'} within the last 24 hours, then click Verify.`
                }
                aria-label={`Verify ${problemTitle} submission on ${platformLabel || 'platform'}`}
                className="group inline-flex items-center justify-center gap-1.5 h-[30px] px-3 rounded-[8px] border border-[var(--detail-input-border)] bg-[var(--detail-progress-bg)] text-[13px] font-medium text-[var(--detail-text-primary)] hover:border-[var(--detail-mint)] hover:text-[var(--detail-mint)] hover:bg-[var(--detail-mint-tint)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
            >
                <Shield
                    className="w-3.5 h-3.5 text-[var(--detail-text-muted)] group-hover:text-[var(--detail-mint)] shrink-0 transition-colors"
                    strokeWidth={2}
                    aria-hidden="true"
                />
                <span>Verify</span>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={onToggleManual}
            title={tooltip || 'Mark problem as done manually'}
            aria-label={`Mark ${problemTitle} as completed manually`}
            className="group inline-flex items-center justify-center gap-1.5 h-[30px] px-2.5 rounded-[8px] border border-[var(--detail-input-border)] bg-[var(--detail-progress-bg)] text-[13px] font-medium text-[var(--detail-text-primary)] hover:border-[var(--detail-mint)] hover:text-[var(--detail-mint)] hover:bg-[var(--detail-mint-tint)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
        >
            <Circle
                className="w-3.5 h-3.5 text-[var(--detail-text-muted)] group-hover:text-[var(--detail-mint)] shrink-0 transition-colors"
                strokeWidth={2}
                aria-hidden="true"
            />
            <span>Mark done</span>
        </button>
    );
};
