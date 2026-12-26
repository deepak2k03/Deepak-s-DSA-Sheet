const Settings = require('../models/Settings');

const LEETCODE_GRAPHQL_URL = 'https://leetcode.com/graphql';
const GFG_SUBMISSIONS_URL = 'https://practiceapi.geeksforgeeks.org/api/v1/user/problems/submissions/';
const GFG_PROFILE_BASE_URL = 'https://www.geeksforgeeks.org/user/';
const CODEFORCES_API_BASE_URL = 'https://codeforces.com/api';

const parseBooleanFlag = (value, defaultValue = false) => {
  if (value === undefined || value === null || value === '') return defaultValue;
  return String(value).trim().toLowerCase() === 'true';
};

const parsePositiveInt = (value, defaultValue) => {
  const num = Number.parseInt(value, 10);
  return Number.isFinite(num) && num > 0 ? num : defaultValue;
};

const getEnvVerificationConfig = () => ({
  providers: {
    LEETCODE: parseBooleanFlag(process.env.LEETCODE_VERIFICATION_ENABLED, false),
    GFG: parseBooleanFlag(process.env.GFG_VERIFICATION_ENABLED, false),
    CODEFORCES: parseBooleanFlag(process.env.CODEFORCES_VERIFICATION_ENABLED, false),
  },
  syncCooldownSeconds: parsePositiveInt(process.env.SYNC_COOLDOWN_SECONDS, 60),
  requestTimeoutMs: parsePositiveInt(process.env.EXTERNAL_API_TIMEOUT_MS, 8000),
  submissionCacheTtlMs: parsePositiveInt(process.env.RECENT_SUBMISSION_CACHE_TTL_MS, 120000),
  submissionMaxAgeHours: parsePositiveInt(process.env.SUBMISSION_MAX_AGE_HOURS, 24),
  challengeTtlMs: parsePositiveInt(process.env.VERIFICATION_CHALLENGE_TTL_MS, 15 * 60 * 1000),
  providerRateLimitPerMinute: parsePositiveInt(process.env.PROVIDER_RATE_LIMIT_PER_MIN, 30),
});

const getVerificationConfig = async () => {
  const base = getEnvVerificationConfig();
  try {
    const doc = await Settings.findOne({ key: 'verification_providers' }).lean();
    if (doc && doc.value && typeof doc.value === 'object') {
      return {
        ...base,
        providers: {
          LEETCODE:
            typeof doc.value.LEETCODE === 'boolean'
              ? doc.value.LEETCODE
              : base.providers.LEETCODE,
          GFG:
            typeof doc.value.GFG === 'boolean'
              ? doc.value.GFG
              : base.providers.GFG,
          CODEFORCES:
            typeof doc.value.CODEFORCES === 'boolean'
              ? doc.value.CODEFORCES
              : base.providers.CODEFORCES,
        },
        syncCooldownSeconds:
          typeof doc.value.syncCooldownSeconds === 'number' && doc.value.syncCooldownSeconds >= 10
            ? doc.value.syncCooldownSeconds
            : base.syncCooldownSeconds,
      };
    }
  } catch (err) {
    console.error('Failed to load verification provider settings:', err.message);
  }
  return base;
};

const updateVerificationProviderSettings = async (updates = {}) => {
  const current = await getVerificationConfig();
  const nextValue = {
    LEETCODE:
      typeof updates.LEETCODE === 'boolean' ? updates.LEETCODE : current.providers.LEETCODE,
    GFG:
      typeof updates.GFG === 'boolean' ? updates.GFG : current.providers.GFG,
    CODEFORCES:
      typeof updates.CODEFORCES === 'boolean'
        ? updates.CODEFORCES
        : current.providers.CODEFORCES,
    syncCooldownSeconds:
      typeof updates.syncCooldownSeconds === 'number' && updates.syncCooldownSeconds >= 10
        ? Math.min(3600, updates.syncCooldownSeconds)
        : current.syncCooldownSeconds,
  };

  const saved = await Settings.findOneAndUpdate(
    { key: 'verification_providers' },
    { key: 'verification_providers', value: nextValue },
    { upsert: true, new: true }
  ).lean();

  return saved.value;
};

module.exports = {
  LEETCODE_GRAPHQL_URL,
  GFG_SUBMISSIONS_URL,
  GFG_PROFILE_BASE_URL,
  CODEFORCES_API_BASE_URL,
  getEnvVerificationConfig,
  getVerificationConfig,
  updateVerificationProviderSettings,
};
