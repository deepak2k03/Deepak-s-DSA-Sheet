const { normalizePlatformHandle } = require('../../../utils/platformProfiles');
const { LEETCODE_GRAPHQL_URL } = require('../../../utils/verificationConfig');
const { matchesChallengeTokenHash } = require('../../../utils/verificationTokens');
const {
  ProviderVerificationError,
  defaultHttpFetch,
  executeWithBoundedBackoff,
} = require('./BaseVerificationAdapter');

const PROFILE_BIO_QUERY = `
  query userPublicProfile($username: String!) {
    matchedUser(username: $username) {
      username
      profile {
        realName
        aboutMe
      }
    }
  }
`;

const RECENT_AC_SUBMISSIONS_QUERY = `
  query RecentAcceptedSubmissions($username: String!) {
    recentAcSubmissionList(username: $username, limit: 20) {
      id
      title
      titleSlug
      timestamp
    }
  }
`;

class LeetCodeVerificationAdapter {
  constructor(options = {}) {
    this.platform = 'LEETCODE';
    this.endpoint = LEETCODE_GRAPHQL_URL;
    this.httpFetch = options.httpFetch || defaultHttpFetch;
    this.isEnabledFn = options.isEnabledFn || (async () => false);
    this.timeoutMs = options.timeoutMs || 8000;
  }

  validateUsername(rawUsername) {
    const normalized = normalizePlatformHandle('leetcode', rawUsername);
    if (!normalized) {
      throw new ProviderVerificationError(
        'INVALID_USERNAME',
        'A valid LeetCode username is required.',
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
        'Automated LeetCode verification is currently disabled or awaiting platform authorization.',
        { statusCode: 503 }
      );
    }
  }

  async postGraphQL(query, variables) {
    await this.ensureEnabled();

    return executeWithBoundedBackoff(async () => {
      const response = await this.httpFetch(
        this.endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Referer: 'https://leetcode.com',
            Origin: 'https://leetcode.com',
            'User-Agent': 'Mozilla/5.0 (compatible; CareerQuant-DSA-Sheet/1.0)',
          },
          body: JSON.stringify({ query, variables }),
        },
        this.timeoutMs
      );

      if (response.status === 429) {
        throw new ProviderVerificationError(
          'RATE_LIMITED',
          'LeetCode rate limit reached. Please try again later.',
          { statusCode: 429, retryAfterSeconds: 60 }
        );
      }

      if (response.status === 403 || response.status === 401) {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'LeetCode access was denied by upstream protection. Automated verification is unavailable right now.',
          { statusCode: 503 }
        );
      }

      if (response.status >= 500) {
        throw new ProviderVerificationError(
          'TRANSIENT_SERVER_ERROR',
          'LeetCode is temporarily unavailable.',
          { statusCode: 503 }
        );
      }

      let parsed;
      try {
        parsed = JSON.parse(response.text || '{}');
      } catch {
        throw new ProviderVerificationError(
          'PROVIDER_UNAVAILABLE',
          'Received an unexpected non-JSON response from LeetCode.',
          { statusCode: 502 }
        );
      }

      if (!parsed || typeof parsed !== 'object' || !parsed.data || Array.isArray(parsed.errors)) {
        if (parsed && Array.isArray(parsed.errors) && parsed.errors.length > 0 && !parsed.data) {
          throw new ProviderVerificationError(
            'PROVIDER_UNAVAILABLE',
            'LeetCode query failed.',
            { statusCode: 502 }
          );
        }
      }

      return parsed.data || {};
    });
  }

  async getPublicProfile(username) {
    const cleanUsername = this.validateUsername(username);
    const data = await this.postGraphQL(PROFILE_BIO_QUERY, { username: cleanUsername });
    const matched = data.matchedUser;
    if (!matched) {
      throw new ProviderVerificationError(
        'USER_NOT_FOUND',
        `LeetCode user "${cleanUsername}" was not found.`,
        { statusCode: 404 }
      );
    }

    return {
      username: matched.username || cleanUsername,
      realName: matched.profile?.realName || '',
      bio: matched.profile?.aboutMe || '',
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
    const data = await this.postGraphQL(RECENT_AC_SUBMISSIONS_QUERY, { username: cleanUsername });
    const list = data.recentAcSubmissionList;

    if (!Array.isArray(list)) {
      throw new ProviderVerificationError(
        'PROVIDER_UNAVAILABLE',
        'LeetCode recent accepted submissions response is unavailable.',
        { statusCode: 502 }
      );
    }

    const fetchedAt = new Date();
    const records = [];

    for (const item of list) {
      if (!item || typeof item.titleSlug !== 'string') continue;
      const slug = item.titleSlug.trim().toLowerCase();
      if (!slug) continue;

      const tsNum = Number(item.timestamp);
      const solvedAt =
        Number.isFinite(tsNum) && tsNum > 0
          ? new Date(tsNum < 1e12 ? tsNum * 1000 : tsNum)
          : null;

      records.push({
        platform: 'LEETCODE',
        externalSubmissionId: item.id !== undefined && item.id !== null ? String(item.id) : '',
        externalProblemId: '',
        problemSlug: slug,
        problemTitle: typeof item.title === 'string' ? item.title.trim() : '',
        solvedAt: solvedAt && !Number.isNaN(solvedAt.getTime()) ? solvedAt : null,
        fetchedAt,
      });
    }

    return {
      platform: 'LEETCODE',
      records,
      historyWindowNote:
        'LeetCode exposes only your ~20 most recent accepted submissions. Older problems not listed here may need a fresh accepted submission before syncing.',
    };
  }
}

module.exports = {
  LeetCodeVerificationAdapter,
  PROFILE_BIO_QUERY,
  RECENT_AC_SUBMISSIONS_QUERY,
};
