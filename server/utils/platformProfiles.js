const PLATFORM_DEFINITIONS = [
  {
    key: 'leetcode',
    name: 'LeetCode',
    prefix: 'https://leetcode.com/u/',
    urlPatterns: [/^https?:\/\/(?:www\.)?leetcode\.com\/(?:u\/)?/i],
  },
  {
    key: 'codestudio',
    name: 'CodeStudio',
    prefix: 'https://www.naukri.com/code360/profile/',
    urlPatterns: [
      /^https?:\/\/(?:www\.)?naukri\.com\/code360\/profile\//i,
      /^https?:\/\/(?:www\.)?codingninjas\.com\/studio\/profile\//i,
    ],
  },
  {
    key: 'geeksforgeeks',
    name: 'GeeksForGeeks',
    prefix: 'https://www.geeksforgeeks.org/user/',
    urlPatterns: [
      /^https?:\/\/(?:www\.|auth\.)?geeksforgeeks\.org\/user\//i,
    ],
  },
  {
    key: 'interviewbit',
    name: 'InterviewBit',
    prefix: 'https://www.interviewbit.com/profile/',
    urlPatterns: [/^https?:\/\/(?:www\.)?interviewbit\.com\/profile\//i],
  },
  {
    key: 'codechef',
    name: 'CodeChef',
    prefix: 'https://www.codechef.com/users/',
    urlPatterns: [/^https?:\/\/(?:www\.)?codechef\.com\/users\//i],
  },
  {
    key: 'codeforces',
    name: 'CodeForces',
    prefix: 'https://codeforces.com/profile/',
    urlPatterns: [/^https?:\/\/(?:www\.)?codeforces\.com\/profile\//i],
  },
  {
    key: 'hackerrank',
    name: 'HackerRank',
    prefix: 'https://www.hackerrank.com/profile/',
    urlPatterns: [
      /^https?:\/\/(?:www\.)?hackerrank\.com\/profile\//i,
      /^https?:\/\/(?:www\.)?hackerrank\.com\//i,
    ],
  },
  {
    key: 'hackerearth',
    name: 'HackerEarth',
    prefix: 'https://www.hackerearth.com/@',
    urlPatterns: [/^https?:\/\/(?:www\.)?hackerearth\.com\/@?/i],
  },
  {
    key: 'atcoder',
    name: 'AtCoder',
    prefix: 'https://atcoder.jp/users/',
    urlPatterns: [/^https?:\/\/(?:www\.)?atcoder\.jp\/users\//i],
  },
  {
    key: 'algomaster',
    name: 'AlgoMaster',
    prefix: 'https://algomaster.io/profile/',
    urlPatterns: [/^https?:\/\/(?:www\.)?algomaster\.io\/profile\//i],
  },
];

const PLATFORM_MAP = new Map(PLATFORM_DEFINITIONS.map((platform) => [platform.key, platform]));
const PLATFORM_KEYS = PLATFORM_DEFINITIONS.map((platform) => platform.key);
const HANDLE_REGEX = /^[a-zA-Z0-9._-]+$/;
const MAX_HANDLE_LENGTH = 64;

const createEmptyPlatformProfiles = () =>
  PLATFORM_KEYS.reduce((acc, key) => {
    acc[key] = '';
    return acc;
  }, {});

const stripPlatformUrlPrefix = (platformKey, rawValue) => {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  let value = String(rawValue).trim();
  if (!value) {
    return '';
  }

  const def = PLATFORM_MAP.get(platformKey);
  if (!def) {
    return value;
  }

  for (const pattern of def.urlPatterns) {
    if (pattern.test(value)) {
      value = value.replace(pattern, '');
      break;
    }
  }

  value = value.split(/[?#]/)[0].replace(/\/+$/, '').trim();

  if (platformKey === 'hackerearth') {
    value = value.replace(/^@+/, '');
  }

  return value;
};

const normalizePlatformHandle = (platformKey, rawValue) => {
  const def = PLATFORM_MAP.get(platformKey);
  if (!def) {
    throw new Error(`Unsupported coding platform: ${platformKey}`);
  }

  const handle = stripPlatformUrlPrefix(platformKey, rawValue);
  if (!handle) {
    return '';
  }

  if (handle.length > MAX_HANDLE_LENGTH || !HANDLE_REGEX.test(handle)) {
    throw new Error(
      `${def.name} username can only contain letters, numbers, '.', '_' and '-' (max ${MAX_HANDLE_LENGTH} characters).`
    );
  }

  return handle;
};

const normalizeStoredPlatformProfiles = (rawProfiles) => {
  const normalized = createEmptyPlatformProfiles();
  if (!rawProfiles || typeof rawProfiles !== 'object') {
    return normalized;
  }

  for (const key of PLATFORM_KEYS) {
    const val = rawProfiles[key];
    if (typeof val === 'string') {
      normalized[key] = val.trim();
    }
  }

  return normalized;
};

const extractPlatformProfileUpdates = (body = {}) => {
  if (!body || typeof body !== 'object') {
    throw new Error('Request payload must be an object.');
  }

  if (typeof body.platform === 'string') {
    const platformKey = body.platform.trim().toLowerCase();
    if (!PLATFORM_MAP.has(platformKey)) {
      throw new Error(`Unsupported coding platform: ${body.platform}`);
    }
    return {
      [platformKey]: normalizePlatformHandle(platformKey, body.username),
    };
  }

  const source =
    body.platformProfiles && typeof body.platformProfiles === 'object'
      ? body.platformProfiles
      : null;

  if (!source) {
    throw new Error('Provide either { platform, username } or { platformProfiles }.');
  }

  const updates = {};
  for (const [rawKey, rawVal] of Object.entries(source)) {
    const platformKey = String(rawKey).trim().toLowerCase();
    if (!PLATFORM_MAP.has(platformKey)) {
      throw new Error(`Unsupported coding platform: ${rawKey}`);
    }
    updates[platformKey] = normalizePlatformHandle(platformKey, rawVal);
  }

  if (Object.keys(updates).length === 0) {
    throw new Error('No coding platform updates were provided.');
  }

  return updates;
};

module.exports = {
  PLATFORM_DEFINITIONS,
  PLATFORM_KEYS,
  MAX_HANDLE_LENGTH,
  createEmptyPlatformProfiles,
  stripPlatformUrlPrefix,
  normalizePlatformHandle,
  normalizeStoredPlatformProfiles,
  extractPlatformProfileUpdates,
};
