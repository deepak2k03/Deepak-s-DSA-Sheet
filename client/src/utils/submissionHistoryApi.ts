import { apiUrl } from '../config';
import {
  RECENT_SUBMISSIONS_PAGE_SIZE,
  type PaginatedSubmissionsResponse,
  type SubmissionQueryFilters,
} from './submissionHistory';

export interface FetchSubmissionsOptions {
  signal?: AbortSignal;
  filters?: SubmissionQueryFilters;
}

export const fetchUserSubmissionsPage = async (
  username: string,
  page: number = 1,
  limit: number = RECENT_SUBMISSIONS_PAGE_SIZE,
  signalOrOptions?: AbortSignal | FetchSubmissionsOptions
): Promise<PaginatedSubmissionsResponse> => {
  const safeUsername = username.trim();
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.floor(limit));

  const isOptionsObj =
    signalOrOptions && typeof signalOrOptions === 'object' && !('aborted' in signalOrOptions);
  const signal = isOptionsObj
    ? (signalOrOptions as FetchSubmissionsOptions).signal
    : (signalOrOptions as AbortSignal | undefined);
  const filters = isOptionsObj
    ? (signalOrOptions as FetchSubmissionsOptions).filters
    : undefined;

  const params = new URLSearchParams({
    page: String(safePage),
    limit: String(safeLimit),
  });

  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  if (filters?.platform && filters.platform !== 'ALL') {
    params.set('platform', filters.platform);
  }
  if (filters?.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters?.dateTo) params.set('dateTo', filters.dateTo);
  if (filters?.sort && filters.sort !== 'newest') {
    params.set('sort', filters.sort);
  }

  const url = apiUrl(
    `/api/auth/profile/${encodeURIComponent(safeUsername)}/submissions?${params.toString()}`
  );

  const res = await fetch(url, { signal });
  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`Learner "${safeUsername}" was not found.`);
    }
    throw new Error(payload?.msg || payload?.message || 'Unable to load submission history.');
  }

  const total = typeof payload.total === 'number' ? payload.total : 0;
  const resolvedLimit = typeof payload.limit === 'number' ? payload.limit : safeLimit;
  const resolvedPages = Math.max(
    1,
    typeof payload.totalPages === 'number'
      ? payload.totalPages
      : typeof payload.pages === 'number'
        ? payload.pages
        : Math.ceil(total / Math.max(1, resolvedLimit))
  );

  return {
    user: payload.user,
    availablePlatforms: Array.isArray(payload.availablePlatforms)
      ? payload.availablePlatforms
      : undefined,
    items: Array.isArray(payload.items) ? payload.items : [],
    total,
    page: typeof payload.page === 'number' ? payload.page : safePage,
    limit: resolvedLimit,
    totalPages: resolvedPages,
    pages: resolvedPages,
    summary: payload.summary,
    pagination: payload.pagination || {
      total,
      page: typeof payload.page === 'number' ? payload.page : safePage,
      limit: resolvedLimit,
      pages: resolvedPages,
      totalPages: resolvedPages,
    },
  };
};
