const { normalizePlatformHandle } = require('../../../utils/platformProfiles');
const { normalizeGfgProblemUrl, normalizeSlugToken } = require('../../../utils/externalProblemMapper');
const { GFG_SUBMISSIONS_URL, GFG_PROFILE_BASE_URL } = require('../../../utils/verificationConfig');
const { matchesChallengeTokenHash } = require('../../../utils/verificationTokens');
const {
  ProviderVerificationError,
  defaultHttpFetch,
  executeWithBoundedBackoff,
} = require('./BaseVerificationAdapter');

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

      const solvedAtRaw = item.user_subtime || item.timestamp || null;
      const parsedDate = solvedAtRaw ? new Date(solvedAtRaw) : null;
      const solvedAt = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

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

      deduped.set(slug, record);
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

    const periods = Array.isArray(options.periods) && options.periods.length > 0
      ? options.periods
      : [{ requestType: '', year: options.year || '', month: options.month || '' }];

    for (let i = 0; i < periods.length; i += 1) {
      const period = periods[i];
      try {
        const raw = await this.fetchSubmissionsPage(cleanUsername, period);
        const parsedRecords = this.parseSubmissionPayload(raw, fetchedAt);
        for (const rec of parsedRecords) {
          allBySlug.set(rec.problemSlug, rec);
        }
      } catch (err) {
        if (i === 0 || allBySlug.size === 0) {
          throw err;
        }
        return {
          platform: 'GFG',
          records: Array.from(allBySlug.values()),
          partial: true,
          warning: err.message,
        };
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
};
