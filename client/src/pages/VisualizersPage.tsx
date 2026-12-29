import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from 'lucide-react';
import {
  VISUALIZER_CATEGORIES,
  type VisualizerAlgorithm,
} from '../data/visualizers';
import { apiUrl } from '../config';
import { getCategoryFilterValue, getEffectiveVisualizerType } from '../utils/visualizerDisplay';
import { VisualizerSidebar, type PillarFilter, type SidebarCategoryItem } from '../components/visualizers/VisualizerSidebar';
import { VisualizerToolbar, type ViewMode } from '../components/visualizers/VisualizerToolbar';
import { VisualizerGrid } from '../components/visualizers/VisualizerGrid';
import { VisualizerList } from '../components/visualizers/VisualizerList';

const VIEW_MODE_STORAGE_KEY = 'visualizers:viewMode';

const PILLAR_LABELS: Record<PillarFilter, string> = {
  all: 'All Visualizers',
  algorithm: 'Algorithms',
  'data-structure': 'Data Structures',
  problem: 'Sheet Problems',
};

const SEARCH_PLACEHOLDERS: Record<PillarFilter, string> = {
  all: 'Search visualizers...',
  algorithm: 'Search algorithms...',
  'data-structure': 'Search data structures...',
  problem: 'Search sheet problems...',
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

const getInitialViewMode = (urlParam: string | null): ViewMode => {
  if (urlParam === 'list' || urlParam === 'grid') return urlParam;
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (saved === 'list' || saved === 'grid') return saved;
  }
  return 'grid';
};

const VisualizersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const rawPillar = searchParams.get('pillar');
  const initialPillar: PillarFilter =
    rawPillar === 'all' || rawPillar === 'algorithm' || rawPillar === 'data-structure' || rawPillar === 'problem'
      ? rawPillar
      : 'algorithm';

  const [activePillar, setActivePillar] = useState<PillarFilter>(initialPillar);
  const [viewMode, setViewMode] = useState<ViewMode>(() => getInitialViewMode(searchParams.get('view')));
  const [allVisualizers, setAllVisualizers] = useState<VisualizerAlgorithm[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || searchParams.get('family') || searchParams.get('topic') || 'All'
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>(searchParams.get('difficulty') || 'All');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [page, setPage] = useState(1);

  const pageSize = viewMode === 'list' ? 24 : 18;

  // Global "/" shortcut focuses search input cleanly when not already typing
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
      } else if (e.key === 'Escape' && mobileSidebarOpen) {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);

  const loadVisualizers = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(apiUrl('/api/visualizers'));
      if (!res.ok) {
        throw new Error(`Unable to load visualizers (${res.status})`);
      }
      const data = await res.json();
      const list: VisualizerAlgorithm[] = Array.isArray(data) ? data : [];
      setAllVisualizers(list.filter((v: VisualizerAlgorithm) => v.status === 'available'));
    } catch (err) {
      setAllVisualizers([]);
      setFetchError(err instanceof Error ? err.message : 'Unable to load visualizers right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVisualizers();
  }, [loadVisualizers]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setPage(1);
  }, [activePillar, searchQuery, selectedCategory, selectedDifficulty, viewMode]);

  // Persist view mode in localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    }
  }, [viewMode]);

  // Sync URL query params transparently
  useEffect(() => {
    const next = new URLSearchParams();
    if (activePillar !== 'algorithm') next.set('pillar', activePillar);
    if (viewMode !== 'grid') next.set('view', viewMode);
    if (searchQuery.trim()) next.set('q', searchQuery.trim());
    if (selectedCategory !== 'All') next.set('category', selectedCategory);
    if (selectedDifficulty !== 'All') next.set('difficulty', selectedDifficulty);
    setSearchParams(next, { replace: true });
  }, [activePillar, viewMode, searchQuery, selectedCategory, selectedDifficulty, setSearchParams]);

  const algorithmItems = useMemo(
    () => allVisualizers.filter((v) => getEffectiveVisualizerType(v) === 'algorithm'),
    [allVisualizers]
  );
  const dataStructureItems = useMemo(
    () => allVisualizers.filter((v) => getEffectiveVisualizerType(v) === 'data-structure'),
    [allVisualizers]
  );
  const problemItems = useMemo(
    () => allVisualizers.filter((v) => getEffectiveVisualizerType(v) === 'problem'),
    [allVisualizers]
  );

  const pillarCounts: Record<PillarFilter, number> = useMemo(
    () => ({
      all: allVisualizers.length,
      algorithm: algorithmItems.length,
      'data-structure': dataStructureItems.length,
      problem: problemItems.length,
    }),
    [allVisualizers.length, algorithmItems.length, dataStructureItems.length, problemItems.length]
  );

  const activePool = useMemo(() => {
    if (activePillar === 'algorithm') return algorithmItems;
    if (activePillar === 'data-structure') return dataStructureItems;
    if (activePillar === 'problem') return problemItems;
    return allVisualizers;
  }, [activePillar, allVisualizers, algorithmItems, dataStructureItems, problemItems]);

  // Dynamic category counts generated from actual backend items inside the selected library section
  const sidebarCategories: SidebarCategoryItem[] = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const item of activePool) {
      const cat = getCategoryFilterValue(item);
      if (cat) {
        countMap.set(cat, (countMap.get(cat) || 0) + 1);
      }
    }

    const ordered: string[] = [];
    for (const knownCat of VISUALIZER_CATEGORIES) {
      if (countMap.has(knownCat)) ordered.push(knownCat);
    }
    const remaining = Array.from(countMap.keys())
      .filter((cat) => !ordered.includes(cat))
      .sort((a, b) => a.localeCompare(b));

    return [...ordered, ...remaining].map((cat) => ({
      key: cat,
      label: cat,
      count: countMap.get(cat) || 0,
    }));
  }, [activePool]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    const filtered = activePool.filter((item) => {
      const difficulty = item.problemDifficulty || item.difficulty || 'Medium';
      if (selectedDifficulty !== 'All' && difficulty !== selectedDifficulty) {
        return false;
      }

      if (selectedCategory !== 'All' && getCategoryFilterValue(item) !== selectedCategory) {
        return false;
      }

      if (q) {
        const matchesName = (item.name || '').toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesCategory = (item.category || '').toLowerCase().includes(q);
        const matchesTags = item.tags?.some((t) => t.toLowerCase().includes(q));
        const matchesProb =
          (item.problemTitle || '').toLowerCase().includes(q) ||
          String(item.problemId || '').includes(q);
        const matchesOps = item.operations?.some(
          (op) =>
            (op.name || '').toLowerCase().includes(q) ||
            (op.description || '').toLowerCase().includes(q)
        );
        if (!matchesName && !matchesDesc && !matchesCategory && !matchesTags && !matchesProb && !matchesOps) {
          return false;
        }
      }

      return true;
    });

    return sortVisualizers(filtered);
  }, [activePool, searchQuery, selectedDifficulty, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredItems, safePage, pageSize]
  );

  const handleSelectPillar = (pillar: PillarFilter) => {
    setActivePillar(pillar);
    setSelectedCategory('All');
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedDifficulty('All');
  };

  const headingText = selectedCategory === 'All' ? PILLAR_LABELS[activePillar] : selectedCategory;

  return (
    <div className="vis-library-shell min-h-[calc(100vh-68px)] flex flex-col lg:flex-row">
      {/* Left Navigation Sidebar */}
      <VisualizerSidebar
        activePillar={activePillar}
        onSelectPillar={handleSelectPillar}
        pillarCounts={pillarCounts}
        categories={sidebarCategories}
        activeCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        totalInActivePillar={activePool.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Fluid Main Visualizer Library */}
      <main className="flex-1 min-w-0 px-4 py-5 sm:px-6 lg:pl-[36px] lg:pr-[24px] lg:pt-[22px] pb-12">
        <VisualizerToolbar
          heading={headingText}
          count={filteredItems.length}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          searchPlaceholder={SEARCH_PLACEHOLDERS[activePillar]}
          searchInputRef={searchInputRef}
          difficulty={selectedDifficulty}
          onChangeDifficulty={setSelectedDifficulty}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        {fetchError ? (
          <div className="rounded-[16px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] py-14 px-6 text-center">
            <AlertCircle size={30} className="mx-auto text-[var(--vis-diff-hard)] opacity-85" />
            <h2 className="mt-3 text-[16px] font-semibold text-[var(--vis-text-primary)]">
              Unable to load visualizers
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--vis-text-muted)]">
              {fetchError}
            </p>
            <button
              type="button"
              onClick={loadVisualizers}
              className="mt-4 inline-flex items-center gap-2 rounded-[10px] border border-[var(--vis-border-input)] bg-[var(--vis-badge-bg)] px-4 py-2 text-[13.5px] font-medium text-[var(--vis-text-primary)] hover:border-[var(--vis-border-hover)] transition-colors"
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[19px]">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[285px] animate-pulse overflow-hidden rounded-[16px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] flex flex-col"
              >
                <div className="h-[134px] w-full bg-[var(--vis-preview-bg)] border-b border-[var(--vis-divider)]" />
                <div className="flex-1 px-[18px] py-3.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="h-3.5 w-20 rounded bg-[var(--vis-badge-bg)]" />
                      <div className="h-3.5 w-14 rounded bg-[var(--vis-badge-bg)]" />
                    </div>
                    <div className="mt-2.5 h-5 w-3/5 rounded bg-[var(--vis-badge-bg)]" />
                    <div className="mt-2 h-3.5 w-4/5 rounded bg-[var(--vis-badge-bg)]" />
                  </div>
                  <div className="pt-2.5 border-t border-[var(--vis-divider)] flex items-center justify-between">
                    <div className="h-3.5 w-28 rounded bg-[var(--vis-badge-bg)]" />
                    <div className="h-8 w-8 rounded-full bg-[var(--vis-badge-bg)]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] py-16 px-6 text-center">
            <SlidersHorizontal size={28} className="mx-auto text-[var(--vis-text-muted)] opacity-60" />
            <h2 className="mt-3 text-[17px] font-semibold text-[var(--vis-text-primary)]">
              No visualizers found
            </h2>
            <p className="mt-1 text-[14px] text-[var(--vis-text-muted)]">
              Try changing your search or filters.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-5 inline-flex items-center justify-center rounded-[10px] border border-[var(--vis-border-input)] bg-[var(--vis-badge-bg)] px-4 py-2 text-[13.5px] font-medium text-[var(--vis-text-primary)] hover:border-[var(--vis-border-hover)] transition-colors"
            >
              Clear filters
            </button>
          </div>
        ) : viewMode === 'list' ? (
          <VisualizerList items={paginatedItems} />
        ) : (
          <VisualizerGrid items={paginatedItems} />
        )}

        {/* Pagination Bar when result count exceeds page size */}
        {!loading && !fetchError && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between text-[13px] text-[var(--vis-text-muted)]">
            <span>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredItems.length)} of{' '}
              {filteredItems.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-[9px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] px-3 py-1.5 font-medium text-[var(--vis-text-primary)] disabled:opacity-40 hover:border-[var(--vis-border-hover)] transition-colors"
              >
                <ChevronLeft size={14} />
                Prev
              </button>
              <span className="vis-mono px-2">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-[9px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] px-3 py-1.5 font-medium text-[var(--vis-text-primary)] disabled:opacity-40 hover:border-[var(--vis-border-hover)] transition-colors"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default VisualizersPage;
