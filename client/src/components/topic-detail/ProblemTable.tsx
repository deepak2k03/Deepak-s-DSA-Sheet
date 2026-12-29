import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, FileText, PlayCircle, Star, Youtube } from 'lucide-react';
import { PlatformIndicator, type ExternalReferenceItem } from './PlatformIndicator';
import { ProblemStatus } from './ProblemStatus';
import type { ProblemDisplayStatus } from '../../utils/problemStatus';

export interface TopicProblemRowItem {
    id: number;
    title: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    link?: string;
    yt_link?: string;
    visualizerSlug?: string;
    externalReferences?: ExternalReferenceItem[];
    displayStatus: ProblemDisplayStatus;
    platformLabel: string;
    verifiedAt?: string | null;
    verifiedPlatforms?: string[];
    statusTooltip?: string;
    hasNote: boolean;
    isRevised: boolean;
    isRevisionPending?: boolean;
    canonicalNumber: number;
}

interface ProblemTableProps {
    problems: TopicProblemRowItem[];
    topicSlug: string;
    highlightedProblemId: number | null;
    activeNoteProblemId: number | null;
    onToggleManual: (problemId: number) => void;
    onVerify: (problemId: number) => void;
    onToggleRevision: (problemId: number) => void;
    onOpenNotes: (problemId: number, triggerEl: HTMLButtonElement | null) => void;
}

const getDifficultyPillStyle = (difficulty: 'Easy' | 'Medium' | 'Hard') => {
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
 * Primary desktop semantic problem table featuring canonical numbering,
 * dual manual/verified status controls, platform badges, notes, revision star,
 * and learning resources.
 */
export const ProblemTable: React.FC<ProblemTableProps> = ({
    problems,
    topicSlug,
    highlightedProblemId,
    activeNoteProblemId,
    onToggleManual,
    onVerify,
    onToggleRevision,
    onOpenNotes,
}) => {
    return (
        <div className="hidden md:block rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-table-bg)] overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full border-collapse table-fixed min-w-[760px]">
                    <thead>
                        <tr className="bg-[var(--detail-thead-bg)] border-b border-[var(--detail-border)] text-left text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--detail-text-muted)]">
                            <th scope="col" className="w-[54px] py-3.5 pl-5 pr-2">
                                #
                            </th>
                            <th scope="col" className="w-[144px] py-3.5 px-3">
                                Status
                            </th>
                            <th scope="col" className="w-[30%] py-3.5 px-3">
                                Problem
                            </th>
                            <th scope="col" className="w-[170px] py-3.5 px-3">
                                Platform
                            </th>
                            <th scope="col" className="w-[116px] py-3.5 px-3">
                                Level
                            </th>
                            <th scope="col" className="w-[80px] py-3.5 px-2 text-center">
                                Notes
                            </th>
                            <th scope="col" className="w-[80px] py-3.5 px-2 text-center">
                                Revise
                            </th>
                            <th scope="col" className="w-[118px] py-3.5 pl-2 pr-5 text-right">
                                Resources
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--detail-row-divider)]">
                        {problems.map((problem) => {
                            const isHighlighted = problem.id === highlightedProblemId;
                            const isNotesActive = problem.id === activeNoteProblemId;
                            const hasProblemLink = Boolean(
                                problem.link && problem.link.trim() && problem.link.trim() !== '#'
                            );
                            const hasYtLink = Boolean(
                                problem.yt_link &&
                                    problem.yt_link.trim() &&
                                    problem.yt_link.trim() !== '#'
                            );
                            const levelStyle = getDifficultyPillStyle(problem.difficulty);

                            return (
                                <tr
                                    key={problem.id}
                                    data-problem-id={problem.id}
                                    className={`scroll-mt-24 transition-colors duration-150 ${
                                        isHighlighted
                                            ? 'bg-[var(--detail-highlight-bg)] hover:bg-[var(--detail-highlight-bg)]'
                                            : 'hover:bg-[var(--detail-row-hover)]'
                                    }`}
                                >
                                    {/* # */}
                                    <td
                                        style={
                                            isHighlighted
                                                ? { boxShadow: 'inset 3px 0 0 var(--detail-mint)' }
                                                : undefined
                                        }
                                        className="py-3.5 pl-5 pr-2 text-[13.5px] font-medium text-[var(--detail-text-muted)] tabular-nums"
                                    >
                                        {problem.canonicalNumber}
                                    </td>

                                    {/* STATUS */}
                                    <td className="py-3 px-3 align-middle">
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
                                    </td>

                                    {/* PROBLEM */}
                                    <td className="py-3.5 px-3 align-middle">
                                        {hasProblemLink ? (
                                            <a
                                                href={problem.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-block max-w-full text-[15px] font-semibold text-[var(--detail-text-primary)] hover:text-[var(--detail-mint)] transition-colors leading-snug rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                                            >
                                                {problem.title}
                                            </a>
                                        ) : (
                                            <span className="inline-block max-w-full text-[15px] font-semibold text-[var(--detail-text-primary)] leading-snug">
                                                {problem.title}
                                            </span>
                                        )}
                                    </td>

                                    {/* PLATFORM */}
                                    <td className="py-3.5 px-3 align-middle">
                                        <PlatformIndicator
                                            link={problem.link}
                                            externalReferences={problem.externalReferences}
                                        />
                                    </td>

                                    {/* LEVEL */}
                                    <td className="py-3.5 px-3 align-middle">
                                        <span
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12.5px] font-semibold whitespace-nowrap ${levelStyle.badgeClass}`}
                                        >
                                            <span
                                                className="w-[7px] h-[7px] rounded-full shrink-0"
                                                style={{ backgroundColor: levelStyle.dotColor }}
                                                aria-hidden="true"
                                            />
                                            <span>{problem.difficulty}</span>
                                        </span>
                                    </td>

                                    {/* NOTES */}
                                    <td className="py-3 px-2 align-middle text-center">
                                        <button
                                            type="button"
                                            onClick={(e) => onOpenNotes(problem.id, e.currentTarget)}
                                            aria-label={
                                                problem.hasNote
                                                    ? `View or edit notes for ${problem.title}`
                                                    : `Add notes for ${problem.title}`
                                            }
                                            aria-expanded={isNotesActive}
                                            title={
                                                problem.hasNote ? 'Edit personal notes' : 'Add personal note'
                                            }
                                            className={`relative inline-flex items-center justify-center w-8 h-8 rounded-[8px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] ${
                                                problem.hasNote || isNotesActive
                                                    ? 'text-[var(--detail-text-primary)] bg-[var(--detail-row-hover)] hover:text-[var(--detail-mint)]'
                                                    : 'text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)]'
                                            }`}
                                        >
                                            <FileText className="w-[17px] h-[17px]" strokeWidth={1.8} />
                                            {problem.hasNote && (
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute top-1.5 right-1.5 w-[6px] h-[6px] rounded-full bg-[var(--detail-mint)]"
                                                />
                                            )}
                                        </button>
                                    </td>

                                    {/* REVISE */}
                                    <td className="py-3 px-2 align-middle text-center">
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
                                            title={
                                                problem.isRevised
                                                    ? 'Remove from revision list'
                                                    : 'Mark for revision'
                                            }
                                            className={`inline-flex items-center justify-center w-8 h-8 rounded-[8px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] disabled:opacity-50 ${
                                                problem.isRevised
                                                    ? 'text-[var(--detail-star)] hover:bg-[var(--detail-row-hover)]'
                                                    : 'text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)]'
                                            }`}
                                        >
                                            <Star
                                                className={`w-[17px] h-[17px] ${
                                                    problem.isRevised
                                                        ? 'detail-star-pop fill-[var(--detail-star)] text-[var(--detail-star)]'
                                                        : ''
                                                }`}
                                                strokeWidth={1.8}
                                            />
                                        </button>
                                    </td>

                                    {/* RESOURCES */}
                                    <td className="py-3 pl-2 pr-5 align-middle text-right">
                                        <div className="inline-flex items-center justify-end gap-2">
                                            {hasYtLink && (
                                                <a
                                                    href={problem.yt_link}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`Watch video explanation for ${problem.title}`}
                                                    title="Watch video explanation"
                                                    className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                                                >
                                                    <Youtube className="w-[17px] h-[17px]" strokeWidth={1.8} />
                                                </a>
                                            )}
                                            <Link
                                                to={`/problem/${problem.id}/solution`}
                                                state={{ topicSlug }}
                                                aria-label={`View editorial and code solution for ${problem.title}`}
                                                title="Code & Editorial"
                                                className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                                            >
                                                <Code2 className="w-[17px] h-[17px]" strokeWidth={1.9} />
                                            </Link>
                                            {problem.visualizerSlug && (
                                                <Link
                                                    to={`/visualizers/${problem.visualizerSlug}`}
                                                    aria-label={`Open interactive visualizer for ${problem.title}`}
                                                    title="Open Interactive Visualizer"
                                                    className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-[var(--detail-mint)] hover:bg-[var(--detail-mint-tint)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                                                >
                                                    <PlayCircle className="w-[17px] h-[17px]" strokeWidth={1.9} />
                                                </Link>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
