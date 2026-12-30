import { useEffect, useRef, useState, type RefObject } from 'react';
import { apiUrl } from '../config';
import { AUTH_STATE_EVENT, getStoredToken, getStoredUser } from '../utils/auth';
import {
  getNearbyLeaderboardEntries,
  type NearbyLeaderboardResult,
} from '../utils/getNearbyLeaderboardEntries';
import {
  getRecentActivityCells,
  type RecentActivitySummary,
} from '../utils/getRecentActivityCells';
import {
  getRoadmapPreviewTopics,
  type RoadmapPreviewResult,
} from '../utils/getRoadmapPreviewTopics';
import { fetchResumeProgress, ProgressFetchError } from '../utils/progressApi';
import { fetchPublicTopics } from '../utils/topicApi';

export type CardPreviewState<T> = {
  loading: boolean;
  error: boolean;
  data: T | null;
};

export interface FeaturePreviewDataState {
  mode: 'guest' | 'authenticated';
  isNearViewport: boolean;
  currentUsername: string | null;
  roadmap: CardPreviewState<RoadmapPreviewResult>;
  activity: CardPreviewState<RecentActivitySummary>;
  leaderboard: CardPreviewState<NearbyLeaderboardResult>;
}

const createIdleCardState = <T,>(loading = false): CardPreviewState<T> => ({
  loading,
  error: false,
  data: null,
});

const getAuthSessionSnapshot = () => {
  const token = getStoredToken();
  const user = getStoredUser();
  const identity = user?.id || user?.username || user?.email || '';
  return {
    token,
    identity,
    username: user?.username || null,
  };
};

/**
 * Manages guest vs authenticated live preview states for the Homepage Feature Showcase.
 * Guarantees strict cross-user isolation, zero unnecessary auth requests in guest mode,
 * viewport-gated lazy fetching, and independent per-card failure handling.
 */
export function useFeaturePreviewData(
  sectionRef: RefObject<HTMLElement | null>
): FeaturePreviewDataState {
  const [session, setSession] = useState(getAuthSessionSnapshot);
  const [isNearViewport, setIsNearViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver !== 'function') {
      return true;
    }
    return false;
  });

  const [roadmap, setRoadmap] = useState<CardPreviewState<RoadmapPreviewResult>>(() =>
    createIdleCardState(Boolean(getAuthSessionSnapshot().token))
  );
  const [activity, setActivity] = useState<CardPreviewState<RecentActivitySummary>>(() =>
    createIdleCardState(Boolean(getAuthSessionSnapshot().token))
  );
  const [leaderboard, setLeaderboard] = useState<CardPreviewState<NearbyLeaderboardResult>>(() =>
    createIdleCardState(Boolean(getAuthSessionSnapshot().token))
  );

  const requestVersionRef = useRef(0);

  // Sync instantly on login, logout, or account switch without retaining prior user data
  useEffect(() => {
    const syncAuth = () => {
      const next = getAuthSessionSnapshot();
      setSession((prev) => {
        if (prev.token !== next.token || prev.identity !== next.identity) {
          requestVersionRef.current += 1;
          setRoadmap(createIdleCardState(Boolean(next.token)));
          setActivity(createIdleCardState(Boolean(next.token)));
          setLeaderboard(createIdleCardState(Boolean(next.token)));
        }
        return next;
      });
    };

    window.addEventListener('storage', syncAuth);
    window.addEventListener(AUTH_STATE_EVENT, syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener(AUTH_STATE_EVENT, syncAuth);
    };
  }, []);

  // Defer authenticated API fetches until section approaches the viewport
  useEffect(() => {
    if (isNearViewport) return;
    const target = sectionRef.current;
    if (!target || typeof IntersectionObserver !== 'function') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px 0px', threshold: 0.01 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isNearViewport, sectionRef]);

  // Fetch authenticated card data independently once near viewport
  useEffect(() => {
    const token = session.token;
    if (!token) {
      setRoadmap(createIdleCardState(false));
      setActivity(createIdleCardState(false));
      setLeaderboard(createIdleCardState(false));
      return;
    }

    if (!isNearViewport) {
      setRoadmap(createIdleCardState(true));
      setActivity(createIdleCardState(true));
      setLeaderboard(createIdleCardState(true));
      return;
    }

    const reqVersion = ++requestVersionRef.current;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const signal = controller?.signal;

    setRoadmap(createIdleCardState(true));
    setActivity(createIdleCardState(true));
    setLeaderboard(createIdleCardState(true));

    const authHeaders = {
      'x-auth-token': token,
      Authorization: `Bearer ${token}`,
    };

    const expireSessionLocally = () => {
      if (reqVersion !== requestVersionRef.current) return;
      requestVersionRef.current += 1;
      setSession({ token: null, identity: '', username: null });
      setRoadmap(createIdleCardState(false));
      setActivity(createIdleCardState(false));
      setLeaderboard(createIdleCardState(false));
    };

    // 1. Roadmap preview (ordered topics + resume recommendation)
    Promise.all([
      fetchPublicTopics().catch(() => []),
      fetchResumeProgress(token, signal),
    ])
      .then(([topics, resumeData]) => {
        if (reqVersion !== requestVersionRef.current) return;
        setRoadmap({
          loading: false,
          error: false,
          data: getRoadmapPreviewTopics(topics, resumeData),
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqVersion !== requestVersionRef.current) return;
        if (err instanceof ProgressFetchError && err.status === 401) {
          expireSessionLocally();
          return;
        }
        setRoadmap({ loading: false, error: true, data: null });
      });

    // 2. Practice activity preview (/api/auth/me -> real streaks + 90-day grid)
    fetch(apiUrl('/api/auth/me'), {
      method: 'GET',
      headers: authHeaders,
      signal,
    })
      .then(async (res) => {
        if (res.status === 401) {
          expireSessionLocally();
          return null;
        }
        if (!res.ok) {
          throw new Error('Failed to load activity');
        }
        return res.json();
      })
      .then((me) => {
        if (!me || reqVersion !== requestVersionRef.current) return;
        const summary = getRecentActivityCells(me.solvedHistory || [], {
          serverCurrentStreak: me.currentStreak,
          serverMaxStreak: me.maxStreak,
        });
        setActivity({ loading: false, error: false, data: summary });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqVersion !== requestVersionRef.current) return;
        setActivity({ loading: false, error: true, data: null });
      });

    // 3. Leaderboard nearby preview (/api/auth/leaderboard?limit=5&nearby=1)
    fetch(apiUrl('/api/auth/leaderboard?limit=5&nearby=1'), {
      method: 'GET',
      headers: authHeaders,
      signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load leaderboard');
        }
        return res.json();
      })
      .then((lbData) => {
        if (reqVersion !== requestVersionRef.current) return;
        const normalized = getNearbyLeaderboardEntries(lbData, session.username);
        setLeaderboard({ loading: false, error: false, data: normalized });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqVersion !== requestVersionRef.current) return;
        setLeaderboard({ loading: false, error: true, data: null });
      });

    return () => {
      controller?.abort();
    };
  }, [isNearViewport, session.token, session.identity, session.username]);

  return {
    mode: session.token ? 'authenticated' : 'guest',
    isNearViewport,
    currentUsername: session.username,
    roadmap,
    activity,
    leaderboard,
  };
}
