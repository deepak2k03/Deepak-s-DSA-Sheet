import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  BookOpen,
  AlertCircle,
  Loader2,
  Database,
  ExternalLink,
  Code2,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import VisualizerFrame from '../components/VisualizerFrame';
import {
  getVisualizerBySlug,
  getVisualizersByCategory,
  type VisualizerAlgorithm,
} from '../data/visualizers';
import {
  fetchVisualizerBySlug,
  fetchPublicVisualizers,
  getAdminVisualizerPreviewToken,
} from '../utils/visualizerApi';
import { apiUrl } from '../config';
import { getStoredToken, getStoredUser } from '../utils/auth';
import { getCanonicalTopicSlug } from '../utils/topics';

type InspectorTab = 'overview' | 'operations' | 'related';

const difficultyBadgeStyle: Record<string, string> = {
  Easy: 'text-emerald-700 bg-emerald-50 border-emerald-200/60 dark:text-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-500/30',
  Medium: 'text-amber-700 bg-amber-50 border-amber-200/60 dark:text-amber-400 dark:bg-amber-950/40 dark:border-amber-500/30',
  Hard: 'text-rose-700 bg-rose-50 border-rose-200/60 dark:text-rose-400 dark:bg-rose-950/40 dark:border-rose-500/30',
};

const VisualizerDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [algorithm, setAlgorithm] = useState<VisualizerAlgorithm | null>(() => getVisualizerBySlug(slug || '') || null);
  const [loading, setLoading] = useState(!algorithm);
  const [allVisualizers, setAllVisualizers] = useState<VisualizerAlgorithm[]>([]);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');
  const [draftPreviewToken, setDraftPreviewToken] = useState<string | null>(null);
  const [draftPreviewLoading, setDraftPreviewLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (slug) {
      const local = getVisualizerBySlug(slug) || null;
      setAlgorithm(local);
      setInspectorTab('overview');
      if (!local) setLoading(true);

      fetchVisualizerBySlug(slug)
        .then((algo) => {
          if (isMounted && algo) {
            setAlgorithm(algo);
          }
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });

      fetchPublicVisualizers().then((list) => {
        if (isMounted) setAllVisualizers(list);
      });
    }
    return () => {
      isMounted = false;
    };
  }, [slug]);

  useEffect(() => {
    const stored = getStoredUser();
    const isAdminUser = stored?.role === 'admin' && Boolean(getStoredToken());
    if (!algorithm || algorithm.status === 'available' || !isAdminUser) {
      setDraftPreviewToken(null);
      setDraftPreviewLoading(false);
      return;
    }

    let isMounted = true;
    const target = algorithm.id || algorithm.slug;
    setDraftPreviewLoading(true);
    setDraftPreviewToken(null);

    getAdminVisualizerPreviewToken(target)
      .then((tok) => {
        if (isMounted) setDraftPreviewToken(tok);
      })
      .catch(() => {
        if (isMounted) setDraftPreviewToken(null);
      })
      .finally(() => {
        if (isMounted) setDraftPreviewLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [algorithm?.id, algorithm?.slug, algorithm?.status]);

  if (loading) {
    return (
      <div className="page-shell flex flex-col items-center justify-center min-h-[60vh]">
        <AnimatedBackground />
        <Loader2 size={32} className="animate-spin text-emerald-500 mb-3" />
        <p className="text-sm text-[var(--text-muted)]">Loading visualizer...</p>
      </div>
    );
  }

  if (!algorithm) {
    return (
      <div className="page-shell">
        <AnimatedBackground />
        <div className="page-wrap py-20 text-center">
          <AlertCircle size={44} className="mx-auto text-amber-500 mb-4" />
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Visualizer Not Found</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            The requested visualizer does not exist or may have been moved.
          </p>
          <div className="mt-6">
            <Link to="/visualizers" className="button-primary text-sm font-semibold inline-flex items-center gap-1.5">
              <ArrowLeft size={16} />
              Back to Visualizers
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isDataStructure = algorithm.type === 'data-structure';
  const isProblem = algorithm.type === 'problem';
  const operations = algorithm.operations || [];
  const storedUser = getStoredUser();
  const isStaff = storedUser?.role === 'admin';
  const isReady = algorithm.status === 'available';

  const pool = allVisualizers.length > 0 ? allVisualizers : getVisualizersByCategory(algorithm.category);
  const samePillar = pool.filter(
    (item) => item.slug !== algorithm.slug && (item.type === algorithm.type || (!item.type && !algorithm.type))
  );
  const exactCategoryMatches = samePillar.filter((item) => {
    if (isDataStructure) {
      return (item.dataStructureType || item.category) === (algorithm.dataStructureType || algorithm.category);
    }
    if (isProblem) {
      return (
        getCanonicalTopicSlug(item.problemTopic || item.category || '') ===
        getCanonicalTopicSlug(algorithm.problemTopic || algorithm.category || '')
      );
    }
    return item.category === algorithm.category;
  });
  const relatedVisualizers = [
    ...exactCategoryMatches,
    ...samePillar.filter((item) => !exactCategoryMatches.some((m) => m.slug === item.slug)),
  ].sort((a, b) => (a.status === 'available' ? 0 : 1) - (b.status === 'available' ? 0 : 1));

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    ...(isDataStructure ? [{ id: 'operations' as const, label: `Operations (${operations.length})` }] : []),
    { id: 'related', label: `Related (${Math.min(relatedVisualizers.length, 6)})` },
  ];

  return (
    <div className="page-shell">
      <AnimatedBackground />

      <main className="page-wrap py-2 sm:py-3">
        {/* Compact Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/visualizers"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors shrink-0"
            >
              <ArrowLeft size={14} />
              All
            </Link>

            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-primary)] truncate">
                {algorithm.name}
              </h1>
              <span
                className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                  difficultyBadgeStyle[algorithm.problemDifficulty || algorithm.difficulty || 'Medium']
                }`}
              >
                {algorithm.problemDifficulty || algorithm.difficulty}
              </span>
              {!isReady && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] shrink-0">
                  <Clock size={10} />
                  {isStaff ? 'Draft' : 'Coming Soon'}
                </span>
              )}
            </div>
          </div>

          {isProblem && (
            <div className="flex items-center gap-2 shrink-0">
              {algorithm.problemLink && (
                <a
                  href={algorithm.problemLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-secondary text-xs font-semibold !py-1.5 !px-3 inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={12} />
                  Problem
                </a>
              )}
              {algorithm.problemId && (
                <Link
                  to={`/problem/${algorithm.problemId}/solution`}
                  className="button-primary text-xs font-semibold !py-1.5 !px-3 inline-flex items-center gap-1.5"
                >
                  <Code2 size={12} />
                  Code Solution
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Side-by-Side Studio Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Interactive Canvas */}
          <section className="lg:col-span-8 xl:col-span-9">
            {!isReady && !isStaff ? (
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 sm:p-16 text-center shadow-sm min-h-[420px] flex flex-col items-center justify-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-emerald-600 dark:text-emerald-400">
                  <Clock size={22} />
                </div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Interactive Animation Coming Soon
                </h2>
                <p className="mt-2 max-w-md text-sm text-[var(--text-secondary)] leading-relaxed">
                  We&apos;re building the interactive animation for{' '}
                  <span className="font-semibold text-[var(--text-primary)]">{algorithm.name}</span>.
                  Review the complexity and key concepts in the panel beside this view.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <Link
                    to="/visualizers"
                    className="button-secondary text-xs font-semibold !py-2 !px-4 inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft size={14} />
                    Browse Ready Visualizers
                  </Link>
                  {isProblem && algorithm.problemId && (
                    <Link
                      to={`/problem/${algorithm.problemId}/solution`}
                      className="button-primary text-xs font-semibold !py-2 !px-4 inline-flex items-center gap-1.5"
                    >
                      <Code2 size={14} />
                      View Code Solution
                    </Link>
                  )}
                </div>
              </div>
            ) : !isReady && draftPreviewLoading ? (
              <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center shadow-sm min-h-[420px] flex flex-col items-center justify-center">
                <Loader2 size={28} className="animate-spin text-emerald-500 mb-3" />
                <p className="text-xs text-[var(--text-muted)]">Authorizing draft preview...</p>
              </div>
            ) : (
              (() => {
                const rawRenderUrl = algorithm.renderUrl
                  ? apiUrl(algorithm.renderUrl)
                  : apiUrl(`/api/visualizers/render/${algorithm.slug}`);
                const cacheKey = algorithm.updatedAt
                  ? new Date(algorithm.updatedAt).getTime()
                  : (algorithm.fileChecksum || '1');
                const separator = rawRenderUrl.includes('?') ? '&' : '?';
                const withCacheBuster = `${rawRenderUrl}${separator}v=${cacheKey}`;
                const renderSrc = !isReady && isStaff && draftPreviewToken
                  ? `${withCacheBuster}&previewToken=${encodeURIComponent(draftPreviewToken)}`
                  : withCacheBuster;

                return (
                  <VisualizerFrame
                    key={`${algorithm.slug}-${cacheKey}-${draftPreviewToken || 'live'}`}
                    src={renderSrc}
                    title={`${algorithm.name} Visualizer`}
                    status={algorithm.status}
                    aspectRatio="tall"
                  />
                );
              })()
            )}
          </section>

          {/* Right: Tabbed Inspector Panel (No page scroll needed) */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden flex flex-col lg:h-[calc(100vh-8.75rem)] lg:min-h-[424px]">
            {/* Inspector Tabs */}
            <div className="flex items-center gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1.5 shrink-0">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInspectorTab(tab.id)}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                    inspectorTab === tab.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Inspector Body */}
            <div className="p-4 space-y-5 overflow-y-auto flex-1">
              {inspectorTab === 'overview' && (
                <>
                  {/* Description */}
                  <div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {algorithm.description}
                    </p>
                  </div>

                  {/* Complexity / Problem Info */}
                  <div className="space-y-2">
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                      <Clock size={12} />
                      {isProblem ? 'Problem Details' : 'Complexity'}
                    </h2>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] divide-y divide-[var(--border-subtle)] text-xs">
                      {isProblem ? (
                        <>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Problem ID</span>
                            <span className="font-mono font-bold text-[var(--text-primary)]">#{algorithm.problemId || 'N/A'}</span>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Topic</span>
                            <span className="font-semibold text-[var(--text-primary)]">{algorithm.problemTopic || algorithm.category}</span>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Target Time</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{algorithm.timeComplexity?.average || 'O(n)'}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Best Time</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{algorithm.timeComplexity?.best || 'O(1)'}</span>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Average Time</span>
                            <span className="font-mono font-bold text-amber-700 dark:text-amber-400">{algorithm.timeComplexity?.average || 'O(n)'}</span>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Worst Time</span>
                            <span className="font-mono font-bold text-rose-700 dark:text-rose-400">{algorithm.timeComplexity?.worst || 'O(n)'}</span>
                          </div>
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="text-[var(--text-muted)]">Space</span>
                            <span className="font-mono font-bold text-[var(--text-primary)]">{algorithm.spaceComplexity || 'O(1)'}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Key Concepts */}
                  {algorithm.keyConcepts && algorithm.keyConcepts.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                        <BookOpen size={12} />
                        Key Concepts
                      </h2>
                      <ul className="space-y-2">
                        {algorithm.keyConcepts.map((concept, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span>{concept}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Tags */}
                  {algorithm.tags && algorithm.tags.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                      {algorithm.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[var(--bg-surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}

              {inspectorTab === 'operations' && isDataStructure && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <Database size={12} />
                      Core Operations
                    </span>
                    <span>{operations.length}</span>
                  </div>

                  {operations.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      No operations listed for this structure.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {operations.map((op, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-xs text-[var(--text-primary)]">{op.name}</span>
                            <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              {op.timeComplexity}
                            </span>
                          </div>
                          {op.description && (
                            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                              {op.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {inspectorTab === 'related' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <span className="flex items-center gap-1.5">
                      <Layers size={12} />
                      Related Visualizers
                    </span>
                  </div>

                  {relatedVisualizers.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] italic">
                      No related visualizers found.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {relatedVisualizers.slice(0, 6).map((item) => (
                        <Link
                          key={item.id}
                          to={`/visualizers/${item.slug}`}
                          className="group flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {item.dataStructureType || item.problemTopic || item.category} · {item.problemDifficulty || item.difficulty}
                            </p>
                          </div>
                          <ArrowUpRight size={14} className="text-[var(--text-muted)] shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default VisualizerDetailPage;
