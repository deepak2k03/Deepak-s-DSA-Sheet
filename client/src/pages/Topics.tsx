import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import { TopicsEmptyState } from '../components/topics/TopicsEmptyState';
import { TopicsGrid } from '../components/topics/TopicsGrid';
import { TopicsHeader } from '../components/topics/TopicsHeader';
import { TopicsSkeleton } from '../components/topics/TopicsSkeleton';
import { TopicsToolbar } from '../components/topics/TopicsToolbar';
import { useToast } from '../contexts/ToastContext';
import { defaultTopics, type TopicDefinition } from '../data/topics';
import { AUTH_STATE_EVENT, getStoredToken, getStoredUser } from '../utils/auth';
import {
  fetchResumeProgress,
  ProgressFetchError,
  type ResumeProgressResponse,
  type ResumeTopicEntry,
} from '../utils/progressApi';
import { fetchPublicTopics } from '../utils/topicApi';
import {
  filterTopicEntries,
  type TopicCompletionStatusFilter,
} from '../utils/topicMeta';
import { getCanonicalTopicSlug } from '../utils/topics';

const TOPICS_CACHE_KEY = 'dsa_public_topics_cache';

const readCachedTopics = (): TopicDefinition[] => {
  try {
    const cached = sessionStorage.getItem(TOPICS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage parse/access errors
  }
  return [];
};

const TopicsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const progressRequestIdRef = useRef(0);
  const progressAbortRef = useRef<AbortController | null>(null);

  const [topics, setTopics] = useState<TopicDefinition[]>(() => readCachedTopics());
  const [loadingTopics, setLoadingTopics] = useState(() => topics.length === 0);
  const [topicsError, setTopicsError] = useState<string | null>(null);

  const [authToken, setAuthToken] = useState<string | null>(() => getStoredToken());
  const [authUserIdentity, setAuthUserIdentity] = useState<string>(() => {
    const user = getStoredUser();
    return user?.id || user?.username || user?.email || '';
  });

  const [resumeData, setResumeData] = useState<ResumeProgressResponse | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<boolean>(() => Boolean(getStoredToken()));
  const [progressError, setProgressError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [completionStatus, setCompletionStatus] = useState<TopicCompletionStatusFilter>('all');
  const [resumeDropdownOpen, setResumeDropdownOpen] = useState(false);

  const loadTopics = useCallback(async () => {
    try {
      setTopicsError(null);
      const data = await fetchPublicTopics();
      setTopics(data);
      try {
        sessionStorage.setItem(TOPICS_CACHE_KEY, JSON.stringify(data));
      } catch {
        // Ignore session cache errors
      }
    } catch {
      if (topics.length === 0) {
        setTopics(defaultTopics);
        setTopicsError('Could not refresh topic catalog from the server.');
      }
    } finally {
      setLoadingTopics(false);
    }
  }, [topics.length]);

  const loadPersonalizedProgress = useCallback(
    async (token: string | null, options?: { silent?: boolean }) => {
      progressAbortRef.current?.abort();

      if (!token) {
        setResumeData(null);
        setProgressError(null);
        setLoadingProgress(false);
        return;
      }

      const reqId = ++progressRequestIdRef.current;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      progressAbortRef.current = controller;

      if (!options?.silent) {
        setLoadingProgress(true);
      }
      setProgressError(null);

      try {
        const data = await fetchResumeProgress(token, controller?.signal);
        if (reqId !== progressRequestIdRef.current) return;
        setResumeData(data);
        setProgressError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (reqId !== progressRequestIdRef.current) return;

        if (err instanceof ProgressFetchError && err.status === 401) {
          setResumeData(null);
          setAuthToken(null);
          setProgressError(null);
        } else {
          setProgressError(
            err instanceof Error ? err.message : 'Unable to sync learning progress.'
          );
        }
      } finally {
        if (reqId === progressRequestIdRef.current) {
          setLoadingProgress(false);
        }
      }
    },
    []
  );

  // Sync account switches & logout instantaneously without stale cross-user leakage
  useEffect(() => {
    const syncAuthSession = () => {
      const nextToken = getStoredToken();
      const nextUser = getStoredUser();
      const nextIdentity = nextUser?.id || nextUser?.username || nextUser?.email || '';

      if (!nextToken || nextIdentity !== authUserIdentity) {
        setResumeData(null);
        setResumeDropdownOpen(false);
      }
      setAuthToken(nextToken);
      setAuthUserIdentity(nextIdentity);
    };

    window.addEventListener('storage', syncAuthSession);
    window.addEventListener(AUTH_STATE_EVENT, syncAuthSession);
    return () => {
      window.removeEventListener('storage', syncAuthSession);
      window.removeEventListener(AUTH_STATE_EVENT, syncAuthSession);
    };
  }, [authUserIdentity]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  useEffect(() => {
    loadPersonalizedProgress(authToken);
    return () => {
      progressAbortRef.current?.abort();
    };
  }, [authToken, authUserIdentity, loadPersonalizedProgress]);

  // Revalidate silently when returning to a stale tab without polling
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && authToken) {
        loadPersonalizedProgress(authToken, { silent: Boolean(resumeData) });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [authToken, resumeData, loadPersonalizedProgress]);

  // Global "/" shortcut focuses search input cleanly when not already editing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Guest / public fallback calculations when user is not logged in
  const fallbackOverall = useMemo(() => {
    const total = topics.reduce((sum, t) => sum + (t.problemCount || 0), 0);
    return { solved: 0, total, percentage: 0 };
  }, [topics]);

  const fallbackFirstTopic = useMemo(() => {
    const available = topics.find((t) => (t.problemCount || 0) > 0);
    if (!available) return null;
    const slug = getCanonicalTopicSlug(available.slug);
    const problemSuffix = available.firstProblemId
      ? `?resumeProblem=${available.firstProblemId}`
      : '';
    return {
      targetPath: `/topic/${slug}${problemSuffix}`,
      slug,
    };
  }, [topics]);

  const overallProgress = resumeData?.overallProgress || fallbackOverall;
  const learningState = resumeData
    ? resumeData.learningState
    : fallbackOverall.total > 0
      ? 'NOT_STARTED'
      : 'EMPTY';
  const ctaLabel = resumeData
    ? resumeData.ctaLabel
    : fallbackOverall.total > 0
      ? 'Start learning'
      : 'No problems available';
  const recentTopics = resumeData?.recentTopics || [];
  const hasReliableActivity = Boolean(resumeData?.hasReliableActivity);

  const getTopicProgress = useCallback(
    (topic: TopicDefinition) => {
      const canonicalSlug = getCanonicalTopicSlug(topic.slug);
      const fromServer =
        resumeData?.topicProgress?.[canonicalSlug] ||
        resumeData?.topicProgress?.[topic.slug];
      if (fromServer) {
        return {
          solved: fromServer.solved,
          total: fromServer.total,
        };
      }
      return {
        solved: 0,
        total: topic.problemCount || 0,
      };
    },
    [resumeData]
  );

  const filteredTopics = useMemo(
    () =>
      filterTopicEntries(topics, {
        searchQuery,
        difficulty: selectedDifficulty,
        completionStatus,
        getProgress: getTopicProgress,
      }),
    [topics, searchQuery, selectedDifficulty, completionStatus, getTopicProgress]
  );

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedDifficulty('All');
    setCompletionStatus('all');
  }, []);

  const handleResumePrimaryClick = useCallback(() => {
    setResumeDropdownOpen(false);
    if (authToken && !resumeData) {
      showToast('Unable to determine your next problem. Please retry loading progress.', 'error');
      return;
    }

    const target = resumeData?.recommendedTopic?.targetPath || fallbackFirstTopic?.targetPath;
    if (!target) {
      showToast('No available topics or problems found yet.', 'error');
      return;
    }
    navigate(target);
  }, [authToken, resumeData, fallbackFirstTopic, navigate, showToast]);

  const handleSelectRecentTopic = useCallback(
    (topic: ResumeTopicEntry) => {
      setResumeDropdownOpen(false);
      if (!topic.targetPath) {
        showToast('Could not open the selected topic.', 'error');
        return;
      }
      navigate(topic.targetPath);
    },
    [navigate, showToast]
  );

  return (
    <div className="topics-page-shell min-h-[calc(100vh-68px)] flex flex-col">
      <main className="page-wrap flex-1 pt-8 sm:pt-9 pb-16">
        <TopicsHeader
          totalTopicsCount={loadingTopics && topics.length === 0 ? null : topics.length}
          overallProgress={overallProgress}
          learningState={learningState}
          ctaLabel={ctaLabel}
          recentTopics={recentTopics}
          hasReliableActivity={hasReliableActivity}
          loadingTopics={loadingTopics}
          loadingProgress={Boolean(authToken) && loadingProgress && !resumeData && !progressError}
          dropdownOpen={resumeDropdownOpen}
          onToggleDropdown={() => setResumeDropdownOpen((prev) => !prev)}
          onCloseDropdown={() => setResumeDropdownOpen(false)}
          onPrimaryClick={handleResumePrimaryClick}
          onSelectTopic={handleSelectRecentTopic}
        />

        {(progressError || topicsError) && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--topic-card-border)] bg-[var(--topic-card-bg)] px-4 py-3 text-[13.5px] text-[var(--topic-text-secondary)]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle size={16} className="text-[var(--topic-diff-hard)] shrink-0" />
              <span className="truncate">{progressError || topicsError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (topicsError) loadTopics();
                if (progressError && authToken) loadPersonalizedProgress(authToken);
              }}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--topic-input-border)] bg-[var(--topic-badge-bg)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--topic-text-primary)] hover:border-[var(--topic-card-hover-border)] transition-colors shrink-0"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        )}

        <TopicsToolbar
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          searchInputRef={searchInputRef}
          difficulty={selectedDifficulty}
          onChangeDifficulty={setSelectedDifficulty}
          completionStatus={completionStatus}
          onChangeCompletionStatus={setCompletionStatus}
          onStatusMenuOpen={() => setResumeDropdownOpen(false)}
        />

        {loadingTopics && topics.length === 0 ? (
          <TopicsSkeleton />
        ) : filteredTopics.length === 0 ? (
          <TopicsEmptyState onClearFilters={handleClearFilters} />
        ) : (
          <TopicsGrid topics={filteredTopics} getProgress={getTopicProgress} />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default TopicsPage;
