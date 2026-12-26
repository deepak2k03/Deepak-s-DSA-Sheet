import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Filter, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import AnimatedBackground from '../components/AnimatedBackground';
import Footer from '../components/Footer';
import { apiUrl } from '../config';
import { defaultTopics, getTopicIcon, type TopicDefinition } from '../data/topics';
import { getStoredToken } from '../utils/auth';
import { fetchPublicTopics } from '../utils/topicApi';
import { getCanonicalTopicSlug } from '../utils/topics';

const TOPICS_BATCH_SIZE = 12;
const TOPICS_CACHE_KEY = 'dsa_public_topics_cache';

const difficultyStyle: Record<string, string> = {
  Easy: 'text-emerald-700 bg-emerald-50 border border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/30 dark:border-emerald-900/30',
  Medium: 'text-amber-700 bg-amber-50 border border-amber-200 dark:text-amber-400 dark:bg-amber-950/30 dark:border-amber-900/30',
  Hard: 'text-rose-700 bg-rose-50 border border-rose-200 dark:text-rose-400 dark:bg-rose-950/30 dark:border-rose-900/30',
};

const TopicsPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);
  const [topics, setTopics] = useState<TopicDefinition[]>(() => {
    try {
      const cached = sessionStorage.getItem(TOPICS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore cache read errors
    }
    return [];
  });
  const [solvedByTopic, setSolvedByTopic] = useState<Record<string, number>>({});
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(() => topics.length === 0);
  const [visibleCount, setVisibleCount] = useState(TOPICS_BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Load topics immediately without blocking on user progress
    fetchPublicTopics()
      .catch(() => defaultTopics)
      .then((topicsData) => {
        if (!isMounted) return;
        setTopics(topicsData);
        setLoading(false);
        try {
          sessionStorage.setItem(TOPICS_CACHE_KEY, JSON.stringify(topicsData));
        } catch {
          // Ignore cache write errors
        }
      });

    // Lazy-load user solved progress in the background
    const token = getStoredToken();
    if (token) {
      Promise.all([
        fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } }).catch(() => null),
        fetch(apiUrl('/api/problems/all')).catch(() => null),
      ]).then(async ([userRes, problemsRes]) => {
        if (!isMounted || !userRes?.ok || !problemsRes?.ok) return;
        try {
          const [userData, problemsData] = await Promise.all([userRes.json(), problemsRes.json()]);
          if (!isMounted) return;
          const solvedSet = new Set((userData.solvedProblems || []).map(String));
          const counts: Record<string, number> = {};
          if (Array.isArray(problemsData)) {
            for (const prob of problemsData) {
              if (solvedSet.has(String(prob.id))) {
                const slug = getCanonicalTopicSlug(prob.topic || '');
                if (slug) counts[slug] = (counts[slug] || 0) + 1;
              }
            }
          }
          setSolvedByTopic(counts);
          setIsAuthenticated(true);
        } catch {
          // Ignore progress parse errors
        }
      });
    }

    return () => {
      isMounted = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      topics.filter(
        ({ name, difficulty }) =>
          name.toLowerCase().includes(searchQuery.toLowerCase()) &&
          (!selectedDifficulty || difficulty === selectedDifficulty)
      ),
    [topics, searchQuery, selectedDifficulty]
  );

  // Reset batch window when search/difficulty filter changes
  useEffect(() => {
    setVisibleCount(TOPICS_BATCH_SIZE);
  }, [searchQuery, selectedDifficulty]);

  const shown = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMore = visibleCount < filtered.length;

  // Progressive lazy loading via IntersectionObserver
  useEffect(() => {
    if (loading || !hasMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + TOPICS_BATCH_SIZE, filtered.length));
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, hasMore, filtered.length]);

  return (
    <div className="page-shell">
      <AnimatedBackground />
      <main className="page-wrap py-10 sm:py-14">
        <header className="border-b border-[var(--border-subtle)] pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">Topics</h1>
            <p className="mt-2 text-lg text-[var(--text-secondary)]">A deliberate collection of core DSA patterns.</p>
          </div>
          <p className="text-sm font-medium text-[var(--text-muted)]">{topics.length || '—'} tracks available</p>
        </header>

        {/* Filters */}
        <div className="flex flex-col gap-4 sm:flex-row mb-8">
          <label className="relative flex-1 block">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[var(--text-primary)] focus:ring-1 focus:ring-[var(--text-primary)]"
            />
          </label>
          <div className="flex gap-2">
            {['Easy', 'Medium', 'Hard'].map((diff) => (
              <button
                onClick={() => setSelectedDifficulty(selectedDifficulty === diff ? null : diff)}
                key={diff}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium border transition-colors ${
                  selectedDifficulty === diff
                    ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--text-inverted)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: TOPICS_BATCH_SIZE }).map((_, i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-10 w-10 rounded-lg bg-[var(--bg-surface-muted)]" />
                    <div className="h-5 w-14 rounded-md bg-[var(--bg-surface-muted)]" />
                  </div>
                  <div className="h-5 w-2/3 rounded bg-[var(--bg-surface-muted)] mb-2" />
                  <div className="h-3.5 w-full rounded bg-[var(--bg-surface-muted)] mb-1.5" />
                  <div className="h-3.5 w-4/5 rounded bg-[var(--bg-surface-muted)]" />
                </div>
                <div className="h-4 w-24 rounded bg-[var(--bg-surface-muted)]" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {shown.map((topic) => {
                const total = topic.problemCount || 0;
                const solvedCount = solvedByTopic[getCanonicalTopicSlug(topic.slug)] || 0;
                const pct = total > 0 ? Math.min(100, Math.round((solvedCount / total) * 100)) : 0;

                return (
                  <Link
                    key={topic.id || topic.slug}
                    to={`/topic/${topic.slug}`}
                    className="group flex flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] text-[var(--text-primary)]">
                        {getTopicIcon(topic.iconKey)}
                      </div>
                      <span className={`rounded-md px-2 py-1 text-xs font-semibold ${difficultyStyle[topic.difficulty]}`}>
                        {topic.difficulty}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">{topic.name}</h2>
                    <p className="mt-1 text-sm text-[var(--text-secondary)] line-clamp-2 mb-4 flex-1">
                      {topic.description}
                    </p>

                    {isAuthenticated && total > 0 && (
                      <div className="mb-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                          <span>
                            {solvedCount} / {total} solved
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-inset)] transition-colors group-hover:bg-[var(--border-default)] dark:group-hover:bg-[var(--border-strong)]">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 mt-auto">
                      <span className="text-sm text-[var(--text-muted)] font-medium">{total} problems</span>
                      <span className="flex items-center gap-1 text-[var(--text-primary)] text-sm font-medium opacity-0 -translate-x-2 transition-all group-hover:opacity-100 group-hover:translate-x-0">
                        Open <ArrowRight size={16} />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {hasMore && (
              <div ref={sentinelRef} className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(prev + TOPICS_BATCH_SIZE, filtered.length))}
                  className="button-secondary text-xs font-semibold !py-2 !px-5"
                >
                  Load more topics ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}

            {!filtered.length && (
              <div className="py-24 text-center rounded-xl border border-dashed border-[var(--border-strong)]">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] text-[var(--text-muted)]">
                  <Filter size={20} />
                </span>
                <h2 className="mt-4 font-semibold text-[var(--text-primary)]">No matching topics</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">Try another search or difficulty.</p>
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default TopicsPage;
