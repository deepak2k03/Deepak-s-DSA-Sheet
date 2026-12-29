import React from 'react';

export const TopicsSkeleton: React.FC = () => (
  <div className="topics-grid">
    {Array.from({ length: 10 }).map((_, idx) => (
      <div
        key={idx}
        className="flex flex-col justify-between rounded-[15px] border border-[var(--topic-card-border)] bg-[var(--topic-card-bg)] p-[22px] min-h-[252px] animate-pulse"
      >
        <div className="pb-4">
          <div className="flex items-start justify-between">
            <div className="h-[52px] w-[52px] rounded-[11px] bg-[var(--topic-badge-bg)]" />
            <div className="h-4 w-14 rounded bg-[var(--topic-badge-bg)]" />
          </div>
          <div className="mt-4 h-6 w-2/3 rounded bg-[var(--topic-badge-bg)]" />
          <div className="mt-2.5 h-4 w-4/5 rounded bg-[var(--topic-badge-bg)]" />
        </div>

        <div className="border-t border-[var(--topic-divider)] pt-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded bg-[var(--topic-badge-bg)]" />
            <div className="h-4 w-9 rounded bg-[var(--topic-badge-bg)]" />
          </div>
          <div className="h-[7px] w-full rounded-full bg-[var(--topic-progress-track)]" />
        </div>
      </div>
    ))}
  </div>
);
