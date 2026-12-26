const SUPPORTED_VERIFICATION_PLATFORMS = ['LEETCODE', 'GFG', 'CODEFORCES'];

const normalizeSlugToken = (rawSlug) => {
  if (!rawSlug || typeof rawSlug !== 'string') return '';
  return rawSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
};

const normalizeCodeforcesSlugToken = (rawSlug) => {
  if (!rawSlug || typeof rawSlug !== 'string') return '';
  const cleaned = rawSlug
    .trim()
    .toLowerCase()
    .replace(/\//g, '-')
    .replace(/[^a-z0-9_-]/g, '');

  // Normalize compact form like "4a" or "1900b1" into "4-a" / "1900-b1"
  const compactMatch = cleaned.match(/^(\d+)([a-z][a-z0-9]*)$/);
  if (compactMatch) {
    return `${compactMatch[1]}-${compactMatch[2]}`;
  }

  return cleaned;
};

const normalizeLeetCodeProblemUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'leetcode.com' && host !== 'leetcode.cn') {
    return null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2 || segments[0].toLowerCase() !== 'problems') {
    return null;
  }

  const slug = normalizeSlugToken(segments[1]);
  if (!slug) {
    return null;
  }

  return {
    platform: 'LEETCODE',
    slug,
    externalProblemId: '',
    sourceUrl: `${parsed.origin}/problems/${slug}/`,
    verifiedMapping: true,
  };
};

const normalizeGfgProblemUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'geeksforgeeks.org' && host !== 'practice.geeksforgeeks.org') {
    return null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  // Only treat actual GFG Practice judge URLs (/problems/<slug>[/0|/1|/track...]) as verifiable mappings.
  // Editorial article URLs like geeksforgeeks.org/kadanes-algorithm/ are flagged unmapped/ambiguous.
  if (segments.length < 2 || segments[0].toLowerCase() !== 'problems') {
    return null;
  }

  const slug = normalizeSlugToken(segments[1]);
  if (!slug) {
    return null;
  }

  return {
    platform: 'GFG',
    slug,
    externalProblemId: '',
    sourceUrl: `https://www.geeksforgeeks.org/problems/${slug}/1`,
    verifiedMapping: true,
  };
};

const normalizeCodeforcesProblemUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'codeforces.com' && !host.endsWith('.codeforces.com')) {
    return null;
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  let contestId = '';
  let index = '';

  // /problemset/problem/<contestId>/<index>
  if (
    segments.length >= 4 &&
    segments[0].toLowerCase() === 'problemset' &&
    segments[1].toLowerCase() === 'problem'
  ) {
    contestId = segments[2];
    index = segments[3];
  } else if (
    // /contest/<contestId>/problem/<index> or /gym/<contestId>/problem/<index>
    segments.length >= 4 &&
    (segments[0].toLowerCase() === 'contest' || segments[0].toLowerCase() === 'gym') &&
    segments[2].toLowerCase() === 'problem'
  ) {
    contestId = segments[1];
    index = segments[3];
  } else {
    return null;
  }

  if (!/^\d+$/.test(contestId) || !/^[a-z0-9]+$/i.test(index)) {
    return null;
  }

  const normalizedIndex = index.toLowerCase();
  const slug = `${contestId}-${normalizedIndex}`;
  const isGym = segments[0].toLowerCase() === 'gym';

  return {
    platform: 'CODEFORCES',
    slug,
    externalProblemId: `${contestId}${normalizedIndex.toUpperCase()}`,
    sourceUrl: isGym
      ? `https://codeforces.com/gym/${contestId}/problem/${normalizedIndex.toUpperCase()}`
      : `https://codeforces.com/problemset/problem/${contestId}/${normalizedIndex.toUpperCase()}`,
    verifiedMapping: true,
  };
};

const extractExternalReferencesFromUrl = (rawUrl) => {
  const leetcodeRef = normalizeLeetCodeProblemUrl(rawUrl);
  if (leetcodeRef) return [leetcodeRef];

  const gfgRef = normalizeGfgProblemUrl(rawUrl);
  if (gfgRef) return [gfgRef];

  const codeforcesRef = normalizeCodeforcesProblemUrl(rawUrl);
  if (codeforcesRef) return [codeforcesRef];

  return [];
};

const sanitizeExternalReferences = (rawRefs) => {
  if (!Array.isArray(rawRefs)) return [];

  const deduped = new Map();
  for (const ref of rawRefs) {
    if (!ref || typeof ref !== 'object') continue;
    const platform = String(ref.platform || '').trim().toUpperCase();
    if (!SUPPORTED_VERIFICATION_PLATFORMS.includes(platform)) continue;

    let slug = '';
    if (ref.sourceUrl && !ref.slug) {
      const extracted =
        platform === 'LEETCODE'
          ? normalizeLeetCodeProblemUrl(ref.sourceUrl)
          : platform === 'CODEFORCES'
            ? normalizeCodeforcesProblemUrl(ref.sourceUrl)
            : normalizeGfgProblemUrl(ref.sourceUrl);
      slug = extracted ? extracted.slug : '';
    } else if (platform === 'CODEFORCES') {
      slug = normalizeCodeforcesSlugToken(String(ref.slug || ''));
    } else {
      slug = normalizeSlugToken(String(ref.slug || ''));
    }

    if (!slug) continue;

    const key = `${platform}:${slug}`;
    deduped.set(key, {
      platform,
      slug,
      externalProblemId: typeof ref.externalProblemId === 'string' ? ref.externalProblemId.trim() : '',
      sourceUrl: typeof ref.sourceUrl === 'string' ? ref.sourceUrl.trim() : '',
      verifiedMapping: ref.verifiedMapping !== false,
    });
  }

  return Array.from(deduped.values());
};

const mergeExternalReferences = (existingRefs, derivedRefs) => {
  const existing = sanitizeExternalReferences(existingRefs);
  const derived = sanitizeExternalReferences(derivedRefs);
  const merged = new Map();

  for (const ref of derived) {
    merged.set(`${ref.platform}:${ref.slug}`, ref);
  }
  for (const ref of existing) {
    merged.set(`${ref.platform}:${ref.slug}`, ref);
  }

  return Array.from(merged.values());
};

const getProblemExternalReferences = (problem) => {
  if (!problem) return [];
  const explicit = sanitizeExternalReferences(problem.externalReferences).filter(
    (ref) => ref.verifiedMapping !== false
  );
  if (explicit.length > 0) {
    return explicit;
  }
  return extractExternalReferencesFromUrl(problem.link);
};

const requiresExternalVerification = (problem) =>
  getProblemExternalReferences(problem).length > 0;

module.exports = {
  SUPPORTED_VERIFICATION_PLATFORMS,
  normalizeSlugToken,
  normalizeCodeforcesSlugToken,
  normalizeLeetCodeProblemUrl,
  normalizeGfgProblemUrl,
  normalizeCodeforcesProblemUrl,
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
  mergeExternalReferences,
  getProblemExternalReferences,
  requiresExternalVerification,
};
