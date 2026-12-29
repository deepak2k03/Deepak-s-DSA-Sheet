import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import type { TopicCompletionStatusFilter } from '../../utils/topicMeta';

const DIFFICULTY_OPTIONS = ['All', 'Easy', 'Medium', 'Hard'] as const;

const STATUS_OPTIONS: Array<{ value: TopicCompletionStatusFilter; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'not_started', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
];

interface TopicsToolbarProps {
  searchQuery: string;
  onChangeSearch: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  difficulty: string;
  onChangeDifficulty: (value: string) => void;
  completionStatus: TopicCompletionStatusFilter;
  onChangeCompletionStatus: (value: TopicCompletionStatusFilter) => void;
  onStatusMenuOpen?: () => void;
}

export const TopicsToolbar: React.FC<TopicsToolbarProps> = ({
  searchQuery,
  onChangeSearch,
  searchInputRef,
  difficulty,
  onChangeDifficulty,
  completionStatus,
  onChangeCompletionStatus,
  onStatusMenuOpen,
}) => {
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusContainerRef = useRef<HTMLDivElement>(null);

  const selectedStatusLabel =
    STATUS_OPTIONS.find((opt) => opt.value === completionStatus)?.label || 'All statuses';

  useEffect(() => {
    if (!statusMenuOpen) return undefined;

    const handleOutsideClick = (event: MouseEvent) => {
      if (statusContainerRef.current && !statusContainerRef.current.contains(event.target as Node)) {
        setStatusMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setStatusMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [statusMenuOpen]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (searchQuery) {
        onChangeSearch('');
      } else {
        searchInputRef.current?.blur();
      }
    }
  };

  return (
    <div className="mt-7 sm:mt-8 mb-7 flex flex-col lg:flex-row lg:items-center gap-3.5 sm:gap-4 lg:gap-5">
      {/* Search Input */}
      <label className="relative flex-1 block">
        <Search
          size={18}
          strokeWidth={1.9}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--topic-text-muted)]"
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search topics..."
          aria-label="Search topics"
          className="h-[48px] w-full rounded-[10px] border border-[var(--topic-input-border)] bg-[var(--topic-input-bg)] pl-10 pr-11 text-[15.5px] text-[var(--topic-text-primary)] placeholder:text-[var(--topic-text-muted)] outline-none transition-[border-color,box-shadow] duration-150 focus:border-[var(--topic-mint)] focus:ring-2 focus:ring-[var(--topic-mint)]/20"
        />

        {searchQuery ? (
          <button
            type="button"
            onClick={() => {
              onChangeSearch('');
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-[var(--topic-text-muted)] hover:bg-[var(--topic-badge-bg)] hover:text-[var(--topic-text-primary)] transition-colors"
          >
            <X size={15} />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-[24px] min-w-[24px] items-center justify-center rounded-[6px] border border-[var(--topic-divider)] bg-[var(--topic-card-bg)] px-1.5 text-[12px] font-medium text-[var(--topic-text-muted)]"
          >
            /
          </kbd>
        )}
      </label>

      {/* Connected Difficulty Segmented Control + Completion Status Dropdown */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 lg:gap-5 shrink-0">
        {/* Connected Difficulty Segmented Control */}
        <div
          role="group"
          aria-label="Filter topics by difficulty"
          className="inline-flex h-[48px] items-stretch overflow-hidden rounded-[10px] border border-[var(--topic-input-border)] bg-[var(--topic-input-bg)] divide-x divide-[var(--topic-divider)] shrink-0"
        >
          {DIFFICULTY_OPTIONS.map((option) => {
            const active = difficulty === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeDifficulty(option)}
                className={`flex-1 sm:flex-initial px-4 sm:px-[18px] text-[14.5px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--topic-mint)] ${
                  active
                    ? 'bg-[var(--topic-control-active-bg)] text-[var(--topic-control-active-text)] font-medium'
                    : 'bg-transparent text-[var(--topic-text-muted)] hover:text-[var(--topic-text-primary)] font-normal'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        {/* Completion Status Dropdown */}
        <div className="relative shrink-0" ref={statusContainerRef}>
          <button
            type="button"
            onClick={() => {
              const next = !statusMenuOpen;
              if (next) onStatusMenuOpen?.();
              setStatusMenuOpen(next);
            }}
            aria-haspopup="listbox"
            aria-expanded={statusMenuOpen}
            aria-label={`Completion status filter: ${selectedStatusLabel}`}
            className="inline-flex h-[48px] w-full sm:w-auto sm:min-w-[180px] items-center justify-between gap-3 rounded-[10px] border border-[var(--topic-input-border)] bg-[var(--topic-input-bg)] px-4 text-[14.5px] font-medium text-[var(--topic-text-primary)] transition-colors duration-150 hover:border-[var(--topic-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--topic-mint)]"
          >
            <span className="inline-flex items-center gap-2.5 truncate">
              <SlidersHorizontal
                size={15.5}
                className="text-[var(--topic-text-secondary)] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{selectedStatusLabel}</span>
            </span>
            <ChevronDown
              size={16}
              className={`text-[var(--topic-text-muted)] shrink-0 transition-transform duration-180 ${
                statusMenuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {statusMenuOpen && (
            <div
              role="listbox"
              aria-label="Filter topics by completion status"
              className="absolute right-0 mt-2 w-full sm:w-[210px] z-[60] overflow-hidden rounded-[12px] border border-[var(--topic-dropdown-border)] bg-[var(--topic-dropdown-bg)] p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
            >
              {STATUS_OPTIONS.map((opt) => {
                const selected = completionStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      onChangeCompletionStatus(opt.value);
                      setStatusMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-[14px] transition-colors duration-150 ${
                      selected
                        ? 'bg-[var(--topic-active-row-bg)] text-[var(--topic-mint)] font-medium'
                        : 'text-[var(--topic-text-secondary)] hover:bg-[var(--topic-dropdown-row-hover)] hover:text-[var(--topic-text-primary)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={14} strokeWidth={2.4} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
