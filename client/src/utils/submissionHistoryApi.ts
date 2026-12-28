import { apiUrl } from '../config';
import {
  RECENT_SUBMISSIONS_PAGE_SIZE,
  type PaginatedSubmissionsResponse,
} from './submissionHistory';

export const fetchUserSubmissionsPage = async (
  username: string,
  page: number = 1,
  limit: number = RECENT_SUBMISSIONS_PAGE_SIZE,
  signal?: AbortSignal
): Promise<PaginatedSubmissionsResponse> => {
  const safeUsername = username.trim();
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.floor(limit));

  const url = apiUrl(
    `/api/auth/profile/${encodeURIComponent(safeUsername)}/submissions?page=${safePage}&limit=${safeLimit}`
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
