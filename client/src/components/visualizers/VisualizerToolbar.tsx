import React from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';

export type ViewMode = 'grid' | 'list';

interface VisualizerToolbarProps {
  heading: string;
  count: number;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  searchPlaceholder: string;
  searchInputRef: React.RefObject<HTMLInputElement>;
  difficulty: string;
  onChangeDifficulty: (difficulty: string) => void;
  onOpenMobileSidebar: () => void;
}

const DIFFICULTIES = ['All', 'Easy', 'Medium', 'Hard'] as const;

export const VisualizerToolbar: React.FC<VisualizerToolbarProps> = ({
  heading,
  count,
  viewMode,
  onChangeViewMode,
  searchQuery,
  onChangeSearch,
  searchPlaceholder,
  searchInputRef,
  difficulty,
  onChangeDifficulty,
  onOpenMobileSidebar,
}) => {
  return (
    <div>
      {/* Main Content Header Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open library and category filters"
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-[11px] border border-[var(--vis-border-input)] bg-[var(--vis-input-bg)] text-[var(--vis-text-secondary)] hover:text-[var(--vis-text-primary)] shrink-0"
          >
            <SlidersHorizontal size={17} />
          </button>

          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] text-[var(--vis-text-primary)] leading-none truncate">
            {heading}
          </h1>

          <span className="inline-flex items-center justify-center rounded-[9px] bg-[var(--vis-badge-bg)] px-3 py-1.5 text-[15px] font-semibold leading-none text-[var(--vis-text-secondary)] tabular-nums shrink-0">
            {count}
          </span>
        </div>

        {/* Grid / List Switcher */}
        <div
          role="group"
          aria-label="Layout view switcher"
          className="inline-flex h-[40px] items-center rounded-[12px] border border-[var(--vis-border-default)] bg-[var(--vis-input-bg)] p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeViewMode('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={`inline-flex h-[34px] w-[36px] items-center justify-center rounded-[9px] border transition-colors duration-150 ${
              viewMode === 'grid'
                ? 'border-[var(--vis-mint-border)] bg-[var(--vis-mint-muted)] text-[var(--vis-mint)]'
                : 'border-transparent bg-transparent text-[var(--vis-text-muted)] hover:text-[var(--vis-text-primary)]'
            }`}
          >
            <LayoutGrid size={17} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={`inline-flex h-[34px] w-[36px] items-center justify-center rounded-[9px] border transition-colors duration-150 ${
              viewMode === 'list'
                ? 'border-[var(--vis-mint-border)] bg-[var(--vis-mint-muted)] text-[var(--vis-mint)]'
                : 'border-transparent bg-transparent text-[var(--vis-text-muted)] hover:text-[var(--vis-text-primary)]'
            }`}
          >
            <List size={17} strokeWidth={1.9} />
          </button>
        </div>
      </div>

      {/* Search + Difficulty Segmented Control */}
      <div className="mt-5 mb-6 flex flex-col md:flex-row md:items-center gap-[18px]">
        <label className="relative flex-1 min-w-0 block">
          <Search
            size={19}
            strokeWidth={1.85}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--vis-text-muted)]"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (searchQuery) {
                  e.preventDefault();
                  onChangeSearch('');
                } else {
                  searchInputRef.current?.blur();
                }
              }
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-[45px] w-full rounded-[12px] border border-[var(--vis-border-input)] bg-[var(--vis-input-bg)] pl-11 pr-11 text-[15.5px] text-[var(--vis-text-primary)] placeholder:text-[var(--vis-text-muted)] outline-none transition-colors duration-150 focus:border-[var(--vis-mint)] focus:shadow-[0_0_0_2px_var(--vis-mint-muted)]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--vis-text-muted)] hover:bg-[var(--vis-badge-bg)] hover:text-[var(--vis-text-primary)]"
            >
              <X size={15} />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex absolute right-3 top-1/2 -translate-y-1/2 items-center justify-center rounded-[6px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] px-2 py-0.5 text-[12px] font-medium text-[var(--vis-text-muted)]"
            >
              /
            </kbd>
          )}
        </label>

        {/* Difficulty Segmented Control */}
        <div
          role="group"
          aria-label="Filter by difficulty"
          className="inline-flex h-[45px] items-center rounded-[12px] border border-[var(--vis-border-input)] bg-[var(--vis-input-bg)] p-1 shrink-0"
        >
          {DIFFICULTIES.map((level) => {
            const active = difficulty === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => onChangeDifficulty(level)}
                aria-pressed={active}
                className={`flex-1 sm:flex-none h-full rounded-[8px] px-4 text-[15px] transition-colors duration-150 ${
                  active
                    ? 'bg-[var(--vis-badge-bg)] text-[var(--vis-text-primary)] font-medium'
                    : 'bg-transparent text-[var(--vis-text-muted)] hover:text-[var(--vis-text-primary)] font-normal'
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
