import React from 'react';
import { AlertCircle } from 'lucide-react';

export type PreviewSkeletonVariant = 'roadmap' | 'activity' | 'leaderboard';

export interface FeaturePreviewSkeletonProps {
  variant: PreviewSkeletonVariant;
}

export const FeaturePreviewSkeleton: React.FC<FeaturePreviewSkeletonProps> = ({ variant }) => {
  if (variant === 'roadmap') {
    return (
      <div className="w-full max-w-[304px] space-y-[11px]" role="presentation">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3.5 h-[40px]"
          >
            <div className="flex justify-center">
              <div className="h-[22px] w-[22px] rounded-full bg-[var(--feat-row-border)] feat-skeleton-bar" />
            </div>
            <div className="h-[40px] rounded-[10px] border border-[var(--feat-row-border)] bg-[var(--feat-row-bg)] px-4 flex items-center">
              <div
                className="h-3 rounded bg-[var(--feat-row-border)] feat-skeleton-bar"
                style={{ width: idx === 0 ? '42%' : idx === 1 ? '48%' : '62%' }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'activity') {
    return (
      <div className="flex flex-col items-center gap-3.5" role="presentation">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 rounded-full bg-[var(--feat-row-border)] feat-skeleton-bar" />
          <div className="h-3.5 w-24 rounded bg-[var(--feat-row-border)] feat-skeleton-bar" />
        </div>
        <div className="grid grid-flow-col grid-rows-5 gap-[4px]">
          {Array.from({ length: 90 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[11.5px] w-[11.5px] sm:h-[12.5px] sm:w-[12.5px] rounded-[2.5px] bg-[var(--feat-heat-0)] feat-skeleton-bar"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[310px] space-y-[8px]" role="presentation">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="grid grid-cols-[20px_26px_minmax(0,1fr)_auto] items-center gap-2.5 h-[40px] rounded-[10px] border border-[var(--feat-row-border)] bg-[var(--feat-row-bg)] px-3.5"
        >
          <div className="h-3 w-3 rounded bg-[var(--feat-row-border)] feat-skeleton-bar" />
          <div className="h-6 w-6 rounded-full bg-[var(--feat-row-border)] feat-skeleton-bar" />
          <div
            className="h-3 rounded bg-[var(--feat-row-border)] feat-skeleton-bar"
            style={{ width: idx === 0 ? '48%' : idx === 1 ? '66%' : '36%' }}
          />
          <div className="h-3 w-5 rounded bg-[var(--feat-row-border)] feat-skeleton-bar" />
        </div>
      ))}
    </div>
  );
};

export interface FeaturePreviewFallbackProps {
  message: string;
}

export const FeaturePreviewFallback: React.FC<FeaturePreviewFallbackProps> = ({ message }) => (
  <div className="flex flex-col items-center justify-center gap-2 text-center px-4">
    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--feat-row-border)] bg-[var(--feat-row-bg)] text-[var(--feat-row-muted)]">
      <AlertCircle size={16} />
    </div>
    <p className="text-[12.5px] font-medium text-[var(--feat-subtitle)]">{message}</p>
  </div>
);
