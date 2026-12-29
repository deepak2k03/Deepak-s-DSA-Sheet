import React from 'react';
import { AlertCircle, ChevronDown, Search, X } from 'lucide-react';
import {
  formatSubmissionPlatformName,
  type SubmissionDatePreset,
} from '../../../utils/submissionHistory';

interface SubmissionFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  platform: string;
  onPlatformChange: (value: string) => void;
  availablePlatforms: string[];
  status: 'all' | 'verified' | 'manual';
  onStatusChange: (value: 'all' | 'verified' | 'manual') => void;
  datePreset: SubmissionDatePreset;
  onDatePresetChange: (preset: SubmissionDatePreset) => void;
  customFrom: string;
  onCustomFromChange: (value: string) => void;
  customTo: string;
  onCustomToChange: (value: string) => void;
  dateValidationError?: string | null;
  sortBy: 'newest' | 'oldest';
  onSortChange: (sort: 'newest' | 'oldest') => void;
  onResetFilters: () => void;
}

export const SubmissionFilters: React.FC<SubmissionFiltersProps> = ({
  searchQuery,
  onSearchChange,
  platform,
  onPlatformChange,
  availablePlatforms,
  status,
  onStatusChange,
  datePreset,
  onDatePresetChange,
  customFrom,
  onCustomFromChange,
  customTo,
  onCustomToChange,
  dateValidationError,
  sortBy,
  onSortChange,
  onResetFilters,
}) => {
  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    platform !== 'ALL' ||
    status !== 'all' ||
    datePreset !== 'all';

  return (
    <div className="space-y-3 mb-5">
      <div className="flex flex-wrap items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-[17px] h-[17px] text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                e.preventDefault();
                onSearchChange('');
              }
            }}
            placeholder="Search submissions..."
            aria-label="Search recorded submissions"
            className="w-full h-[46px] pl-10 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14.5px] text-[var(--prof-text-primary)] placeholder:text-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] focus:ring-1 focus:ring-[var(--prof-mint)]/25 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear submission search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dynamic Platform Filter */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter submissions by platform"
            value={platform}
            onChange={(e) => onPlatformChange(e.target.value)}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="ALL">All platforms</option>
            {availablePlatforms.map((plat) => (
              <option key={plat} value={plat}>
                {formatSubmissionPlatformName(plat)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* Verification / Completion Status Filter */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter submissions by status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value as 'all' | 'verified' | 'manual')}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="manual">Manual</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* Date Range Filter */}
        <div className="relative shrink-0">
          <select
            aria-label="Filter submissions by date range"
            value={datePreset}
            onChange={(e) => onDatePresetChange(e.target.value as SubmissionDatePreset)}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="all">All time</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="month">This month</option>
            <option value="custom">Custom range</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>

        {/* Sort Filter */}
        <div className="relative shrink-0">
          <select
            aria-label="Sort submission history"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as 'newest' | 'oldest')}
            className="appearance-none h-[46px] pl-4 pr-9 rounded-[11px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Custom Date Range Pickers */}
      {datePreset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-[11px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-3 text-[13px]">
          <div className="flex items-center gap-2">
            <label htmlFor="sub-custom-from" className="text-[var(--prof-text-muted)]">
              From
            </label>
            <input
              id="sub-custom-from"
              type="date"
              value={customFrom}
              onChange={(e) => onCustomFromChange(e.target.value)}
              className="h-[34px] px-2.5 rounded-[8px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[13px] text-[var(--prof-text-primary)] focus:outline-none focus:border-[var(--prof-mint)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sub-custom-to" className="text-[var(--prof-text-muted)]">
              To
            </label>
            <input
              id="sub-custom-to"
              type="date"
              value={customTo}
              onChange={(e) => onCustomToChange(e.target.value)}
              className="h-[34px] px-2.5 rounded-[8px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[13px] text-[var(--prof-text-primary)] focus:outline-none focus:border-[var(--prof-mint)]"
            />
          </div>

          {dateValidationError && (
            <span className="inline-flex items-center gap-1.5 text-[var(--prof-hard)] font-medium">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{dateValidationError}</span>
            </span>
          )}
        </div>
      )}

      {hasActiveFilter && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onResetFilters}
            className="text-[12.5px] font-medium text-[var(--prof-text-muted)] hover:text-[var(--prof-mint)] underline underline-offset-2 transition-colors"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
};
