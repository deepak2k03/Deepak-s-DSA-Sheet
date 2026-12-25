const { normalizePlatformHandle } = require('../../../utils/platformProfiles');
const { normalizeGfgProblemUrl, normalizeSlugToken } = require('../../../utils/externalProblemMapper');
const { GFG_SUBMISSIONS_URL, GFG_PROFILE_BASE_URL } = require('../../../utils/verificationConfig');
const { matchesChallengeTokenHash } = require('../../../utils/verificationTokens');
const {
  ProviderVerificationError,
  defaultHttpFetch,
  executeWithBoundedBackoff,
} = require('./BaseVerificationAdapter');

const parseGfgTimestamp = (rawValue) => {
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;

  if (typeof rawValue === 'number' || /^\d+$/.test(String(rawValue).trim())) {
    const num = Number(rawValue);
    if (!Number.isFinite(num) || num <= 0) return null;
    const ms = num < 1e12 ? num * 1000 : num;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const str = String(rawValue).trim();
  if (!str) return null;

  // If timezone is explicitly present (Z or +HH:MM / -HH:MM), parse directly
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Naive GFG timestamps ("YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DDTHH:mm:ss") are in IST (+05:30)
  const ymdHmsMatch = str.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/);
  if (ymdHmsMatch) {
    const d = new Date(`${ymdHmsMatch[1]}T${ymdHmsMatch[2]}+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
};

const getIstCurrentAndPrevMonth = (nowMs = Date.now()) => {
  // Shift to IST (+05:30) to align with GFG monthly submission partitioning
  const istDate = new Date(nowMs + 5.5 * 60 * 60 * 1000);
  const year = istDate.getUTCFullYear();
  const month = istDate.getUTCMonth() + 1;
  const day = istDate.getUTCDate();

  const periods = [{ requestType: '', year, month }];
  if (day <= 2) {
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    periods.push({ requestType: '', year: prevYear, month: prevMonth });
  }
  periods.push({ requestType: '', year: '', month: '' });
  return periods;
};

class GFGVerificationAdapter {
  constructor(options = {}) {
    this.platform = 'GFG';
    this.submissionsEndpoint = GFG_SUBMISSIONS_URL;
    this.profileBaseUrl = GFG_PROFILE_BASE_URL;
    this.httpFetch = options.httpFetch || defaultHttpFetch;
    this.isEnabledFn = options.isEnabledFn || (async () => false);
    this.timeoutMs = options.timeoutMs || 8000;
  }

  validateUsername(rawUsername) {
    const normalized = normalizePlatformHandle('geeksforgeeks', rawUsername);
    if (!normalized) {
      throw new ProviderVerificationError(
        'INVALID_USERNAME',
        'A valid GeeksforGeeks username is required.',
        { statusCode: 400 }
      );
    }
    return normalized;
  }

  async ensureEnabled() {
    const enabled = await this.isEnabledFn();
    if (!enabled) {
      throw new ProviderVerificationError(
        'PROVIDER_UNAVAILABLE',
        'Automated GeeksforGeeks verification is currently disabled until official/authorized integration access is configured.',
        { statusCode: 503 }
      );
    }
  }

  async getPublicProfile(username) {
    await this.ensureEnabled();
    const cleanUsername = this.validateUsername(username);
    const url = `${this.profileBaseUrl}${encodeURIComponent(cleanUsername)}/`;

    return executeWithBoundedBackoff(async () => {
      const response = await this.httpFetch(
        url,
        {
          method: 'GET',
          headers: { Accept: 'text/html,application/json' },
        },
        this.timeoutMs
      );

      if (response.status === 404) {
        throw new ProviderVerificationError(
          'USER_NOT_FOUND',
          `GeeksforGeeks user "${cleanUsername}" was not found.`,
          { statusCode: 404 }
        );
      }

      if (response.status === 429) {
        throw new ProviderVerificationError(
          'RATE_LIMITED',
          'GeeksforGeeks rate limit reached. Please try again later.',
          { statusCode: 429, retryAfterSeconds: 60 }
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'GeeksforGeeks profile requires authorized access. Please use manual review verification.',
          { statusCode: 503 }
        );
      }

      if (response.status >= 500) {
        throw new ProviderVerificationError(
          'TRANSIENT_SERVER_ERROR',
          'GeeksforGeeks is temporarily unavailable.',
          { statusCode: 503 }
        );
      }

      return {
        username: cleanUsername,
        bioText: response.text || '',
      };
    });
  }

  async verifyOwnership(username, expectedTokenHash) {
    const profile = await this.getPublicProfile(username);
    const matched = matchesChallengeTokenHash(profile.bioText, expectedTokenHash);
    return {
      verified: matched,
      automated: true,
      profile: { username: profile.username },
    };
  }

  parseSubmissionPayload(payload, fetchedAt) {
    if (!payload || typeof payload !== 'object') {
      throw new ProviderVerificationError(
        'PROVIDER_UNAVAILABLE',
        'Invalid GeeksforGeeks submissions payload.',
        { statusCode: 502 }
      );
    }

    // Refuse summary-only payloads (never treat total count as proof of individual problems)
    const rawItems = [];
    if (Array.isArray(payload.results)) {
      rawItems.push(...payload.results);
    } else if (payload.result && typeof payload.result === 'object') {
      for (const bucket of Object.values(payload.result)) {
        if (bucket && typeof bucket === 'object') {
          for (const entry of Object.values(bucket)) {
            if (entry && typeof entry === 'object') rawItems.push(entry);
          }
        }
      }
    } else {
      throw new ProviderVerificationError(
        'PROVIDER_UNAVAILABLE',
        'GeeksforGeeks did not return individual solved problem records.',
        { statusCode: 502 }
      );
    }

    const deduped = new Map();
    for (const item of rawItems) {
      if (!item || typeof item !== 'object') continue;

      if (typeof item.status === 'string' && item.status.toLowerCase() !== 'correct' && item.status.toLowerCase() !== 'accepted') {
        continue;
      }

      let slug = '';
      if (typeof item.slug === 'string' && item.slug.trim()) {
        slug = normalizeSlugToken(item.slug);
      } else if (typeof item.problem_url === 'string' && item.problem_url.trim()) {
        const rawUrl = item.problem_url.startsWith('http')
          ? item.problem_url
          : `https://www.geeksforgeeks.org${item.problem_url.startsWith('/') ? '' : '/'}${item.problem_url}`;
        const normalized = normalizeGfgProblemUrl(rawUrl);
        slug = normalized ? normalized.slug : '';
      }

      if (!slug) continue;

      const solvedAtRaw =
        item.user_subtime ||
        item.subtime ||
        item.timestamp ||
        item.submitted_at ||
        item.solved_at ||
        item.created_at ||
        null;
      const solvedAt = parseGfgTimestamp(solvedAtRaw);

      const record = {
        platform: 'GFG',
        externalSubmissionId: item.id !== undefined && item.id !== null ? String(item.id) : '',
        externalProblemId:
          item.problem_id !== undefined && item.problem_id !== null ? String(item.problem_id) : '',
        problemSlug: slug,
        problemTitle:
          typeof item.pname === 'string'
            ? item.pname.trim()
            : typeof item.problem === 'string'
              ? item.problem.trim()
              : '',
        solvedAt,
        fetchedAt,
      };

      const existingRec = deduped.get(slug);
      if (
        !existingRec ||
        (!existingRec.solvedAt && record.solvedAt) ||
        (existingRec.solvedAt && record.solvedAt && record.solvedAt.getTime() > existingRec.solvedAt.getTime())
      ) {
        deduped.set(slug, record);
      }
    }

    return Array.from(deduped.values());
  }

  async fetchSubmissionsPage(cleanUsername, queryParams = {}) {
    const bodyPayload = {
      handle: cleanUsername,
      requestType: queryParams.requestType || '',
      year: queryParams.year ? String(queryParams.year) : '',
      month: queryParams.month ? String(queryParams.month) : '',
    };

    return executeWithBoundedBackoff(async () => {
      const response = await this.httpFetch(
        this.submissionsEndpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Referer: 'https://www.geeksforgeeks.org/',
            Origin: 'https://www.geeksforgeeks.org',
            'User-Agent': 'Mozilla/5.0 (compatible; CareerQuant-DSA-Sheet/1.0)',
          },
          body: JSON.stringify(bodyPayload),
        },
        this.timeoutMs
      );

      if (response.status === 429) {
        throw new ProviderVerificationError(
          'RATE_LIMITED',
          'GeeksforGeeks rate limit reached. Please try again later.',
          { statusCode: 429, retryAfterSeconds: 60 }
        );
      }

      if (response.status === 401 || response.status === 403 || response.status === 404) {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'GeeksforGeeks submissions integration is currently unavailable or unauthorized.',
          { statusCode: 503 }
        );
      }

      if (response.status >= 500) {
        throw new ProviderVerificationError(
          'TRANSIENT_SERVER_ERROR',
          'GeeksforGeeks is temporarily unavailable.',
          { statusCode: 503 }
        );
      }

      try {
        return JSON.parse(response.text || '{}');
      } catch {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'GeeksforGeeks returned an unexpected non-JSON response.',
          { statusCode: 502 }
        );
      }
    });
  }

  async fetchSolvedSubmissions(username, options = {}) {
    await this.ensureEnabled();
    const cleanUsername = this.validateUsername(username);
    const fetchedAt = new Date();
    const allBySlug = new Map();

    const periods =
      Array.isArray(options.periods) && options.periods.length > 0
        ? options.periods
        : options.year || options.month
          ? [{ requestType: '', year: options.year || '', month: options.month || '' }]
          : getIstCurrentAndPrevMonth();

    for (let i = 0; i < periods.length; i += 1) {
      const period = periods[i];
      try {
        const raw = await this.fetchSubmissionsPage(cleanUsername, period);
        const parsedRecords = this.parseSubmissionPayload(raw, fetchedAt);
        for (const rec of parsedRecords) {
          const prev = allBySlug.get(rec.problemSlug);
          if (
            !prev ||
            (!prev.solvedAt && rec.solvedAt) ||
            (prev.solvedAt && rec.solvedAt && rec.solvedAt.getTime() > prev.solvedAt.getTime())
          ) {
            allBySlug.set(rec.problemSlug, rec);
          }
        }
      } catch (err) {
        if (i === periods.length - 1 && allBySlug.size === 0) {
          throw err;
        }
      }
    }

    return {
      platform: 'GFG',
      records: Array.from(allBySlug.values()),
      partial: false,
    };
  }
}

module.exports = {
  GFGVerificationAdapter,
  parseGfgTimestamp,
};
