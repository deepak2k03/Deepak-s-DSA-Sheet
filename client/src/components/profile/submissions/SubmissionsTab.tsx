import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { History, SearchX } from 'lucide-react';
import {
  RECENT_SUBMISSIONS_PAGE_SIZE,
  buildSubmissionDateBounds,
  type PaginatedSubmissionsResponse,
  type SubmissionDatePreset,
  type SubmissionHistoryItem,
} from '../../../utils/submissionHistory';
import { fetchUserSubmissionsPage } from '../../../utils/submissionHistoryApi';
import { ProfileEmptyState, ProfileErrorState } from '../shared/ProfileEmptyState';
import { ProfilePagination } from '../shared/ProfilePagination';
import { ProfileTableSkeleton } from '../shared/ProfileSkeleton';
import { SubmissionDetailsDrawer } from './SubmissionDetailsDrawer';
import { SubmissionFilters } from './SubmissionFilters';
import { SubmissionsTable } from './SubmissionsTable';

interface SubmissionsTabProps {
  username: string;
  isOwnProfile: boolean;
  refreshKey?: number;
  datePreset: SubmissionDatePreset;
  onDatePresetChange: (preset: SubmissionDatePreset) => void;
  customFrom: string;
  onCustomFromChange: (value: string) => void;
  customTo: string;
  onCustomToChange: (value: string) => void;
}

export const SubmissionsTab: React.FC<SubmissionsTabProps> = ({
  username,
  isOwnProfile,
  refreshKey = 0,
  datePreset,
  onDatePresetChange,
  customFrom,
  onCustomFromChange,
  customTo,
  onCustomToChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [platform, setPlatform] = useState('ALL');
  const [status, setStatus] = useState<'all' | 'verified' | 'manual'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedSubmissionsResponse | null>(null);
  const [knownPlatforms, setKnownPlatforms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const [selectedDetails, setSelectedDetails] = useState<SubmissionHistoryItem | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);
  const pageCacheRef = useRef<Map<string, PaginatedSubmissionsResponse>>(new Map());

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 200);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  // Clear cached pages & reset to page 1 when user or data version updates
  useEffect(() => {
    pageCacheRef.current.clear();
    setPage(1);
    setSelectedDetails(null);
  }, [username, refreshKey]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, platform, status, datePreset, customFrom, customTo, sortBy]);

  const dateBounds = useMemo(
    () => buildSubmissionDateBounds(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo]
  );

  const filterKey = useMemo(
    () =>
      JSON.stringify({
        username,
        page,
        search: debouncedSearch,
        platform,
        status,
        dateFrom: dateBounds.dateFrom || '',
        dateTo: dateBounds.dateTo || '',
        sort: sortBy,
        refreshKey,
      }),
    [username, page, debouncedSearch, platform, status, dateBounds, sortBy, refreshKey]
  );

  useEffect(() => {
    if (!username || !dateBounds.valid) {
      if (!dateBounds.valid) setLoading(false);
      return;
    }

    const cached = pageCacheRef.current.get(filterKey);
    if (cached) {
      setData(cached);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchUserSubmissionsPage(username, page, RECENT_SUBMISSIONS_PAGE_SIZE, {
          signal: controller.signal,
          filters: {
            search: debouncedSearch,
            platform,
            status,
            dateFrom: dateBounds.dateFrom,
            dateTo: dateBounds.dateTo,
            sort: sortBy,
          },
        });

        if (!active) return;
        pageCacheRef.current.set(filterKey, result);
        setData(result);
        if (Array.isArray(result.availablePlatforms) && result.availablePlatforms.length > 0) {
          setKnownPlatforms((prev) => {
            const merged = new Set([...prev, ...result.availablePlatforms!]);
            return Array.from(merged);
          });
        }
      } catch (err: any) {
        if (active && err?.name !== 'AbortError') {
          setError(err?.message || 'Unable to load submission history.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    username,
    page,
    debouncedSearch,
    platform,
    status,
    dateBounds,
    sortBy,
    filterKey,
    retryCounter,
  ]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setDebouncedSearch('');
    setPlatform('ALL');
    setStatus('all');
    onDatePresetChange('all');
    onCustomFromChange('');
    onCustomToChange('');
    setSortBy('newest');
    setPage(1);
  }, [onDatePresetChange, onCustomFromChange, onCustomToChange]);

  const hasAnyFilter =
    debouncedSearch.length > 0 ||
    platform !== 'ALL' ||
    status !== 'all' ||
    datePreset !== 'all';

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="profile-tab-panel">
      {/* Section Heading */}
      <div className="mb-4">
        <h2 className="text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-[var(--prof-text-primary)]">
          Submission history
        </h2>
        <p className="mt-1 text-[14px] text-[var(--prof-text-muted)]">
          Review recorded CareerQuant problem completions and verification timestamps.
        </p>
      </div>

      {/* Filters Toolbar */}
      <SubmissionFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        platform={platform}
        onPlatformChange={setPlatform}
        availablePlatforms={knownPlatforms}
        status={status}
        onStatusChange={setStatus}
        datePreset={datePreset}
        onDatePresetChange={onDatePresetChange}
        customFrom={customFrom}
        onCustomFromChange={onCustomFromChange}
        customTo={customTo}
        onCustomToChange={onCustomToChange}
        dateValidationError={dateBounds.valid ? null : dateBounds.error}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onResetFilters={handleResetFilters}
      />

      {/* Body */}
      {loading && !data ? (
        <ProfileTableSkeleton rows={6} />
      ) : error && !data ? (
        <ProfileErrorState
          message={error}
          onRetry={() => {
            pageCacheRef.current.delete(filterKey);
            setRetryCounter((c) => c + 1);
          }}
        />
      ) : total === 0 ? (
        hasAnyFilter ? (
          <ProfileEmptyState
            icon={<SearchX className="w-5 h-5" />}
            title="No matching submissions found."
            description="Adjust your search query, platform, verification status, or date range to see results."
            actionLabel="Clear filters"
            onAction={handleResetFilters}
          />
        ) : (
          <ProfileEmptyState
            icon={<History className="w-5 h-5" />}
            title="No submissions recorded yet."
            description={
              isOwnProfile
                ? 'Complete and verify sheet problems on topic pages to build your submission history.'
                : 'This learner has not recorded any submissions yet.'
            }
            actionLabel={isOwnProfile ? 'Explore topics' : undefined}
            actionTo={isOwnProfile ? '/topics' : undefined}
          />
        )
      ) : (
        <section
          aria-label="Submission history list"
          className={`rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden transition-opacity ${
            loading ? 'opacity-65' : ''
          }`}
        >
          {error && (
            <div className="px-5 py-3 border-b border-rose-500/30 bg-rose-500/10 text-[13px] text-[var(--prof-hard)] flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  pageCacheRef.current.delete(filterKey);
                  setRetryCounter((c) => c + 1);
                }}
                className="underline font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          <SubmissionsTable
            items={items}
            onSelectDetails={(item, triggerEl) => {
              detailsTriggerRef.current = triggerEl;
              setSelectedDetails(item);
            }}
          />

          <ProfilePagination
            page={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={RECENT_SUBMISSIONS_PAGE_SIZE}
            noun="submissions"
            loading={loading}
            onPageChange={(nextPage) =>
              setPage(Math.max(1, Math.min(totalPages, nextPage)))
            }
          />
        </section>
      )}

      <SubmissionDetailsDrawer
        item={selectedDetails}
        returnFocusTo={detailsTriggerRef.current}
        onClose={() => setSelectedDetails(null)}
      />
    </div>
  );
};
