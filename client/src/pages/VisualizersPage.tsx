import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Code2,
  ExternalLink,
  Zap,
  Boxes,
  Lightbulb,
  LayoutGrid,
  List,
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import {
  visualizerAlgorithms,
  VISUALIZER_CATEGORIES,
  DATA_STRUCTURE_FAMILIES,
  type VisualizerAlgorithm,
  type VisualizerType,
} from '../data/visualizers';
import { fetchPublicVisualizers } from '../utils/visualizerApi';
import { getCanonicalTopicSlug } from '../utils/topics';

type PillarFilter = 'all' | VisualizerType;
type ViewMode = 'grid' | 'list';

const difficultyDotStyle: Record<string, string> = {
  Easy: 'bg-emerald-500',
  Medium: 'bg-amber-500',
  Hard: 'bg-rose-500',
};

const difficultyTextStyle: Record<string, string> = {
  Easy: 'text-emerald-700 dark:text-emerald-400',
  Medium: 'text-amber-700 dark:text-amber-400',
  Hard: 'text-rose-700 dark:text-rose-400',
};

const formatTopicLabel = (rawTopic: string) => {
  const slug = getCanonicalTopicSlug(rawTopic);
  if (!slug) return 'General';
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const sortVisualizers = (items: VisualizerAlgorithm[]) =>
  [...items].sort((a, b) => {
    const aLive = a.status === 'available' ? 0 : 1;
    const bLive = b.status === 'available' ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const aOrder = a.order ?? 9999;
    const bOrder = b.order ?? 9999;
    if (aOrder !== bOrder) return aOrder - bOrder;
    if (a.problemId && b.problemId && a.problemId !== b.problemId) {
      return a.problemId - b.problemId;
    }
    return a.name.localeCompare(b.name);
  });

const VisualizersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const initialPillar = (searchParams.get('pillar') as PillarFilter) || 'all';
  const validPillar: PillarFilter = ['all', 'algorithm', 'data-structure', 'problem'].includes(initialPillar)
    ? initialPillar
    : 'all';

  const [activePillar, setActivePillar] = useState<PillarFilter>(validPillar);
  const [viewMode, setViewMode] = useState<ViewMode>(
    (searchParams.get('view') as ViewMode) === 'list' ? 'list' : 'grid'
  );
  const [allVisualizers, setAllVisualizers] = useState<VisualizerAlgorithm[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('category') || 'All');
  const [selectedFamily, setSelectedFamily] = useState<string>(searchParams.get('family') || 'All');
  const [selectedTopic, setSelectedTopic] = useState<string>(searchParams.get('topic') || 'All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>(searchParams.get('difficulty') || 'All');
  const [page, setPage] = useState(1);

  const pageSize = viewMode === 'list' ? 14 : 9;

  // "/" keyboard shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [activePillar, searchQuery, selectedCategory, selectedFamily, selectedTopic, selectedDifficulty, viewMode]);

  // Sync filters to URL query string
  useEffect(() => {
    const next = new URLSearchParams();
    if (activePillar !== 'all') next.set('pillar', activePillar);
    if (viewMode !== 'grid') next.set('view', viewMode);
    if (searchQuery.trim()) next.set('q', searchQuery.trim());
    if (activePillar === 'algorithm' && selectedCategory !== 'All') next.set('category', selectedCategory);
    if (activePillar === 'data-structure' && selectedFamily !== 'All') next.set('family', selectedFamily);
    if (activePillar === 'problem' && selectedTopic !== 'All') next.set('topic', selectedTopic);
    if (selectedDifficulty !== 'All') next.set('difficulty', selectedDifficulty);
    setSearchParams(next, { replace: true });
  }, [
    activePillar,
    viewMode,
    searchQuery,
    selectedCategory,
    selectedFamily,
    selectedTopic,
    selectedDifficulty,
    setSearchParams,
  ]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    fetchPublicVisualizers()
      .catch(() => visualizerAlgorithms)
      .then((visData) => {
        if (!isMounted) return;
        const resolvedList = visData && visData.length > 0 ? visData : visualizerAlgorithms;
        setAllVisualizers(resolvedList.filter((v) => v.status === 'available'));
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const algorithmItems = useMemo(
    () => allVisualizers.filter((v) => !v.type || v.type === 'algorithm'),
    [allVisualizers]
  );
  const dataStructureItems = useMemo(
    () => allVisualizers.filter((v) => v.type === 'data-structure'),
    [allVisualizers]
  );
  const problemItems = useMemo(
    () => allVisualizers.filter((v) => v.type === 'problem'),
    [allVisualizers]
  );

  const readyCount = allVisualizers.length;

  // Sub-categories with live counts for the sidebar
  const sidebarCategories = useMemo(() => {
    if (activePillar === 'algorithm') {
      const countMap = new Map<string, number>();
      for (const a of algorithmItems) {
        if (a.category) countMap.set(a.category, (countMap.get(a.category) || 0) + 1);
      }
      const ordered = VISUALIZER_CATEGORIES.filter((c) => countMap.has(c));
      for (const c of countMap.keys()) {
        if (!ordered.includes(c)) ordered.push(c);
      }
      return ordered.map((c) => ({ key: c, label: c, count: countMap.get(c) || 0 }));
    }

    if (activePillar === 'data-structure') {
      const countMap = new Map<string, number>();
      for (const d of dataStructureItems) {
        const fam = d.dataStructureType || 'General';
        countMap.set(fam, (countMap.get(fam) || 0) + 1);
      }
      return DATA_STRUCTURE_FAMILIES.filter((f) => f !== 'All')
        .map((f) => ({ key: f, label: f, count: countMap.get(f) || 0 }))
        .filter((item) => item.count > 0);
    }

    if (activePillar === 'problem') {
      const map = new Map<string, { label: string; count: number }>();
      for (const p of problemItems) {
        const raw = p.problemTopic || p.category || '';
        const slug = getCanonicalTopicSlug(raw);
        if (!slug) continue;
        const prev = map.get(slug);
        map.set(slug, { label: prev?.label || formatTopicLabel(raw), count: (prev?.count || 0) + 1 });
      }
      return Array.from(map.entries())
        .map(([key, val]) => ({ key, label: val.label, count: val.count }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }

    return [];
  }, [activePillar, algorithmItems, dataStructureItems, problemItems]);

  const filteredItems = useMemo(() => {
    let pool: VisualizerAlgorithm[] = allVisualizers;
    if (activePillar === 'algorithm') pool = algorithmItems;
    else if (activePillar === 'data-structure') pool = dataStructureItems;
    else if (activePillar === 'problem') pool = problemItems;

    const q = searchQuery.toLowerCase().trim();

    const filtered = pool.filter((item) => {
      if (selectedDifficulty !== 'All' && (item.problemDifficulty || item.difficulty) !== selectedDifficulty) {
        return false;
      }

      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesCategory = (item.category || '').toLowerCase().includes(q);
        const matchesTags = item.tags?.some((t) => t.toLowerCase().includes(q));
        const matchesProb =
          item.problemTitle?.toLowerCase().includes(q) ||
          String(item.problemId || '').includes(q);
        const matchesOps = item.operations?.some(
          (op) =>
            op.name.toLowerCase().includes(q) ||
            op.description?.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesDesc && !matchesCategory && !matchesTags && !matchesProb && !matchesOps) {
          return false;
        }
      }

      if (activePillar === 'algorithm' && selectedCategory !== 'All') {
        if (item.category !== selectedCategory) return false;
      } else if (activePillar === 'data-structure' && selectedFamily !== 'All') {
        if (item.dataStructureType !== selectedFamily) return false;
      } else if (activePillar === 'problem' && selectedTopic !== 'All') {
        const itemSlug = getCanonicalTopicSlug(item.problemTopic || item.category || '');
        if (itemSlug !== selectedTopic) return false;
      }

      return true;
    });

    return sortVisualizers(filtered);
  }, [
    allVisualizers,
    activePillar,
    algorithmItems,
    dataStructureItems,
    problemItems,
    searchQuery,
    selectedCategory,
    selectedFamily,
    selectedTopic,
    selectedDifficulty,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredItems, safePage, pageSize]
  );

  const handleSelectPillar = (pillar: PillarFilter) => {
    setActivePillar(pillar);
    setSelectedCategory('All');
    setSelectedFamily('All');
    setSelectedTopic('All');
  };

  const activeSubFilter =
    activePillar === 'algorithm'
      ? selectedCategory
      : activePillar === 'data-structure'
      ? selectedFamily
      : activePillar === 'problem'
      ? selectedTopic
      : 'All';

  const handleSelectSubFilter = (key: string) => {
    if (activePillar === 'algorithm') setSelectedCategory(key);
    else if (activePillar === 'data-structure') setSelectedFamily(key);
    else if (activePillar === 'problem') setSelectedTopic(key);
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedFamily('All');
    setSelectedTopic('All');
    setSelectedDifficulty('All');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All' ||
    selectedFamily !== 'All' ||
    selectedTopic !== 'All' ||
    selectedDifficulty !== 'All';

  const countForPillar = (pillar: PillarFilter) => {
    const list =
      pillar === 'algorithm'
        ? algorithmItems
        : pillar === 'data-structure'
        ? dataStructureItems
        : pillar === 'problem'
        ? problemItems
        : allVisualizers;
    return list.length;
  };

  const pillarTabs: Array<{ id: PillarFilter; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: 'All Visualizers', icon: <LayoutGrid size={14} /> },
    { id: 'algorithm', label: 'Algorithms', icon: <Zap size={14} /> },
    { id: 'data-structure', label: 'Data Structures', icon: <Boxes size={14} /> },
    { id: 'problem', label: 'Sheet Problems', icon: <Lightbulb size={14} /> },
  ];

  const activePillarLabel = pillarTabs.find((t) => t.id === activePillar)?.label || 'All Visualizers';

  return (
    <div className="page-shell">
      <AnimatedBackground />

      <main className="page-wrap py-6 sm:py-8">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-7 items-start">
          {/* Elevated Left Navigation Rail */}
          <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-20 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[var(--shadow-sm)] overflow-hidden">
            {/* Sidebar Header */}
            <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
                  Visualizers
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {readyCount} Ready
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                Interactive CS &amp; sheet walkthroughs
              </p>
            </div>

            <div className="p-3 space-y-4">
              {/* Pillar Navigation */}
              <div>
                <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Library
                </p>
                <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
                  {pillarTabs.map((tab) => {
                    const active = activePillar === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectPillar(tab.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all ${
                          active
                            ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] shadow-[var(--shadow-xs)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {tab.icon}
                          <span className="truncate">{tab.label}</span>
                        </span>
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold shrink-0 ${
                            active
                              ? 'bg-white/20 text-[var(--text-inverted)] dark:bg-black/15'
                              : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                          }`}
                        >
                          {countForPillar(tab.id)}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Category / Family / Topic Sub-Nav */}
              {sidebarCategories.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <p className="px-2 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {activePillar === 'algorithm'
                      ? 'Categories'
                      : activePillar === 'data-structure'
                      ? 'Structure Types'
                      : 'Sheet Topics'}
                  </p>
                  <div className="flex lg:flex-col gap-1 overflow-x-auto lg:max-h-[240px] lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <button
                      type="button"
                      onClick={() => handleSelectSubFilter('All')}
                      className={`shrink-0 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                        activeSubFilter === 'All'
                          ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] font-semibold border border-[var(--border-default)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] font-medium border border-transparent'
                      }`}
                    >
                      <span>All</span>
                    </button>
                    {sidebarCategories.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => handleSelectSubFilter(cat.key)}
                        className={`shrink-0 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                          activeSubFilter === cat.key
                            ? 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] font-semibold border border-[var(--border-default)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] font-medium border border-transparent'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span className="text-[10px] text-[var(--text-muted)] shrink-0">{cat.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Main Right Workspace */}
          <section className="flex-1 min-w-0 w-full space-y-4">
            {/* Elevated Toolbar Card */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md p-2.5 shadow-[var(--shadow-xs)] flex flex-wrap items-center gap-2.5">
              <label className="relative flex-1 min-w-[200px] block">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activePillarLabel.toLowerCase()}...`}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] py-1.5 pl-9 pr-10 text-sm outline-none transition-colors focus:border-[var(--border-strong)]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X size={14} />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-flex absolute right-2.5 top-1/2 -translate-y-1/2 items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                    /
                  </kbd>
                )}
              </label>

              {/* Difficulty Segmented Filter */}
              <div className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-0.5">
                {['All', 'Easy', 'Medium', 'Hard'].map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setSelectedDifficulty(diff)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                      selectedDifficulty === diff
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>

              {/* Grid / List View Switcher */}
              <div className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                  aria-label="Grid view"
                  className={`rounded-lg p-1.5 transition-all ${
                    viewMode === 'grid'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  title="Compact list view"
                  aria-label="Compact list view"
                  className={`rounded-lg p-1.5 transition-all ${
                    viewMode === 'list'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <List size={14} />
                </button>
              </div>
            </div>

            {/* Results Area */}
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-40 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div className="h-3.5 w-24 rounded bg-[var(--bg-surface-muted)] mb-3" />
                    <div className="h-5 w-3/4 rounded bg-[var(--bg-surface-muted)] mb-2" />
                    <div className="h-3 w-full rounded bg-[var(--bg-surface-muted)]" />
                  </div>
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] py-12 px-6 text-center shadow-[var(--shadow-xs)]">
                <SlidersHorizontal size={28} className="mx-auto text-[var(--text-muted)] opacity-50" />
                <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                  No visualizers match your filters
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Try adjusting your search or difficulty filter.
                </p>
                {hasActiveFilters && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="button-secondary text-xs font-semibold !py-1.5 !px-3.5"
                    >
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            ) : viewMode === 'list' ? (
              <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)] divide-y divide-[var(--border-subtle)]">
                {paginatedItems.map((item) => (
                  <VisualizerListRow key={item.id} item={item} />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {paginatedItems.map((item) => (
                  <VisualizerCard key={item.id} item={item} />
                ))}
              </div>
            )}

            {/* Compact Pagination Bar */}
            {!loading && totalPages > 1 && (
              <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-muted)]">
                <span>
                  Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredItems.length)} of{' '}
                  {filteredItems.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)] transition-colors"
                  >
                    <ChevronLeft size={14} />
                    Prev
                  </button>
                  <span className="px-2 font-mono">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)] disabled:opacity-40 hover:bg-[var(--bg-surface-hover)] transition-colors"
                  >
                    Next
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

const VisualizerListRow: React.FC<{ item: VisualizerAlgorithm }> = ({ item }) => {
  const isReady = item.status === 'available';
  const isDS = item.type === 'data-structure';
  const isProblem = item.type === 'problem';
  const difficulty = item.problemDifficulty || item.difficulty || 'Medium';

  const categoryLabel = isProblem
    ? `#${item.problemId || ''} · ${formatTopicLabel(item.problemTopic || item.category || '')}`
    : isDS
    ? item.dataStructureType || item.category || 'Data Structure'
    : item.category || 'Algorithm';

  const metaText = isDS
    ? `${item.operations?.length || 0} ops`
    : `Avg ${item.timeComplexity?.average || 'O(n)'}`;

  return (
    <div className="group relative flex items-center justify-between gap-4 px-4 py-3 hover:bg-[var(--bg-surface-hover)] transition-colors">
      <div className="min-w-0 flex-1 flex items-center gap-3">
        <span
          className={`h-2 w-2 rounded-full shrink-0 ${
            difficultyDotStyle[difficulty] || difficultyDotStyle.Medium
          }`}
          title={difficulty}
        />
        <Link
          to={`/visualizers/${item.slug}`}
          className="after:absolute after:inset-0 text-sm font-semibold text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 truncate"
        >
          {item.name}
        </Link>
        <span className="hidden sm:inline-block rounded-md bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] shrink-0">
          {categoryLabel}
        </span>
        {!isReady && (
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] shrink-0">
            <Clock size={10} />
            Soon
          </span>
        )}
      </div>

      <div className="relative z-10 flex items-center gap-3 shrink-0">
        <span className="hidden md:inline font-mono text-xs text-[var(--text-muted)]">
          {metaText}
        </span>
        <span
          className={`text-xs font-semibold w-14 text-right ${
            difficultyTextStyle[difficulty] || difficultyTextStyle.Medium
          }`}
        >
          {difficulty}
        </span>
        {isProblem && item.problemId && (
          <Link
            to={`/problem/${item.problemId}/solution`}
            title="Code Solution"
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Code2 size={13} />
          </Link>
        )}
        <ArrowUpRight size={15} className="text-[var(--text-muted)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400" />
      </div>
    </div>
  );
};

const VisualizerCard: React.FC<{ item: VisualizerAlgorithm }> = ({ item }) => {
  const isReady = item.status === 'available';
  const isDS = item.type === 'data-structure';
  const isProblem = item.type === 'problem';
  const difficulty = item.problemDifficulty || item.difficulty || 'Medium';

  const eyebrow = isProblem
    ? `#${item.problemId || ''} · ${formatTopicLabel(item.problemTopic || item.category || '')}`
    : isDS
    ? item.dataStructureType || item.category || 'Data Structure'
    : item.category || 'Algorithm';

  const metaText = isDS
    ? `${item.operations?.length || 0} ops · Space ${item.spaceComplexity || 'O(n)'}`
    : isProblem
    ? `Avg ${item.timeComplexity?.average || 'O(n)'}`
    : `Avg ${item.timeComplexity?.average || 'O(n)'} · Space ${item.spaceComplexity || 'O(1)'}`;

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-2xl border bg-[var(--bg-surface)] p-5 transition-all duration-200 ${
        isReady
          ? 'border-[var(--border-default)] shadow-[var(--shadow-xs)] hover:border-emerald-500/50 hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5'
          : 'border-[var(--border-subtle)] opacity-80 hover:opacity-100 hover:border-[var(--border-default)]'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate">
            {eyebrow}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {!isReady && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                <Clock size={10} />
                Soon
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                difficultyTextStyle[difficulty] || difficultyTextStyle.Medium
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  difficultyDotStyle[difficulty] || difficultyDotStyle.Medium
                }`}
              />
              {difficulty}
            </span>
          </div>
        </div>

        <Link
          to={`/visualizers/${item.slug}`}
          className="after:absolute after:inset-0 focus:outline-none"
        >
          <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
            {item.name}
          </h3>
        </Link>

        <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
          {item.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-[var(--text-muted)] truncate">
          {metaText}
        </span>

        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          {isProblem && item.problemId && (
            <Link
              to={`/problem/${item.problemId}/solution`}
              title="View Code Solution"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <Code2 size={11} />
              Code
            </Link>
          )}
          {isProblem && item.problemLink && (
            <a
              href={item.problemLink}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Original Problem"
              className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
            >
              <ExternalLink size={11} />
            </a>
          )}
          <span className="inline-flex items-center text-[var(--text-muted)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            <ArrowUpRight size={15} />
          </span>
        </div>
      </div>
    </div>
  );
};

export default VisualizersPage;
