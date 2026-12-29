import React, { useEffect, useRef, useState } from 'react';
import {
    Check,
    CheckCircle2,
    ChevronDown,
    Circle,
    CircleDot,
    ListFilter,
    Search,
    Shield,
    ShieldCheck,
    SlidersHorizontal,
    Star,
    X,
} from 'lucide-react';
import type { TopicCompletionFilter } from '../../utils/topicDetailUtils';

export type TopicDifficultyFilter = 'All' | 'Easy' | 'Medium' | 'Hard';

interface StatusOption {
    value: TopicCompletionFilter;
    label: string;
    icon: React.ReactNode;
}

const STATUS_OPTIONS: StatusOption[] = [
    {
        value: 'all',
        label: 'All statuses',
        icon: <ListFilter className="w-3.5 h-3.5" />,
    },
    {
        value: 'unsolved',
        label: 'Unsolved',
        icon: <Circle className="w-3.5 h-3.5" />,
    },
    {
        value: 'solved',
        label: 'Solved (All)',
        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
    {
        value: 'verified',
        label: 'Verified',
        icon: <ShieldCheck className="w-3.5 h-3.5" />,
    },
    {
        value: 'manual',
        label: 'Manual',
        icon: <Check className="w-3.5 h-3.5" />,
    },
    {
        value: 'verification_required',
        label: 'Verification required',
        icon: <Shield className="w-3.5 h-3.5" />,
    },
    {
        value: 'manual_available',
        label: 'Manual available',
        icon: <CircleDot className="w-3.5 h-3.5" />,
    },
];

const DIFFICULTIES: TopicDifficultyFilter[] = ['All', 'Easy', 'Medium', 'Hard'];

interface ProblemToolbarProps {
    searchQuery: string;
    onSearchChange: (value: string) => void;
    searchInputRef: React.RefObject<HTMLInputElement>;
    difficulty: TopicDifficultyFilter;
    onDifficultyChange: (value: TopicDifficultyFilter) => void;
    statusFilter: TopicCompletionFilter;
    onStatusFilterChange: (value: TopicCompletionFilter) => void;
    revisionOnly: boolean;
    onRevisionOnlyChange: (value: boolean) => void;
}

/**
 * Unified search, difficulty segmented filter, status dropdown, and revision switch.
 */
export const ProblemToolbar: React.FC<ProblemToolbarProps> = ({
    searchQuery,
    onSearchChange,
    searchInputRef,
    difficulty,
    onDifficultyChange,
    statusFilter,
    onStatusFilterChange,
    revisionOnly,
    onRevisionOnlyChange,
}) => {
    const [statusOpen, setStatusOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    const activeStatus =
        STATUS_OPTIONS.find((item) => item.value === statusFilter) ?? STATUS_OPTIONS[0];

    useEffect(() => {
        if (!statusOpen) return;

        const handleOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node)
            ) {
                setStatusOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setStatusOpen(false);
                triggerRef.current?.focus();
            }
        };

        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [statusOpen]);

    return (
        <div className="flex flex-wrap items-center gap-3 lg:gap-4">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[230px]">
                <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-[17px] h-[17px] text-[var(--detail-text-muted)]"
                    aria-hidden="true"
                />
                <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(event) => onSearchChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            if (searchQuery) {
                                event.preventDefault();
                                onSearchChange('');
                            } else {
                                event.currentTarget.blur();
                            }
                        }
                    }}
                    placeholder="Search problems..."
                    aria-label="Search problems in this topic"
                    className="w-full h-[44px] pl-10 pr-10 rounded-[12px] bg-[var(--detail-input-bg)] border border-[var(--detail-input-border)] text-[14.5px] sm:text-[15px] text-[var(--detail-text-primary)] placeholder:text-[var(--detail-text-muted)] focus:outline-none focus:border-[var(--detail-mint)] focus:ring-1 focus:ring-[var(--detail-mint)]/25 transition-colors"
                />
                {searchQuery ? (
                    <button
                        type="button"
                        onClick={() => {
                            onSearchChange('');
                            searchInputRef.current?.focus();
                        }}
                        aria-label="Clear search query"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-[7px] flex items-center justify-center text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] hover:bg-[var(--detail-row-hover)] transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                ) : (
                    <kbd
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[6px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] text-[11px] font-mono font-medium text-[var(--detail-text-muted)] leading-none"
                    >
                        /
                    </kbd>
                )}
            </div>

            {/* Difficulty Segmented Control */}
            <div
                role="group"
                aria-label="Filter problems by difficulty"
                className="inline-flex items-center p-1 h-[44px] rounded-[12px] bg-[var(--detail-input-bg)] border border-[var(--detail-input-border)] shrink-0"
            >
                {DIFFICULTIES.map((level) => {
                    const isActive = difficulty === level;
                    return (
                        <button
                            key={level}
                            type="button"
                            onClick={() => onDifficultyChange(level)}
                            aria-pressed={isActive}
                            className={`h-[34px] px-3.5 rounded-[8px] text-[14px] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] ${
                                isActive
                                    ? 'bg-[var(--detail-btn-bg)] text-[var(--detail-btn-text)] font-semibold'
                                    : 'text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] font-medium'
                            }`}
                        >
                            {level}
                        </button>
                    );
                })}
            </div>

            {/* Status Filter Dropdown */}
            <div ref={dropdownRef} className="relative shrink-0">
                <button
                    ref={triggerRef}
                    type="button"
                    onClick={() => setStatusOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={statusOpen}
                    aria-label={`Filter by problem status: ${activeStatus.label}`}
                    className={`h-[44px] inline-flex items-center justify-between gap-2.5 px-3.5 rounded-[12px] bg-[var(--detail-input-bg)] border text-[14px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] ${
                        statusFilter !== 'all'
                            ? 'border-[var(--detail-mint-border)] text-[var(--detail-text-primary)]'
                            : 'border-[var(--detail-input-border)] text-[var(--detail-text-primary)] hover:border-[var(--detail-input-border)]'
                    }`}
                >
                    <SlidersHorizontal
                        className={`w-4 h-4 shrink-0 ${
                            statusFilter !== 'all'
                                ? 'text-[var(--detail-mint)]'
                                : 'text-[var(--detail-text-muted)]'
                        }`}
                        aria-hidden="true"
                    />
                    <span>{activeStatus.label}</span>
                    <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[var(--detail-text-muted)] transition-transform duration-150 ${
                            statusOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                    />
                </button>

                {statusOpen && (
                    <div
                        role="listbox"
                        aria-label="Problem status options"
                        className="detail-dropdown-enter absolute right-0 sm:left-0 mt-2 w-[236px] rounded-[14px] bg-[var(--detail-dropdown-bg)] border border-[var(--detail-border)] shadow-xl p-1.5 z-40"
                    >
                        {STATUS_OPTIONS.map((option) => {
                            const selected = option.value === statusFilter;
                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => {
                                        onStatusFilterChange(option.value);
                                        setStatusOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[9px] text-[13.5px] font-medium transition-colors text-left ${
                                        selected
                                            ? 'bg-[var(--detail-mint-tint)] text-[var(--detail-mint)] border border-[var(--detail-mint-border)]'
                                            : 'text-[var(--detail-text-secondary)] hover:bg-[var(--detail-row-hover)] hover:text-[var(--detail-text-primary)] border border-transparent'
                                    }`}
                                >
                                    <span className="inline-flex items-center gap-2.5 min-w-0">
                                        <span className="shrink-0 opacity-90">{option.icon}</span>
                                        <span className="truncate">{option.label}</span>
                                    </span>
                                    {selected && (
                                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Revision Toggle */}
            <div className="flex items-center gap-3.5 shrink-0">
                <div
                    aria-hidden="true"
                    className="hidden sm:block h-6 w-px bg-[var(--detail-row-divider)]"
                />
                <button
                    type="button"
                    role="switch"
                    aria-checked={revisionOnly}
                    aria-label="Show only problems marked for revision"
                    onClick={() => onRevisionOnlyChange(!revisionOnly)}
                    className="group inline-flex items-center gap-2.5 h-[44px] px-1.5 rounded-[10px] text-[14.5px] font-medium text-[var(--detail-text-secondary)] hover:text-[var(--detail-text-primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
                >
                    <Star
                        className={`w-4 h-4 transition-colors ${
                            revisionOnly
                                ? 'fill-[var(--detail-star)] text-[var(--detail-star)]'
                                : 'text-[var(--detail-text-muted)] group-hover:text-[var(--detail-text-primary)]'
                        }`}
                        aria-hidden="true"
                    />
                    <span>Revision</span>
                    <span
                        aria-hidden="true"
                        className={`relative inline-flex items-center w-10 h-[22px] rounded-full p-0.5 transition-colors duration-150 ${
                            revisionOnly
                                ? 'bg-[var(--detail-mint)]'
                                : 'bg-[var(--detail-progress-track)] border border-[var(--detail-border)]'
                        }`}
                    >
                        <span
                            className={`w-4 h-4 rounded-full shadow-sm transition-transform duration-150 ${
                                revisionOnly
                                    ? 'translate-x-[18px] bg-[var(--detail-btn-text)]'
                                    : 'translate-x-0 bg-white'
                            }`}
                        />
                    </span>
                </button>
            </div>
        </div>
    );
};
