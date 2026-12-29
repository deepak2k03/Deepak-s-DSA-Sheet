import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, FileText, PlayCircle, Star, Youtube } from 'lucide-react';
import { PlatformIndicator } from './PlatformIndicator';
import { ProblemStatus } from './ProblemStatus';
import type { TopicProblemRowItem } from './ProblemTable';

interface ProblemMobileCardProps {
    problem: TopicProblemRowItem;
    topicSlug: string;
    isHighlighted: boolean;
    isNotesActive: boolean;
    onToggleManual: (problemId: number) => void;
    onVerify: (problemId: number) => void;
    onToggleRevision: (problemId: number) => void;
    onOpenNotes: (problemId: number, triggerEl: HTMLButtonElement | null) => void;
}

const getDifficultyBadgeStyle = (difficulty: 'Easy' | 'Medium' | 'Hard') => {
    if (difficulty === 'Easy') {
        return {
            badgeClass: 'bg-[var(--detail-easy-bg)] text-[var(--detail-easy)]',
            dotColor: 'var(--detail-easy)',
        };
    }
    if (difficulty === 'Medium') {
        return {
            badgeClass: 'bg-[var(--detail-medium-bg)] text-[var(--detail-medium)]',
            dotColor: 'var(--detail-medium)',
        };
    }
    return {
        badgeClass: 'bg-[var(--detail-hard-bg)] text-[var(--detail-hard)]',
        dotColor: 'var(--detail-hard)',
    };
};

/**
 * Mobile responsive card preserving status controls, platform badge,
 * difficulty indicator, notes, revision star, and problem resource links.
 */
export const ProblemMobileCard: React.FC<ProblemMobileCardProps> = ({
    problem,
    topicSlug,
    isHighlighted,
    isNotesActive,
    onToggleManual,
    onVerify,
    onToggleRevision,
    onOpenNotes,
}) => {
    const hasProblemLink = Boolean(
        problem.link && problem.link.trim() && problem.link.trim() !== '#'
    );
    const hasYtLink = Boolean(
        problem.yt_link && problem.yt_link.trim() && problem.yt_link.trim() !== '#'
    );
    const levelStyle = getDifficultyBadgeStyle(problem.difficulty);

    return (
        <article
            data-problem-id={problem.id}
            style={
                isHighlighted
                    ? { boxShadow: 'inset 3px 0 0 var(--detail-mint)' }
                    : undefined
            }
            className={`scroll-mt-24 rounded-[14px] border border-[var(--detail-border)] p-4 transition-colors ${
                isHighlighted
                    ? 'bg-[var(--detail-highlight-bg)]'
                    : 'bg-[var(--detail-table-bg)] hover:bg-[var(--detail-row-hover)]'
            }`}
        >
            {/* Metadata row */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[12.5px] font-mono font-medium text-[var(--detail-text-muted)] tabular-nums shrink-0">
                        #{problem.canonicalNumber}
                    </span>
                    <PlatformIndicator
                        link={problem.link}
                        externalReferences={problem.externalReferences}
                        compact
                    />
                </div>

                <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[7px] text-[12px] font-semibold shrink-0 ${levelStyle.badgeClass}`}
                >
                    <span
                        className="w-[6px] h-[6px] rounded-full shrink-0"
                        style={{ backgroundColor: levelStyle.dotColor }}
                        aria-hidden="true"
                    />
                    <span>{problem.difficulty}</span>
                </span>
            </div>

            {/* Problem title */}
            <div className="mb-3.5">
                {hasProblemLink ? (
                    <a
                        href={problem.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[15.5px] font-semibold text-[var(--detail-text-primary)] hover:text-[var(--detail-mint)] transition-colors leading-snug block"
                    >
                        {problem.title}
                    </a>
                ) : (
                    <span className="text-[15.5px] font-semibold text-[var(--detail-text-primary)] leading-snug block">
                        {problem.title}
                    </span>
                )}
            </div>

            {/* Status + Actions footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--detail-row-divider)]">
                <ProblemStatus
                    status={problem.displayStatus}
                    problemTitle={problem.title}
                    platformLabel={problem.platformLabel}
                    verifiedAt={problem.verifiedAt}
                    verifiedPlatforms={problem.verifiedPlatforms}
                    tooltip={problem.statusTooltip}
                    onToggleManual={() => onToggleManual(problem.id)}
                    onVerify={() => onVerify(problem.id)}
                />

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={(e) => onOpenNotes(problem.id, e.currentTarget)}
                        aria-label={
                            problem.hasNote
                                ? `Edit notes for ${problem.title}`
                                : `Add notes for ${problem.title}`
                        }
                        aria-expanded={isNotesActive}
                        className={`relative inline-flex items-center justify-center w-8 h-8 rounded-[8px] transition-colors ${
                            problem.hasNote || isNotesActive
                                ? 'text-[var(--detail-text-primary)] bg-[var(--detail-row-hover)]'
                                : 'text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)]'
                        }`}
                    >
                        <FileText className="w-[16px] h-[16px]" strokeWidth={1.8} />
                        {problem.hasNote && (
                            <span
                                aria-hidden="true"
                                className="absolute top-1.5 right-1.5 w-[5px] h-[5px] rounded-full bg-[var(--detail-mint)]"
                            />
                        )}
                    </button>

                    <button
                        type="button"
                        disabled={problem.isRevisionPending}
                        onClick={() => onToggleRevision(problem.id)}
                        aria-pressed={problem.isRevised}
                        aria-label={
                            problem.isRevised
                                ? `Remove ${problem.title} from revision`
                                : `Mark ${problem.title} for revision`
                        }
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-[8px] transition-colors disabled:opacity-50 ${
                            problem.isRevised
                                ? 'text-[var(--detail-star)]'
                                : 'text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)]'
                        }`}
                    >
                        <Star
                            className={`w-[16px] h-[16px] ${
                                problem.isRevised
                                    ? 'detail-star-pop fill-[var(--detail-star)] text-[var(--detail-star)]'
                                    : ''
                            }`}
                            strokeWidth={1.8}
                        />
                    </button>

                    {hasYtLink && (
                        <a
                            href={problem.yt_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Watch video explanation for ${problem.title}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] transition-colors"
                        >
                            <Youtube className="w-[16px] h-[16px]" strokeWidth={1.8} />
                        </a>
                    )}

                    <Link
                        to={`/problem/${problem.id}/solution`}
                        state={{ topicSlug }}
                        aria-label={`View code solution for ${problem.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] transition-colors"
                    >
                        <Code2 className="w-[16px] h-[16px]" strokeWidth={1.9} />
                    </Link>

                    {problem.visualizerSlug && (
                        <Link
                            to={`/visualizers/${problem.visualizerSlug}`}
                            aria-label={`Open visualizer for ${problem.title}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-mint)]"
                        >
                            <PlayCircle className="w-[16px] h-[16px]" strokeWidth={1.9} />
                        </Link>
                    )}
                </div>
            </div>
        </article>
    );
};
