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

export interface ProblemPlatformInfo {
  name: string;
  badgeClass: string;
}

interface PlatformHostRule {
  match: (host: string, pathname: string) => boolean;
  resolve: (host: string, pathname: string) => ProblemPlatformInfo;
}

const hostMatchesDomain = (host: string, domain: string): boolean =>
  host === domain || host.endsWith(`.${domain}`);

const PLATFORM_HOST_RULES: PlatformHostRule[] = [
  {
    match: (host) => hostMatchesDomain(host, 'leetcode.com') || hostMatchesDomain(host, 'leetcode.cn'),
    resolve: () => ({
      name: 'LeetCode',
      badgeClass: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'geeksforgeeks.org'),
    resolve: () => ({
      name: 'GeeksforGeeks',
      badgeClass: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'codeforces.com') || host === 'codeforc.es',
    resolve: () => ({
      name: 'Codeforces',
      badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
    }),
  },
  {
    match: (host, pathname) =>
      (hostMatchesDomain(host, 'naukri.com') && pathname.includes('/code360')) ||
      hostMatchesDomain(host, 'codingninjas.com'),
    resolve: (_host, pathname) => ({
      name: pathname.includes('/code360')
        ? 'Code360'
        : pathname.includes('/studio')
          ? 'CodeStudio'
          : 'Coding Ninjas',
      badgeClass: 'text-orange-600 bg-orange-50 dark:bg-orange-950/30 dark:text-orange-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'interviewbit.com'),
    resolve: () => ({
      name: 'InterviewBit',
      badgeClass: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/30 dark:text-cyan-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'codechef.com'),
    resolve: () => ({
      name: 'CodeChef',
      badgeClass: 'text-yellow-700 bg-yellow-50 dark:bg-yellow-950/30 dark:text-yellow-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'hackerrank.com'),
    resolve: () => ({
      name: 'HackerRank',
      badgeClass: 'text-green-600 bg-green-50 dark:bg-green-950/30 dark:text-green-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'hackerearth.com'),
    resolve: () => ({
      name: 'HackerEarth',
      badgeClass: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30 dark:text-indigo-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'atcoder.jp'),
    resolve: () => ({
      name: 'AtCoder',
      badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'algomaster.io'),
    resolve: () => ({
      name: 'AlgoMaster',
      badgeClass: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'spoj.com'),
    resolve: () => ({
      name: 'SPOJ',
      badgeClass: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30 dark:text-indigo-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'cses.fi'),
    resolve: () => ({
      name: 'CSES',
      badgeClass: 'text-violet-600 bg-violet-50 dark:bg-violet-950/30 dark:text-violet-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'neetcode.io'),
    resolve: () => ({
      name: 'NeetCode',
      badgeClass: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'takeuforward.org'),
    resolve: () => ({
      name: 'takeUforward',
      badgeClass: 'text-rose-600 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'lintcode.com'),
    resolve: () => ({
      name: 'LintCode',
      badgeClass: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'kattis.com'),
    resolve: () => ({
      name: 'Kattis',
      badgeClass: 'text-orange-600 bg-orange-50 dark:bg-orange-950/30 dark:text-orange-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'topcoder.com'),
    resolve: () => ({
      name: 'TopCoder',
      badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'projecteuler.net'),
    resolve: () => ({
      name: 'Project Euler',
      badgeClass: 'text-teal-600 bg-teal-50 dark:bg-teal-950/30 dark:text-teal-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'exercism.org'),
    resolve: () => ({
      name: 'Exercism',
      badgeClass: 'text-violet-600 bg-violet-50 dark:bg-violet-950/30 dark:text-violet-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'codewars.com'),
    resolve: () => ({
      name: 'Codewars',
      badgeClass: 'text-rose-600 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'coderbyte.com'),
    resolve: () => ({
      name: 'Coderbyte',
      badgeClass: 'text-teal-600 bg-teal-50 dark:bg-teal-950/30 dark:text-teal-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'workat.tech'),
    resolve: () => ({
      name: 'Work@Tech',
      badgeClass: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'algoexpert.io'),
    resolve: () => ({
      name: 'AlgoExpert',
      badgeClass: 'text-purple-600 bg-purple-50 dark:bg-purple-950/30 dark:text-purple-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'designgurus.io'),
    resolve: () => ({
      name: 'Design Gurus',
      badgeClass: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/30 dark:text-cyan-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'codedrills.io'),
    resolve: () => ({
      name: 'CodeDrills',
      badgeClass: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30 dark:text-indigo-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'binarysearch.com'),
    resolve: () => ({
      name: 'BinarySearch',
      badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'onlinejudge.org'),
    resolve: () => ({
      name: 'UVa Judge',
      badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'timus.ru'),
    resolve: () => ({
      name: 'Timus',
      badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'dmoj.ca'),
    resolve: () => ({
      name: 'DMOJ',
      badgeClass: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'vjudge.net'),
    resolve: () => ({
      name: 'VJudge',
      badgeClass: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'luogu.com.cn'),
    resolve: () => ({
      name: 'Luogu',
      badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'prepbytes.com'),
    resolve: () => ({
      name: 'PrepBytes',
      badgeClass: 'text-teal-600 bg-teal-50 dark:bg-teal-950/30 dark:text-teal-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'scaler.com'),
    resolve: () => ({
      name: 'Scaler',
      badgeClass: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'unstop.com'),
    resolve: () => ({
      name: 'Unstop',
      badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'edabit.com'),
    resolve: () => ({
      name: 'Edabit',
      badgeClass: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'github.com'),
    resolve: () => ({
      name: 'GitHub',
      badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
    }),
  },
  {
    match: (host) => hostMatchesDomain(host, 'youtube.com') || host === 'youtu.be',
    resolve: () => ({
      name: 'YouTube',
      badgeClass: 'text-rose-600 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-400',
    }),
  },
];

const GENERIC_SUBDOMAINS = new Set([
  'www',
  'www2',
  'practice',
  'open',
  'acm',
  'judge',
  'contest',
  'contests',
  'app',
  'learn',
  'm',
  'mobile',
  'beta',
  'api',
  'problems',
  'code',
]);

const MULTI_PART_TLDS = ['co.uk', 'co.in', 'com.cn', 'com.au', 'com.br', 'org.in', 'org.uk', 'ac.in', 'edu.cn'];

const formatUnknownDomainLabel = (host: string): string => {
  const parts = host.split('.').filter(Boolean);
  if (parts.length === 0) return 'External';

  let remaining = [...parts];
  while (remaining.length > 2 && GENERIC_SUBDOMAINS.has(remaining[0])) {
    remaining.shift();
  }

  let primary = remaining[0];
  if (remaining.length >= 3) {
    const lastTwo = `${remaining[remaining.length - 2]}.${remaining[remaining.length - 1]}`;
    if (MULTI_PART_TLDS.includes(lastTwo)) {
      primary = remaining[remaining.length - 3];
    } else {
      primary = remaining[remaining.length - 2];
    }
  } else if (remaining.length === 2) {
    primary = remaining[0];
  }

  const words = primary
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));

  return words.length > 0 ? words.join(' ') : 'External';
};

const parseUrlHostAndPath = (rawUrl?: string): { host: string; pathname: string } | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#') return null;

  const candidates = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
    ? [trimmed]
    : trimmed.includes('.') && !trimmed.startsWith('/')
      ? [`https://${trimmed}`]
      : [];

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      if (host) {
        return { host, pathname: parsed.pathname.toLowerCase() };
      }
    } catch {
      // ignore invalid URL candidate
    }
  }
  return null;
};

export const resolveProblemPlatformInfo = (
  rawUrl?: string,
  externalReferences?: Array<{ platform?: string; verifiedMapping?: boolean }>
): ProblemPlatformInfo => {
  const parsed = parseUrlHostAndPath(rawUrl);
  if (parsed) {
    for (const rule of PLATFORM_HOST_RULES) {
      if (rule.match(parsed.host, parsed.pathname)) {
        return rule.resolve(parsed.host, parsed.pathname);
      }
    }
    return {
      name: formatUnknownDomainLabel(parsed.host),
      badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
    };
  }

  if (Array.isArray(externalReferences)) {
    const activeRef = externalReferences.find((ref) => ref && ref.verifiedMapping !== false);
    if (activeRef?.platform === 'LEETCODE') {
      return {
        name: 'LeetCode',
        badgeClass: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400',
      };
    }
    if (activeRef?.platform === 'GFG') {
      return {
        name: 'GeeksforGeeks',
        badgeClass: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400',
      };
    }
    if (activeRef?.platform === 'CODEFORCES') {
      return {
        name: 'Codeforces',
        badgeClass: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 dark:text-sky-400',
      };
    }
  }

  return {
    name: 'External',
    badgeClass: 'text-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300',
  };
};
