import React from 'react';
import { createPortal } from 'react-dom';
import { FolderTree, Loader2, Plus, Trash2, X } from 'lucide-react';
import type { VisualizerAlgorithm } from '../../../data/visualizers';
import type { VisualizerCategoryItem } from '../../../utils/visualizerApi';

export interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoryManagerInput: string;
  setCategoryManagerInput: (input: string) => void;
  handleCreateCategoryInManager: () => void;
  handleDeleteCategoryInManager: (id: string, name: string) => void;
  categorySubmitting: boolean;
  availableCategoryNames: string[];
  categories: VisualizerCategoryItem[];
  visualizers: VisualizerAlgorithm[];
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  categoryManagerInput,
  setCategoryManagerInput,
  handleCreateCategoryInManager,
  handleDeleteCategoryInManager,
  categorySubmitting,
  availableCategoryNames,
  categories,
  visualizers,
}) => {
  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 sm:p-6 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="surface my-auto w-full max-w-xl max-h-[85vh] overflow-hidden rounded-2xl p-6 shadow-[var(--shadow-xl)] border border-[var(--border-default)] flex flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
              <FolderTree size={16} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Algorithm Categories
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Create, inspect, and organize algorithm categories
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 flex-1 overflow-y-auto">
          {/* Create New Category Card */}
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-muted)] p-4 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] block">
              Add New Category
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={categoryManagerInput}
                onChange={(e) => setCategoryManagerInput(e.target.value)}
                placeholder="e.g. Trees, Backtracking, Trie, Heaps..."
                className="flex-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)] focus:ring-1 focus:ring-[var(--ring-focus)]"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateCategoryInManager();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleCreateCategoryInManager}
                disabled={categorySubmitting || !categoryManagerInput.trim()}
                className="button-primary !px-4 !py-2 text-xs shrink-0 disabled:opacity-50"
              >
                {categorySubmitting ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                <span>Create</span>
              </button>
            </div>
          </div>

          {/* List of Categories */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Available Categories ({availableCategoryNames.length})
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {availableCategoryNames.map((catName) => {
                const matchingCat = categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
                const count = visualizers.filter((v) => v.category === catName).length;
                const canDelete = matchingCat && !matchingCat.isDefault && count === 0;

                return (
                  <div
                    key={catName}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-muted)] p-3"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                      <span className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {catName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-[var(--text-muted)] font-mono">
                        {count} {count === 1 ? 'algo' : 'algos'}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategoryInManager(matchingCat.id, matchingCat.name)}
                          className="text-slate-400 hover:text-rose-400 p-1 rounded"
                          title="Delete unused category"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t border-[var(--border-subtle)] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="button-secondary text-xs font-semibold !py-2 !px-4"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

