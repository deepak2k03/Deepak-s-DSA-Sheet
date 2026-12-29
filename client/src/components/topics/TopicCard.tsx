import React from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { TopicDefinition } from '../../data/topics';
import { calculateProgressStats, getTopicShortDescription } from '../../utils/topicMeta';
import { TopicIcon } from './TopicIcon';

interface TopicCardProps {
  topic: TopicDefinition;
  solvedCount: number;
  totalCount: number;
}

const getDifficultyTokenColor = (difficulty?: string) => {
  if (difficulty === 'Easy') return 'var(--topic-diff-easy)';
  if (difficulty === 'Hard') return 'var(--topic-diff-hard)';
  return 'var(--topic-diff-medium)';
};

export const TopicCard: React.FC<TopicCardProps> = React.memo(({
  topic,
  solvedCount,
  totalCount,
}) => {
  const { solved, total, ratio, percentage } = calculateProgressStats(solvedCount, totalCount);
  const diffColor = getDifficultyTokenColor(topic.difficulty);
  const shortDescription = getTopicShortDescription(topic.slug, topic.description);
  const hasProgress = solved > 0;
  const isCompleted = total > 0 && solved >= total;

  return (
    <Link
      to={`/topic/${topic.slug}`}
      aria-label={`${topic.name} (${topic.difficulty}) — ${solved} of ${total} solved (${percentage}%)`}
      className="topic-card group flex flex-col justify-between rounded-[15px] border border-[var(--topic-card-border)] bg-[var(--topic-card-bg)] p-[22px] min-h-[252px] transition-[border-color,background-color] duration-200 hover:border-[var(--topic-card-hover-border)] hover:bg-[var(--topic-card-hover-bg)] focus-visible:outline-none focus-visible:border-[var(--topic-card-hover-border)] focus-visible:ring-2 focus-visible:ring-[var(--topic-mint)]"
    >
      {/* Top & Middle Content */}
      <div className="pb-4">
        {/* Icon & Difficulty Indicator */}
        <div className="flex items-start justify-between gap-3">
          <TopicIcon slug={topic.slug} iconKey={topic.iconKey} size={26} />

          <span
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium pt-0.5 shrink-0"
            style={{ color: diffColor }}
          >
            <span
              className="h-[8px] w-[8px] rounded-full shrink-0"
              style={{ backgroundColor: diffColor }}
              aria-hidden="true"
            />
            <span>{topic.difficulty}</span>
          </span>
        </div>

        {/* Title with reserved-space diagonal hover arrow */}
        <h2 className="mt-4 flex items-center text-[20px] font-semibold leading-[1.28] tracking-[-0.015em] text-[var(--topic-text-primary)]">
          <span className="truncate">{topic.name}</span>
          <ArrowUpRight
            size={17}
            strokeWidth={2.2}
            aria-hidden="true"
            className="ml-1.5 shrink-0 text-[var(--topic-mint)] opacity-0 -translate-x-1 translate-y-1 transition-[opacity,transform] duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:translate-y-0"
          />
        </h2>

        {/* Concise Description */}
        <p className="mt-1.5 text-[14.5px] font-normal leading-[1.45] text-[var(--topic-text-secondary)] line-clamp-2">
          {shortDescription}
        </p>
      </div>

      {/* Anchored Progress Section */}
      <div className="mt-auto border-t border-[var(--topic-divider)] pt-3.5">
        <div className="flex items-center justify-between gap-2 text-[13.5px] font-medium tabular-nums">
          <span className="text-[var(--topic-text-secondary)]">
            {solved} / {total} solved
          </span>

          <span
            className={`inline-flex items-center gap-1 transition-colors duration-200 ${
              hasProgress
                ? 'text-[var(--topic-progress-fill)] font-semibold'
                : 'text-[var(--topic-text-muted)] group-hover:text-[var(--topic-text-secondary)]'
            }`}
          >
            {isCompleted && <Check size={13} strokeWidth={2.5} aria-hidden="true" />}
            <span>{percentage}%</span>
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${topic.name} completion: ${percentage}%`}
          className="mt-2.5 h-[7px] w-full overflow-hidden rounded-full bg-[var(--topic-progress-track)]"
        >
          <div
            className={`h-full rounded-full bg-[var(--topic-progress-fill)] ${
              ratio > 0 ? 'transition-[width] duration-600 ease-out' : ''
            }`}
            style={{ width: `${ratio}%` }}
          />
        </div>
      </div>
    </Link>
  );
});

TopicCard.displayName = 'TopicCard';
