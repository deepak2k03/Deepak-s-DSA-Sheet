import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DifficultyBucketStats, TopicDetailedStats } from '../../utils/topicDetailUtils';
import { OverallProgressRing } from '../topics/OverallProgressRing';
import { TopicIcon } from '../topics/TopicIcon';

interface DifficultyProgressSegmentProps {
  label: 'Easy' | 'Medium' | 'Hard';
  bucket: DifficultyBucketStats;
  barColorVar: string;
  activeDifficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  onToggleDifficulty: (diff: 'Easy' | 'Medium' | 'Hard') => void;
  sectionModifierClass: string;
  loading?: boolean;
}

const DifficultyProgressSegment: React.FC<DifficultyProgressSegmentProps> = ({
  label,
  bucket,
  barColorVar,
  activeDifficulty,
  onToggleDifficulty,
  sectionModifierClass,
  loading = false,
}) => {
  if (loading) {
    return (
      <div className={`topic-overview-difficulty ${sectionModifierClass}`}>
        <div className="animate-pulse">
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-12 rounded bg-[var(--detail-progress-track)]" />
            <div className="h-3.5 w-10 rounded bg-[var(--detail-progress-track)]" />
          </div>
          <div className="mt-2.5 h-[7px] w-full rounded-full bg-[var(--detail-progress-track)]" />
        </div>
      </div>
    );
  }

  const isEmpty = bucket.total <= 0;
  const isActive = activeDifficulty === label;

  if (isEmpty) {
    return (
      <div className={`topic-overview-difficulty ${sectionModifierClass}`}>
        <div className="w-full py-0.5">
          <div className="flex items-baseline justify-between gap-2 text-[14.5px] leading-snug">
            <span className="font-medium text-[var(--detail-text-secondary)]">{label}</span>
            <span className="text-[13.5px] font-normal text-[var(--detail-text-muted)] whitespace-nowrap">
              No problems
            </span>
          </div>
          <div
            aria-label={`${label}: no problems`}
            className="mt-2.5 h-[7px] w-full overflow-hidden rounded-full bg-[var(--detail-progress-track)]"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`topic-overview-difficulty ${sectionModifierClass}`}>
      <button
        type="button"
        aria-pressed={isActive}
        aria-label={`Filter by ${label} (${bucket.solved} of ${bucket.total} solved)`}
        onClick={() => onToggleDifficulty(label)}
        className={`block text-left py-1 -my-1 px-2 -mx-2 w-[calc(100%+16px)] rounded-[9px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] ${
          isActive
            ? 'bg-[var(--detail-mint-tint)] ring-1 ring-[var(--detail-mint-border)]'
            : 'hover:opacity-90'
        }`}
      >
        <div className="flex items-baseline justify-between gap-2 text-[14.5px] leading-snug tabular-nums">
          <span className="font-medium text-[var(--detail-text-secondary)]">{label}</span>
          <span className="whitespace-nowrap">
            <strong className="font-bold text-[var(--detail-text-primary)]">{bucket.solved}</strong>
            <span className="font-normal text-[var(--detail-text-muted)]"> / {bucket.total}</span>
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={bucket.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${label} progress ${bucket.percentage}%`}
          className="mt-2.5 h-[7px] w-full overflow-hidden rounded-full bg-[var(--detail-progress-track)]"
        >
          <div
            className={`h-full rounded-full ${
              bucket.ratio > 0 ? 'transition-[width] duration-600 ease-out' : ''
            }`}
            style={{
              width: `${bucket.ratio}%`,
              backgroundColor: barColorVar,
            }}
          />
        </div>
      </button>
    </div>
  );
};

interface TopicDetailHeaderProps {
  topicSlug: string;
  topicName: string;
  topicDifficulty?: 'Easy' | 'Medium' | 'Hard';
  topicIconKey?: string;
  stats: TopicDetailedStats;
  loading: boolean;
  progressLoading: boolean;
  activeDifficulty: 'All' | 'Easy' | 'Medium' | 'Hard';
  onToggleDifficulty: (diff: 'Easy' | 'Medium' | 'Hard') => void;
  hasUnsolved: boolean;
  revisionCount: number;
  onNextUnsolved: () => void;
}

const getTopicBadgeStyle = (difficulty?: string) => {
  if (difficulty === 'Easy') {
    return {
      color: 'var(--detail-easy)',
      backgroundColor: 'var(--detail-easy-bg)',
    };
  }
  if (difficulty === 'Hard') {
    return {
      color: 'var(--detail-hard)',
      backgroundColor: 'var(--detail-hard-bg)',
    };
  }
  return {
    color: 'var(--detail-medium)',
    backgroundColor: 'var(--detail-medium-bg)',
  };
};

/**
 * Unified single-container Topic Detail overview header combining topic identity,
 * overall completion ring, equal-width difficulty progress bars, and primary action.
 */
export const TopicDetailHeader: React.FC<TopicDetailHeaderProps> = ({
  topicSlug,
  topicName,
  topicDifficulty,
  topicIconKey,
  stats,
  loading,
  progressLoading,
  activeDifficulty,
  onToggleDifficulty,
  hasUnsolved,
  revisionCount,
  onNextUnsolved,
}) => {
  const { overall, Easy, Medium, Hard } = stats;
  const isCompletedTopic = overall.total > 0 && overall.solved >= overall.total;

  const ctaLabel = isCompletedTopic
    ? revisionCount > 0
      ? 'Start revision'
      : 'Review topic'
    : 'Next unsolved';

  const ctaDisabled = loading || overall.total === 0;
  const showProgressSkeleton = loading || progressLoading;

  return (
    <header className="mb-0.5">
      {/* Breadcrumb above and aligned cleanly with the unified container */}
      <nav
        aria-label="Breadcrumb"
        className="mb-[18px] sm:mb-[20px] flex items-center gap-2 text-[14.5px] sm:text-[15px] leading-snug"
      >
        <Link
          to="/topics"
          className="font-normal text-[var(--detail-text-muted)] hover:text-[var(--detail-text-primary)] transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)]"
        >
          Topics
        </Link>
        <span aria-hidden="true" className="text-[var(--detail-text-muted)]">
          /
        </span>
        <span className="font-medium text-[var(--detail-text-primary)] truncate">
          {topicName}
        </span>
      </nav>

      {/* Single Unified Header Container */}
      <div className="topic-overview-card">
        {/* 1. Topic Identity (Icon + Heading + Difficulty Badge) */}
        <div className="topic-overview-section topic-identity">
          {loading ? (
            <>
              <div className="topic-detail-icon-box animate-pulse bg-[var(--detail-progress-track)] border-transparent shrink-0" />
              <div className="flex flex-col gap-2 min-w-0 flex-1 animate-pulse">
                <div className="h-7 w-32 max-w-full rounded-lg bg-[var(--detail-progress-track)]" />
              </div>
            </>
          ) : (
            <>
              <TopicIcon
                variant="subtle"
                slug={topicSlug}
                iconKey={topicIconKey}
                size={25}
                boxClassName="topic-detail-icon-box"
              />
              <div className="topic-identity-content">
                <h1 className="topic-identity-title">{topicName}</h1>
                {topicDifficulty && (
                  <span
                    style={getTopicBadgeStyle(topicDifficulty)}
                    className="inline-flex items-center rounded-[7px] px-2.5 py-[5px] text-[12.5px] font-semibold leading-none shrink-0"
                  >
                    {topicDifficulty}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {/* 2. Overall Progress Ring & Counts */}
        <div className="topic-overview-section topic-overview-overall">
          {showProgressSkeleton ? (
            <div className="flex items-center gap-3.5 w-full animate-pulse">
              <div className="h-[60px] w-[60px] rounded-full bg-[var(--detail-progress-track)] shrink-0" />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-5 w-28 max-w-full rounded bg-[var(--detail-progress-track)]" />
                <div className="h-3.5 w-24 max-w-full rounded bg-[var(--detail-progress-track)]" />
              </div>
            </div>
          ) : (
            <>
              <OverallProgressRing
                percentage={overall.percentage}
                size={60}
                strokeWidth={5}
                ariaLabel={`Overall topic progress: ${overall.percentage}%`}
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-1.5 leading-snug tabular-nums">
                  <span className="text-[22px] sm:text-[23px] font-bold text-[var(--detail-text-primary)] tracking-[-0.02em]">
                    {overall.solved}
                  </span>
                  <span className="text-[16px] font-medium text-[var(--detail-text-secondary)] whitespace-nowrap">
                    / {overall.total} solved
                  </span>
                </div>
                <p className="mt-1.5 text-[13.5px] font-normal text-[var(--detail-text-muted)] tabular-nums leading-snug">
                  {overall.verified} verified · {overall.manual} manual
                </p>
              </div>
            </>
          )}
        </div>

        {/* 3, 4, 5. Easy, Medium, Hard Equal-Width Progress Sections */}
        <div className="topic-overview-difficulties">
          <DifficultyProgressSegment
            label="Easy"
            bucket={Easy}
            barColorVar="var(--detail-easy)"
            activeDifficulty={activeDifficulty}
            onToggleDifficulty={onToggleDifficulty}
            sectionModifierClass="topic-overview-difficulty-easy"
            loading={showProgressSkeleton}
          />
          <DifficultyProgressSegment
            label="Medium"
            bucket={Medium}
            barColorVar="var(--detail-medium)"
            activeDifficulty={activeDifficulty}
            onToggleDifficulty={onToggleDifficulty}
            sectionModifierClass="topic-overview-difficulty-medium"
            loading={showProgressSkeleton}
          />
          <DifficultyProgressSegment
            label="Hard"
            bucket={Hard}
            barColorVar="var(--detail-hard)"
            activeDifficulty={activeDifficulty}
            onToggleDifficulty={onToggleDifficulty}
            sectionModifierClass="topic-overview-difficulty-hard"
            loading={showProgressSkeleton}
          />
        </div>

        {/* 6. Next Unsolved Primary Action */}
        <div className="topic-overview-section topic-overview-cta">
          {loading ? (
            <div className="h-[46px] sm:h-[48px] w-full sm:w-[156px] animate-pulse rounded-[11px] bg-[var(--detail-progress-track)]" />
          ) : (
            <button
              type="button"
              disabled={ctaDisabled || (!hasUnsolved && !isCompletedTopic)}
              onClick={onNextUnsolved}
              className="group/cta inline-flex h-[46px] sm:h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-[11px] bg-[var(--detail-cta-bg)] px-4 min-[1500px]:px-5 text-[15px] font-semibold text-[var(--detail-cta-text)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[var(--detail-cta-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-mint)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--detail-overview-bg)] disabled:opacity-50 disabled:pointer-events-none"
            >
              <span>{ctaLabel}</span>
              <ArrowRight
                size={18}
                strokeWidth={2.2}
                className="transition-transform duration-150 group-hover/cta:translate-x-[3px] shrink-0"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
