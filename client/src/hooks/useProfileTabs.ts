import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

export type ProfileTabKey = 'overview' | 'solved' | 'coding-profiles' | 'submissions';

export const PROFILE_TAB_ORDER: ProfileTabKey[] = [
  'overview',
  'solved',
  'coding-profiles',
  'submissions',
];

const VALID_TAB_SET = new Set<ProfileTabKey>(PROFILE_TAB_ORDER);

export const parseProfileTabParam = (rawTab: string | null): ProfileTabKey => {
  if (!rawTab) return 'overview';
  const normalized = rawTab.trim().toLowerCase() as ProfileTabKey;
  return VALID_TAB_SET.has(normalized) ? normalized : 'overview';
};

/**
 * URL-backed tab controller (`?tab=overview|solved|coding-profiles|submissions`)
 * preserving browser Back/Forward history and cleaning invalid tab query params.
 */
export const useProfileTabs = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = parseProfileTabParam(rawTab);

  useEffect(() => {
    if (rawTab !== null && parseProfileTabParam(rawTab) === 'overview' && rawTab.toLowerCase() !== 'overview') {
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  }, [rawTab, searchParams, setSearchParams]);

  const setActiveTab = useCallback(
    (tab: ProfileTabKey, options?: { replace?: boolean }) => {
      const next = new URLSearchParams(searchParams);
      if (tab === 'overview') {
        next.set('tab', 'overview');
      } else {
        next.set('tab', tab);
      }
      setSearchParams(next, { replace: Boolean(options?.replace) });
    },
    [searchParams, setSearchParams]
  );

  return { activeTab, setActiveTab };
};
