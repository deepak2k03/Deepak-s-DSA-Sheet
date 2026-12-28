import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
} from 'lucide-react';
import {
  RECENT_SUBMISSIONS_PAGE_SIZE,
  formatSubmissionExactTime,
  formatSubmissionRelativeTime,
  getVisibleSubmissionPages,
  type PaginatedSubmissionsResponse,
} from '../utils/submissionHistory';
import { fetchUserSubmissionsPage } from '../utils/submissionHistoryApi';

interface RecentSubmissionsViewProps {
  username: string | null;
  active: boolean;
  onNavigateClose?: () => void;
  listMaxHeightClass?: string;
}

export const RecentSubmissionsView: React.FC<RecentSubmissionsViewProps> = ({
  username,
  active,
  onNavigateClose,
  listMaxHeightClass = 'max-h-[60vh]',
}) => {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedSubmissionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const pageCacheRef = useRef<Map<number, PaginatedSubmissionsResponse>>(new Map());

  // Reset to page 1 and clear session page cache whenever user changes or view opens
  useEffect(() => {
    if (!active || !username) {
      return;
    }
    pageCacheRef.current.clear();
    setPage(1);
    setData(null);
    setError(null);
  }, [active, username]);

  useEffect(() => {
    if (!active || !username) return;

    const cached = pageCacheRef.current.get(page);
    if (cached) {
      setData(cached);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let isMounted = true;

    const loadPage = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchUserSubmissionsPage(
          username,
          page,
          RECENT_SUBMISSIONS_PAGE_SIZE,
          controller.signal
        );
        if (isMounted) {
          pageCacheRef.current.set(page, result);
          setData(result);
        }
      } catch (err: any) {
        if (isMounted && err?.name !== 'AbortError') {
          setError(err?.message || 'Unable to load submission history.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadPage();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [active, username, page, retryCounter]);

  const handleRetry = useCallback(() => {
    pageCacheRef.current.delete(page);
    setRetryCounter((c) => c + 1);
  }, [page]);

  const handlePageSelect = (nextPage: number) => {
    if (!data || loading) return;
    const bounded = Math.max(1, Math.min(data.totalPages, nextPage));
    if (bounded !== page) {
      setPage(bounded);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-2.5 p-8">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Loading recent submissions...
        </p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
        <AlertCircle className="h-8 w-8 text-rose-500/80" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition"
        >
          Retry
        </button>
      </div>
    );
  }

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const limit = data?.limit ?? RECENT_SUBMISSIONS_PAGE_SIZE;
  const items = data?.items ?? [];
  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);
  const pageTokens = getVisibleSubmissionPages(page, totalPages);

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      {/* Inline error banner when switching pages fails */}
      {error && data && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* List Body */}
      <div className={`relative flex-1 overflow-y-auto p-3 sm:p-4 ${listMaxHeightClass}`}>
        {total === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center space-y-2 p-8 text-center">
            <History size={28} className="text-[var(--text-muted)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">No submissions yet</p>
            <p className="text-xs text-[var(--text-muted)] max-w-xs">
              {username} has not recorded any solved problems on the DSA Sheet yet.
            </p>
          </div>
        ) : (
          <ul
            className={`space-y-0.5 transition-opacity ${
              loading ? 'opacity-55' : 'opacity-100'
            }`}
          >
            {items.map((item, idx) => {
              const relativeTime = formatSubmissionRelativeTime(item.submittedAt);
              const exactTime = formatSubmissionExactTime(item.submittedAt);
              const externalTime = item.externalSolvedAt
                ? formatSubmissionExactTime(item.externalSolvedAt)
                : '';
              const timeTooltip = [
                exactTime ? `Submitted: ${exactTime}` : '',
                externalTime ? `Platform AC: ${externalTime}` : '',
              ]
                .filter(Boolean)
                .join(' · ');

              const rowClassName = `group flex items-center justify-between gap-4 rounded-lg px-4 py-3 sm:py-3.5 ${
                idx % 2 === 0
                  ? 'bg-[var(--bg-surface-muted)]'
                  : 'bg-transparent'
              }`;

              const rowContent = (
                <>
                  <span className="min-w-0 flex-1 truncate text-xs sm:text-sm font-semibold text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {item.title}
                  </span>
                  <span
                    className="shrink-0 text-xs sm:text-[13px] font-medium tabular-nums text-[var(--text-muted)]"
                    title={timeTooltip || undefined}
                  >
                    {relativeTime}
                  </span>
                </>
              );

              return (
                <li key={`${item.problemId}-${item.submittedAt || 'legacy'}`}>
                  {item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={rowClassName}
                    >
                      {rowContent}
                    </a>
                  ) : (
                    <Link
                      to={`/problem/${item.problemId}/solution`}
                      onClick={onNavigateClose}
                      className={rowClassName}
                    >
                      {rowContent}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Slim Pagination Footer */}
      {total > 0 && (
        <div className="border-t border-[var(--border-subtle)] px-5 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-muted)]">
            <span>
              <strong className="font-semibold text-[var(--text-primary)]">
                {rangeStart}–{rangeEnd}
              </strong>{' '}
              of{' '}
              <strong className="font-semibold text-[var(--text-primary)]">{total}</strong>
            </span>
            {loading && <Loader2 className="h-3 w-3 animate-spin text-emerald-500" />}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePageSelect(page - 1)}
              disabled={page <= 1 || loading}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-35 disabled:pointer-events-none transition"
              aria-label="Previous submissions page"
            >
              <ChevronLeft size={14} />
            </button>

            {pageTokens.map((token) =>
              typeof token === 'number' ? (
                <button
                  key={token}
                  type="button"
                  onClick={() => handlePageSelect(token)}
                  disabled={loading}
                  className={`h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-medium transition ${
                    token === page
                      ? 'bg-[var(--text-primary)] text-[var(--text-inverted)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
                  }`}
                  aria-current={token === page ? 'page' : undefined}
                >
                  {token}
                </button>
              ) : (
                <span key={token} className="px-1 text-xs text-[var(--text-muted)] select-none">
                  ...
                </span>
              )
            )}

            <button
              type="button"
              onClick={() => handlePageSelect(page + 1)}
              disabled={page >= totalPages || loading}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-35 disabled:pointer-events-none transition"
              aria-label="Next submissions page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
