const { normalizePlatformHandle } = require('../../../utils/platformProfiles');
const { CODEFORCES_API_BASE_URL } = require('../../../utils/verificationConfig');
const { matchesChallengeTokenHash } = require('../../../utils/verificationTokens');
const {
  ProviderVerificationError,
  defaultHttpFetch,
  executeWithBoundedBackoff,
} = require('./BaseVerificationAdapter');

class CodeforcesVerificationAdapter {
  constructor(options = {}) {
    this.platform = 'CODEFORCES';
    this.baseUrl = CODEFORCES_API_BASE_URL;
    this.httpFetch = options.httpFetch || defaultHttpFetch;
    this.isEnabledFn = options.isEnabledFn || (async () => false);
    this.timeoutMs = options.timeoutMs || 8000;
  }

  validateUsername(rawUsername) {
    const normalized = normalizePlatformHandle('codeforces', rawUsername);
    if (!normalized) {
      throw new ProviderVerificationError(
        'INVALID_USERNAME',
        'A valid Codeforces handle is required.',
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
        'Automated Codeforces verification is currently disabled.',
        { statusCode: 503 }
      );
    }
  }

  async fetchApiJson(path) {
    await this.ensureEnabled();

    return executeWithBoundedBackoff(async () => {
      const url = `${this.baseUrl}${path}`;
      const response = await this.httpFetch(
        url,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0 (compatible; CareerQuant-DSA-Sheet/1.0)',
          },
        },
        this.timeoutMs
      );

      if (response.status === 429) {
        throw new ProviderVerificationError(
          'RATE_LIMITED',
          'Codeforces API rate limit reached. Please try again in a few seconds.',
          { statusCode: 429, retryAfterSeconds: 10 }
        );
      }

      if (response.status === 403 || response.status === 401) {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'Codeforces API access was denied upstream. Automated verification is unavailable right now.',
          { statusCode: 503 }
        );
      }

      let parsed = null;
      try {
        parsed = JSON.parse(response.text || '{}');
      } catch {
        if (response.status >= 500) {
          throw new ProviderVerificationError(
            'TRANSIENT_SERVER_ERROR',
            'Codeforces API is temporarily unavailable.',
            { statusCode: 503 }
          );
        }
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'Received an unexpected non-JSON response from Codeforces.',
          { statusCode: 502 }
        );
      }

      if (!parsed || typeof parsed !== 'object' || parsed.status !== 'OK') {
        const comment = typeof parsed?.comment === 'string' ? parsed.comment : '';
        const lowerComment = comment.toLowerCase();

        if (lowerComment.includes('not found')) {
          throw new ProviderVerificationError(
            'USER_NOT_FOUND',
            'Codeforces handle was not found.',
            { statusCode: 404 }
          );
        }

        if (lowerComment.includes('limit exceeded')) {
          throw new ProviderVerificationError(
            'RATE_LIMITED',
            'Codeforces API call limit exceeded. Please wait a few seconds and retry.',
            { statusCode: 429, retryAfterSeconds: 10 }
          );
        }

        if (response.status >= 500) {
          throw new ProviderVerificationError(
            'TRANSIENT_SERVER_ERROR',
            'Codeforces API is temporarily unavailable.',
            { statusCode: 503 }
          );
        }

        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          comment || 'Codeforces API request failed.',
          { statusCode: response.status >= 400 && response.status < 500 ? response.status : 502 }
        );
      }

      return parsed.result;
    });
  }

  async getPublicProfile(username) {
    const cleanUsername = this.validateUsername(username);
    const result = await this.fetchApiJson(
      `/user.info?handles=${encodeURIComponent(cleanUsername)}`
    );
    const user = Array.isArray(result) ? result[0] : null;
    if (!user) {
      throw new ProviderVerificationError(
        'USER_NOT_FOUND',
        `Codeforces user "${cleanUsername}" was not found.`,
        { statusCode: 404 }
      );
    }

    const bio = [user.firstName, user.lastName, user.organization]
      .filter((val) => typeof val === 'string' && val.trim())
      .join(' ');

    return {
      username: user.handle || cleanUsername,
      realName: [user.firstName, user.lastName].filter(Boolean).join(' '),
      bio,
    };
  }

  async verifyOwnership(username, expectedTokenHash) {
    const profile = await this.getPublicProfile(username);
    const matched = matchesChallengeTokenHash(profile.bio, expectedTokenHash);
    return {
      verified: matched,
      automated: true,
      profile,
    };
  }

  async fetchSolvedSubmissions(username) {
    const cleanUsername = this.validateUsername(username);
    const page1 = await this.fetchApiJson(
      `/user.status?handle=${encodeURIComponent(cleanUsername)}&from=1&count=100`
    );

    if (!Array.isArray(page1)) {
      throw new ProviderVerificationError(
        'PROVIDER_UNAVAILABLE',
        'Codeforces submissions response is unavailable.',
        { statusCode: 502 }
      );
    }

    const allSubmissions = [...page1];
    let partial = false;

    // If the user made 100+ submissions within the last 24 hours, check one more page cleanly
    if (page1.length === 100) {
      const oldest = page1[page1.length - 1];
      const oldestSec = Number(oldest?.creationTimeSeconds);
      const within24h =
        Number.isFinite(oldestSec) &&
        Date.now() - oldestSec * 1000 <= 24 * 60 * 60 * 1000;

      if (within24h) {
        try {
          const page2 = await this.fetchApiJson(
            `/user.status?handle=${encodeURIComponent(cleanUsername)}&from=101&count=100`
          );
          if (Array.isArray(page2)) {
            allSubmissions.push(...page2);
          }
        } catch {
          partial = true;
        }
      }
    }

    const fetchedAt = new Date();
    const deduped = new Map();

    for (const item of allSubmissions) {
      if (!item || typeof item !== 'object') continue;
      if (String(item.verdict || '').trim().toUpperCase() !== 'OK') continue;

      const problem = item.problem && typeof item.problem === 'object' ? item.problem : {};
      const contestId = problem.contestId ?? item.contestId;
      const index = typeof problem.index === 'string' ? problem.index.trim() : '';
      if (!contestId || !index) continue;

      const problemSlug = `${contestId}-${index.toLowerCase()}`;
      const externalProblemId = `${contestId}${index.toUpperCase()}`;
      const tsSec = Number(item.creationTimeSeconds);
      const solvedAt =
        Number.isFinite(tsSec) && tsSec > 0
          ? new Date(tsSec < 1e12 ? tsSec * 1000 : tsSec)
          : null;
      const validSolvedAt = solvedAt && !Number.isNaN(solvedAt.getTime()) ? solvedAt : null;

      const record = {
        platform: 'CODEFORCES',
        externalSubmissionId: item.id !== undefined && item.id !== null ? String(item.id) : '',
        externalProblemId,
        problemSlug,
        problemTitle: typeof problem.name === 'string' ? problem.name.trim() : '',
        solvedAt: validSolvedAt,
        fetchedAt,
      };

      const existing = deduped.get(problemSlug);
      if (!existing) {
        deduped.set(problemSlug, record);
      } else {
        const existingTs = existing.solvedAt ? existing.solvedAt.getTime() : -1;
        const candidateTs = validSolvedAt ? validSolvedAt.getTime() : -1;
        if (candidateTs > existingTs) {
          deduped.set(problemSlug, record);
        }
      }
    }

    return {
      platform: 'CODEFORCES',
      partial,
      records: Array.from(deduped.values()),
      historyWindowNote:
        'Checks your recent Codeforces submissions via the public Codeforces API for accepted (OK) verdicts within the last 24 hours.',
    };
  }
}

module.exports = {
  CodeforcesVerificationAdapter,
};
