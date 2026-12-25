const SUPPORTED_VERIFICATION_PLATFORMS = ['LEETCODE', 'GFG'];

const normalizeSlugToken = (rawSlug) => {
  if (!rawSlug || typeof rawSlug !== 'string') return '';
  return rawSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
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

const extractExternalReferencesFromUrl = (rawUrl) => {
  const leetcodeRef = normalizeLeetCodeProblemUrl(rawUrl);
  if (leetcodeRef) return [leetcodeRef];

  const gfgRef = normalizeGfgProblemUrl(rawUrl);
  if (gfgRef) return [gfgRef];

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
          : normalizeGfgProblemUrl(ref.sourceUrl);
      slug = extracted ? extracted.slug : '';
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
  normalizeLeetCodeProblemUrl,
  normalizeGfgProblemUrl,
  extractExternalReferencesFromUrl,
  sanitizeExternalReferences,
  mergeExternalReferences,
  getProblemExternalReferences,
  requiresExternalVerification,
};
