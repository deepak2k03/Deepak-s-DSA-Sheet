import React from 'react';
import {
  ArrowUpDown,
  Boxes,
  Code2,
  Cpu,
  FileText,
  FolderTree,
  GitBranch,
  Hash,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link2,
  Network,
  Search,
  Triangle,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import type { VisualizerType } from '../../data/visualizers';

export type PillarFilter = 'all' | VisualizerType;

export interface SidebarCategoryItem {
  key: string;
  label: string;
  count: number;
}

interface VisualizerSidebarProps {
  activePillar: PillarFilter;
  onSelectPillar: (pillar: PillarFilter) => void;
  pillarCounts: Record<PillarFilter, number>;
  categories: SidebarCategoryItem[];
  activeCategory: string;
  onSelectCategory: (category: string) => void;
  totalInActivePillar: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const getCategoryIcon = (label: string) => {
  const key = label.trim().toLowerCase();
  if (key === 'searching') return <Search size={18} strokeWidth={1.8} />;
  if (key === 'sorting') return <ArrowUpDown size={18} strokeWidth={1.8} />;
  if (key === 'graphs') return <Network size={18} strokeWidth={1.8} />;
  if (key === 'trees') return <Workflow size={18} strokeWidth={1.8} />;
  if (key.includes('dynamic')) return <Cpu size={18} strokeWidth={1.8} />;
  if (key.includes('stack') || key.includes('queue')) return <Layers size={18} strokeWidth={1.8} />;
  if (key.includes('linked')) return <Link2 size={18} strokeWidth={1.8} />;
  if (key.includes('heap')) return <Triangle size={18} strokeWidth={1.8} />;
  if (key.includes('trie')) return <GitBranch size={18} strokeWidth={1.8} />;
  if (key.includes('hash')) return <Hash size={18} strokeWidth={1.8} />;
  if (key.includes('basic')) return <Code2 size={18} strokeWidth={1.8} />;
  if (key.includes('array')) return <LayoutGrid size={18} strokeWidth={1.8} />;
  if (key.includes('string')) return <FileText size={18} strokeWidth={1.8} />;
  return <FolderTree size={18} strokeWidth={1.8} />;
};

const LIBRARY_ITEMS: Array<{
  id: PillarFilter;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'all', label: 'All Visualizers', icon: <LayoutGrid size={19} strokeWidth={1.8} /> },
  { id: 'algorithm', label: 'Algorithms', icon: <Zap size={19} strokeWidth={1.8} /> },
  { id: 'data-structure', label: 'Data Structures', icon: <Boxes size={19} strokeWidth={1.8} /> },
  { id: 'problem', label: 'Sheet Problems', icon: <Lightbulb size={19} strokeWidth={1.8} /> },
];

export const VisualizerSidebar: React.FC<VisualizerSidebarProps> = ({
  activePillar,
  onSelectPillar,
  pillarCounts,
  categories,
  activeCategory,
  onSelectCategory,
  totalInActivePillar,
  mobileOpen,
  onCloseMobile,
}) => {
  const renderNavBody = (isDrawer = false) => (
    <div className="flex h-full flex-col">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between px-6 pt-5 pb-5">
        <div className="flex items-center gap-3">
          <Layers
            size={32}
            strokeWidth={1.85}
            className="text-[var(--vis-mint)] shrink-0"
            aria-hidden="true"
          />
          <span className="text-[25px] font-bold tracking-[-0.02em] text-[var(--vis-text-primary)] leading-none">
            Visualizers
          </span>
        </div>

        {isDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-[var(--vis-text-muted)] hover:bg-[var(--vis-cat-active-bg)] hover:text-[var(--vis-text-primary)]"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Scrollable Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-5">
        {/* LIBRARY Section */}
        <div>
          <p className="px-3 mb-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--vis-text-muted)]">
            LIBRARY
          </p>
          <nav aria-label="Visualizer library sections" className="space-y-1">
            {LIBRARY_ITEMS.map((item) => {
              const selected = activePillar === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectPillar(item.id);
                    onCloseMobile();
                  }}
                  aria-current={selected ? 'page' : undefined}
                  className={`w-full h-[43px] flex items-center justify-between gap-2.5 rounded-[10px] px-4 text-[15.5px] font-medium transition-colors duration-150 ${
                    selected
                      ? 'bg-[var(--vis-mint-muted)] text-[var(--vis-mint)]'
                      : 'text-[var(--vis-text-secondary)] hover:bg-[var(--vis-cat-active-bg)] hover:text-[var(--vis-text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`shrink-0 ${
                        selected ? 'text-[var(--vis-mint)]' : 'text-[var(--vis-text-muted)]'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`vis-mono text-[13.5px] font-medium tabular-nums shrink-0 ${
                      selected ? 'text-[var(--vis-text-primary)] font-semibold' : 'text-[var(--vis-text-muted)]'
                    }`}
                  >
                    {pillarCounts[item.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mx-2 border-t border-[var(--vis-divider)]" />

        {/* CATEGORIES Section */}
        <div>
          <p className="px-3 mb-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--vis-text-muted)]">
            CATEGORIES
          </p>
          <nav aria-label="Visualizer categories" className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onCloseMobile();
              }}
              aria-current={activeCategory === 'All' ? 'true' : undefined}
              className={`w-full h-[42px] flex items-center justify-between gap-2.5 rounded-[10px] px-4 text-[15.5px] font-medium transition-colors duration-150 ${
                activeCategory === 'All'
                  ? 'bg-[var(--vis-cat-active-bg)] text-[var(--vis-text-primary)]'
                  : 'text-[var(--vis-text-secondary)] hover:bg-[var(--vis-cat-active-bg)]/60 hover:text-[var(--vis-text-primary)]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Layers
                  size={18}
                  strokeWidth={1.8}
                  className={
                    activeCategory === 'All'
                      ? 'text-[var(--vis-text-primary)] shrink-0'
                      : 'text-[var(--vis-text-muted)] shrink-0'
                  }
                />
                <span className="truncate">All categories</span>
              </span>
              <span
                className={`vis-mono text-[13.5px] font-medium tabular-nums shrink-0 ${
                  activeCategory === 'All'
                    ? 'text-[var(--vis-text-primary)] font-semibold'
                    : 'text-[var(--vis-text-muted)]'
                }`}
              >
                {totalInActivePillar}
              </span>
            </button>

            {categories.map((cat) => {
              const selected = activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.key);
                    onCloseMobile();
                  }}
                  aria-current={selected ? 'true' : undefined}
                  className={`w-full h-[42px] flex items-center justify-between gap-2.5 rounded-[10px] px-4 text-[15.5px] font-medium transition-colors duration-150 ${
                    selected
                      ? 'bg-[var(--vis-cat-active-bg)] text-[var(--vis-text-primary)]'
                      : 'text-[var(--vis-text-secondary)] hover:bg-[var(--vis-cat-active-bg)]/60 hover:text-[var(--vis-text-primary)]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`shrink-0 ${
                        selected ? 'text-[var(--vis-text-primary)]' : 'text-[var(--vis-text-muted)]'
                      }`}
                    >
                      {getCategoryIcon(cat.label)}
                    </span>
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span
                    className={`vis-mono text-[13.5px] font-medium tabular-nums shrink-0 ${
                      selected ? 'text-[var(--vis-text-primary)] font-semibold' : 'text-[var(--vis-text-muted)]'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[272px] xl:w-[298px] shrink-0 border-r border-[var(--vis-divider)] bg-[var(--vis-sidebar-bg)] lg:sticky lg:top-[68px] lg:h-[calc(100vh-68px)]">
        {renderNavBody(false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[298px] max-w-[85vw] h-full border-r border-[var(--vis-divider)] bg-[var(--vis-sidebar-bg)] shadow-2xl">
            {renderNavBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
