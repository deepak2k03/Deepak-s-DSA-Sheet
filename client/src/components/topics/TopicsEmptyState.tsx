import React from 'react';
import { SlidersHorizontal } from 'lucide-react';

interface TopicsEmptyStateProps {
  onClearFilters: () => void;
}

export const TopicsEmptyState: React.FC<TopicsEmptyStateProps> = ({ onClearFilters }) => (
  <div className="rounded-[15px] border border-[var(--topic-card-border)] bg-[var(--topic-card-bg)] py-16 px-6 text-center">
    <SlidersHorizontal
      size={28}
      className="mx-auto text-[var(--topic-text-muted)] opacity-65"
      aria-hidden="true"
    />
    <h2 className="mt-3.5 text-[18px] font-semibold text-[var(--topic-text-primary)]">
      No topics found
    </h2>
    <p className="mt-1 text-[14.5px] text-[var(--topic-text-muted)]">
      Try adjusting your search or filters.
    </p>
    <button
      type="button"
      onClick={onClearFilters}
      className="mt-5 inline-flex items-center justify-center rounded-[10px] border border-[var(--topic-input-border)] bg-[var(--topic-badge-bg)] px-4 py-2 text-[13.5px] font-medium text-[var(--topic-text-primary)] hover:border-[var(--topic-card-hover-border)] transition-colors"
    >
      Clear filters
    </button>
  </div>
);
