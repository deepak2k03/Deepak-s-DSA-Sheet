export type PlatformKey =
  | 'leetcode'
  | 'codestudio'
  | 'geeksforgeeks'
  | 'interviewbit'
  | 'codechef'
  | 'codeforces'
  | 'hackerrank'
  | 'hackerearth'
  | 'atcoder'
  | 'algomaster';

export type PlatformProfiles = Record<PlatformKey, string>;

export interface PlatformDefinition {
  key: PlatformKey;
  name: string;
  prefix: string;
  faviconDomain: string;
  urlPatterns: RegExp[];
}

export const MAX_PLATFORM_HANDLE_LENGTH = 64;
const PLATFORM_HANDLE_REGEX = /^[a-zA-Z0-9._-]+$/;

export const CODING_PLATFORMS: PlatformDefinition[] = [
  {
    key: 'leetcode',
    name: 'LeetCode',
    prefix: 'https://leetcode.com/u/',
    faviconDomain: 'leetcode.com',
    urlPatterns: [/^https?:\/\/(?:www\.)?leetcode\.com\/(?:u\/)?/i],
  },
  {
    key: 'codestudio',
    name: 'CodeStudio',
    prefix: 'https://www.naukri.com/code360/profile/',
    faviconDomain: 'codingninjas.com',
    urlPatterns: [
      /^https?:\/\/(?:www\.)?naukri\.com\/code360\/profile\//i,
      /^https?:\/\/(?:www\.)?codingninjas\.com\/studio\/profile\//i,
    ],
  },
  {
    key: 'geeksforgeeks',
    name: 'GeeksForGeeks',
    prefix: 'https://www.geeksforgeeks.org/user/',
    faviconDomain: 'geeksforgeeks.org',
    urlPatterns: [/^https?:\/\/(?:www\.|auth\.)?geeksforgeeks\.org\/user\//i],
  },
  {
    key: 'interviewbit',
    name: 'InterviewBit',
    prefix: 'https://www.interviewbit.com/profile/',
    faviconDomain: 'interviewbit.com',
    urlPatterns: [/^https?:\/\/(?:www\.)?interviewbit\.com\/profile\//i],
  },
  {
    key: 'codechef',
    name: 'CodeChef',
    prefix: 'https://www.codechef.com/users/',
    faviconDomain: 'codechef.com',
    urlPatterns: [/^https?:\/\/(?:www\.)?codechef\.com\/users\//i],
  },
  {
    key: 'codeforces',
    name: 'CodeForces',
    prefix: 'https://codeforces.com/profile/',
    faviconDomain: 'codeforces.com',
    urlPatterns: [/^https?:\/\/(?:www\.)?codeforces\.com\/profile\//i],
  },
  {
    key: 'hackerrank',
    name: 'HackerRank',
    prefix: 'https://www.hackerrank.com/profile/',
    faviconDomain: 'hackerrank.com',
    urlPatterns: [
      /^https?:\/\/(?:www\.)?hackerrank\.com\/profile\//i,
      /^https?:\/\/(?:www\.)?hackerrank\.com\//i,
    ],
  },
  {
    key: 'hackerearth',
    name: 'HackerEarth',
    prefix: 'https://www.hackerearth.com/@',
    faviconDomain: 'hackerearth.com',
    urlPatterns: [/^https?:\/\/(?:www\.)?hackerearth\.com\/@?/i],
  },
  {
    key: 'atcoder',
    name: 'AtCoder',
    prefix: 'https://atcoder.jp/users/',
    faviconDomain: 'atcoder.jp',
    urlPatterns: [/^https?:\/\/(?:www\.)?atcoder\.jp\/users\//i],
  },
  {
    key: 'algomaster',
    name: 'AlgoMaster',
    prefix: 'https://algomaster.io/profile/',
    faviconDomain: 'algomaster.io',
    urlPatterns: [/^https?:\/\/(?:www\.)?algomaster\.io\/profile\//i],
  },
];

const PLATFORM_MAP = new Map<PlatformKey, PlatformDefinition>(
  CODING_PLATFORMS.map((platform) => [platform.key, platform])
);

export const createEmptyPlatformProfiles = (): PlatformProfiles => ({
  leetcode: '',
  codestudio: '',
  geeksforgeeks: '',
  interviewbit: '',
  codechef: '',
  codeforces: '',
  hackerrank: '',
  hackerearth: '',
  atcoder: '',
  algomaster: '',
});

export const normalizeStoredPlatformProfiles = (
  raw?: Partial<Record<string, unknown>> | null
): PlatformProfiles => {
  const result = createEmptyPlatformProfiles();
  if (!raw || typeof raw !== 'object') {
    return result;
  }

  for (const { key } of CODING_PLATFORMS) {
    const val = raw[key];
    if (typeof val === 'string') {
      result[key] = val.trim();
    }
  }

  return result;
};

export const stripPlatformUrlPrefix = (platformKey: PlatformKey, rawValue: string): string => {
  let value = (rawValue || '').trim();
  if (!value) return '';

  const def = PLATFORM_MAP.get(platformKey);
  if (!def) return value;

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

export const validatePlatformUsername = (
  platformKey: PlatformKey,
  rawValue: string
): { valid: boolean; handle: string; msg?: string } => {
  const def = PLATFORM_MAP.get(platformKey);
  if (!def) {
    return { valid: false, handle: '', msg: 'Unsupported platform.' };
  }

  const handle = stripPlatformUrlPrefix(platformKey, rawValue);
  if (!handle) {
    return { valid: true, handle: '' };
  }

  if (handle.length > MAX_PLATFORM_HANDLE_LENGTH || !PLATFORM_HANDLE_REGEX.test(handle)) {
    return {
      valid: false,
      handle,
      msg: `${def.name} username can only contain letters, numbers, '.', '_' and '-' (max ${MAX_PLATFORM_HANDLE_LENGTH} characters).`,
    };
  }

  return { valid: true, handle };
};

export const buildPlatformProfileUrl = (
  platformKey: PlatformKey,
  username: string
): string | null => {
  const def = PLATFORM_MAP.get(platformKey);
  const handle = stripPlatformUrlPrefix(platformKey, username);
  if (!def || !handle) {
    return null;
  }
  return `${def.prefix}${handle}`;
};
