import React from 'react';
import type { LearningState, OverallProgressSummary, ResumeTopicEntry } from '../../utils/progressApi';
import { OverallProgressRing } from './OverallProgressRing';
import { ResumeLearningSplitButton } from './ResumeLearningSplitButton';

interface TopicsHeaderProps {
  totalTopicsCount: number | null;
  overallProgress: OverallProgressSummary;
  learningState: LearningState;
  ctaLabel: string;
  recentTopics: ResumeTopicEntry[];
  hasReliableActivity: boolean;
  loadingTopics: boolean;
  loadingProgress: boolean;
  dropdownOpen: boolean;
  onToggleDropdown: () => void;
  onCloseDropdown: (restoreFocus?: boolean) => void;
  onPrimaryClick: () => void;
  onSelectTopic: (topic: ResumeTopicEntry) => void;
}

export const TopicsHeader: React.FC<TopicsHeaderProps> = ({
  totalTopicsCount,
  overallProgress,
  learningState,
  ctaLabel,
  recentTopics,
  hasReliableActivity,
  loadingTopics,
  loadingProgress,
  dropdownOpen,
  onToggleDropdown,
  onCloseDropdown,
  onPrimaryClick,
  onSelectTopic,
}) => {
  const showProgressSkeleton = loadingProgress;

  return (
    <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
      {/* Left: Heading, Count Badge & Subtitle */}
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h1 className="text-[32px] sm:text-[36px] font-bold tracking-[-0.025em] leading-[1.15] text-[var(--topic-text-primary)]">
            Topics
          </h1>
          <span
            aria-label={
              totalTopicsCount !== null
                ? `${totalTopicsCount} topics available`
                : 'Loading topics count'
            }
            className="inline-flex items-center justify-center rounded-[8px] bg-[var(--topic-badge-bg)] px-2.5 py-0.5 text-[15px] font-semibold tabular-nums text-[var(--topic-badge-text)] leading-snug"
          >
            {loadingTopics && !totalTopicsCount ? '—' : totalTopicsCount ?? 0}
          </span>
        </div>
        <p className="mt-1.5 text-[15.5px] sm:text-[16px] font-normal text-[var(--topic-text-secondary)]">
          Practice core DSA patterns and track your progress.
        </p>
      </div>

      {/* Right: Overall Progress Ring | Total Solved | Resume Split Button */}
      <div className="flex flex-wrap items-center justify-between sm:justify-start lg:justify-end gap-4 sm:gap-5 shrink-0">
        {showProgressSkeleton ? (
          <>
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="h-[62px] w-[62px] animate-pulse rounded-full bg-[var(--topic-badge-bg)] shrink-0" />
              <span aria-hidden="true" className="h-9 w-px bg-[var(--topic-divider)] shrink-0" />
              <div className="space-y-1.5 min-w-[116px]">
                <div className="h-6 w-24 animate-pulse rounded bg-[var(--topic-badge-bg)]" />
                <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--topic-badge-bg)]" />
              </div>
            </div>
            <span aria-hidden="true" className="hidden sm:inline-block h-9 w-px bg-[var(--topic-divider)] shrink-0" />
            <div className="h-[48px] sm:h-[50px] w-[196px] animate-pulse rounded-[10px] bg-[var(--topic-badge-bg)] shrink-0" />
          </>
        ) : (
          <>
            <div className="flex items-center gap-4 sm:gap-5">
              <OverallProgressRing percentage={overallProgress.percentage} size={62} strokeWidth={5} />

              <span aria-hidden="true" className="h-9 w-px bg-[var(--topic-divider)] shrink-0" />

              <div className="leading-tight">
                <div className="text-[21px] sm:text-[23px] font-bold tracking-[-0.02em] tabular-nums text-[var(--topic-text-primary)]">
                  <span>{overallProgress.solved}</span>
                  <span className="mx-1.5 font-medium text-[var(--topic-text-muted)]">/</span>
                  <span>{overallProgress.total}</span>
                </div>
                <p className="mt-0.5 text-[13.5px] sm:text-[14px] font-normal text-[var(--topic-text-muted)]">
                  Problems solved
                </p>
              </div>
            </div>

            <span aria-hidden="true" className="hidden sm:inline-block h-9 w-px bg-[var(--topic-divider)] shrink-0" />

            <div className="w-full sm:w-auto flex justify-end sm:block">
              <ResumeLearningSplitButton
                ctaLabel={ctaLabel}
                learningState={learningState}
                loading={loadingProgress}
                recentTopics={recentTopics}
                hasReliableActivity={hasReliableActivity}
                dropdownOpen={dropdownOpen}
                onToggleDropdown={onToggleDropdown}
                onCloseDropdown={onCloseDropdown}
                onPrimaryClick={onPrimaryClick}
                onSelectTopic={onSelectTopic}
              />
            </div>
          </>
        )}
      </div>
    </header>
  );
};
