export type VerificationSourcePlatform = 'LEETCODE' | 'GFG' | 'CODEFORCES';

export interface SubmissionHistoryItem {
  problemId: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  topicSlug: string;
  link: string;
  solutionLink?: string;
  tutorialLink?: string;
  videoSolutionUrl?: string;
  visualizerSlug?: string;
  hasVisualizer?: boolean;
  submittedAt: string | null;
  verified: boolean;
  verifiedPlatforms: VerificationSourcePlatform[];
  verifiedAt?: string | null;
  externalSolvedAt?: string | null;
  source: VerificationSourcePlatform | 'MANUAL';
}

export interface PaginatedSubmissionsResponse {
  user?: {
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    profilePicture?: { url: string | null; updatedAt?: string | null } | null;
  };
  availablePlatforms?: string[];
  items: SubmissionHistoryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  pages: number;
  summary?: {
    total: number;
    verified: number;
    manual: number;
  };
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
    totalPages: number;
  };
}

export const RECENT_SUBMISSIONS_PAGE_SIZE = 10;

export const formatSubmissionPlatformName = (platform: string): string => {
  const upper = String(platform || '').toUpperCase();
  if (upper === 'LEETCODE') return 'LeetCode';
  if (upper === 'GFG' || upper === 'GEEKSFORGEEKS') return 'GeeksforGeeks';
  if (upper === 'CODEFORCES') return 'Codeforces';
  return 'Manual';
};

export const formatSubmissionVerificationLabel = (
  item: Pick<SubmissionHistoryItem, 'verified' | 'verifiedPlatforms' | 'source'>
): string => {
  if (!item.verified) {
    return 'Manual';
  }
  const platforms =
    Array.isArray(item.verifiedPlatforms) && item.verifiedPlatforms.length > 0
      ? item.verifiedPlatforms
      : item.source && item.source !== 'MANUAL'
        ? [item.source]
        : [];
  if (platforms.length === 0) {
    return 'Verified';
  }
  return `Verified · ${platforms.map(formatSubmissionPlatformName).join(' & ')}`;
};

export const formatSubmissionRelativeTime = (
  isoDate?: string | null,
  nowMs: number = Date.now()
): string => {
  if (!isoDate) return 'Recorded';
  const targetMs = new Date(isoDate).getTime();
  if (!Number.isFinite(targetMs)) return 'Recorded';

  const diffSeconds = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(targetMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatSubmissionExactTime = (isoDate?: string | null): string => {
  if (!isoDate) return '';
  const targetMs = new Date(isoDate).getTime();
  if (!Number.isFinite(targetMs)) return '';

  return new Date(targetMs).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export type SubmissionDatePreset = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom';

export interface SubmissionQueryFilters {
  search?: string;
  platform?: string;
  status?: 'all' | 'verified' | 'manual';
  dateFrom?: string;
  dateTo?: string;
  sort?: 'newest' | 'oldest';
}

const parseLocalIsoDate = (dateStr: string): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== (m || 1) - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
};

/**
 * Converts calendar date presets or YYYY-MM-DD bounds into local-timezone ISO range bounds
 * so server filtering matches the user's activity calendar day boundaries accurately.
 */
export const buildSubmissionDateBounds = (
  preset: SubmissionDatePreset,
  customFrom: string = '',
  customTo: string = '',
  referenceDate: Date = new Date()
): { valid: boolean; dateFrom?: string; dateTo?: string; error?: string } => {
  const ref = new Date(referenceDate);
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).toISOString();
  const endOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).toISOString();

  if (preset === 'all') {
    return { valid: true };
  }
  if (preset === 'today') {
    return { valid: true, dateFrom: startOfDay(ref), dateTo: endOfDay(ref) };
  }
  if (preset === '7d') {
    const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 6);
    return { valid: true, dateFrom: startOfDay(start), dateTo: endOfDay(ref) };
  }
  if (preset === '30d') {
    const start = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 29);
    return { valid: true, dateFrom: startOfDay(start), dateTo: endOfDay(ref) };
  }
  if (preset === 'month') {
    const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
    return { valid: true, dateFrom: startOfDay(start), dateTo: endOfDay(ref) };
  }

  const trimmedFrom = customFrom.trim();
  const trimmedTo = customTo.trim();
  if (!trimmedFrom && !trimmedTo) {
    return { valid: true };
  }
  const fromDate = trimmedFrom ? parseLocalIsoDate(trimmedFrom) : null;
  const toDate = trimmedTo ? parseLocalIsoDate(trimmedTo) : null;

  if (trimmedFrom && !fromDate) {
    return { valid: false, error: 'Please enter a valid start date.' };
  }
  if (trimmedTo && !toDate) {
    return { valid: false, error: 'Please enter a valid end date.' };
  }
  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    return { valid: false, error: 'Start date cannot be after end date.' };
  }

  return {
    valid: true,
    dateFrom: fromDate ? startOfDay(fromDate) : undefined,
    dateTo: toDate ? endOfDay(toDate) : undefined,
  };
};

export type PageButtonToken = number | 'ellipsis-left' | 'ellipsis-right';

export const getVisibleSubmissionPages = (
  currentPage: number,
  totalPages: number
): PageButtonToken[] => {
  const safeTotal = Math.max(1, Math.floor(totalPages || 1));
  const safeCurrent = Math.min(safeTotal, Math.max(1, Math.floor(currentPage || 1)));

  if (safeTotal <= 5) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const tokens: PageButtonToken[] = [1];
  const windowStart = Math.max(2, safeCurrent - 1);
  const windowEnd = Math.min(safeTotal - 1, safeCurrent + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-left');
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }

  if (windowEnd < safeTotal - 1) {
    tokens.push('ellipsis-right');
  }

  tokens.push(safeTotal);
  return tokens;
};
