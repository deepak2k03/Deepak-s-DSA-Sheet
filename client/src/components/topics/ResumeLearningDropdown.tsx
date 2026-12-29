import React, { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { calculateProgressStats } from '../../utils/topicMeta';
import type { ResumeTopicEntry } from '../../utils/progressApi';
import { TopicIcon } from './TopicIcon';

interface ResumeLearningDropdownProps {
  open: boolean;
  loading: boolean;
  anchorRef: React.RefObject<HTMLDivElement>;
  recentTopics: ResumeTopicEntry[];
  hasReliableActivity: boolean;
  onSelectTopic: (topic: ResumeTopicEntry) => void;
  onClose: (restoreTriggerFocus?: boolean) => void;
}

interface PopoverCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const ResumeLearningDropdown: React.FC<ResumeLearningDropdownProps> = ({
  open,
  loading,
  anchorRef,
  recentTopics,
  hasReliableActivity,
  onSelectTopic,
  onClose,
}) => {
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  useLayoutEffect(() => {
    if (!open) return undefined;

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const horizontalMargin = 16;
      const width = Math.min(410, Math.max(260, vw - horizontalMargin * 2));
      const idealLeft = rect.right - width;
      const left = Math.max(
        horizontalMargin,
        Math.min(idealLeft, vw - width - horizontalMargin)
      );
      const top = rect.bottom + 11;
      const maxHeight = Math.min(440, Math.max(180, vh - top - 16));
      setCoords({ top, left, width, maxHeight });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const popover = document.getElementById('resume-learning-popover');
      if (
        popover?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return;
      }
      onClose(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(true);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anchorRef, onClose]);

  if (!open || !coords) return null;

  return createPortal(
    <div
      id="resume-learning-popover"
      role="region"
      aria-label="Continue practicing recent topics"
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: coords.width,
        maxHeight: coords.maxHeight,
      }}
      className="z-[80] overflow-y-auto rounded-[16px] border border-[var(--topic-dropdown-border)] bg-[var(--topic-dropdown-bg)] p-4 shadow-[0_22px_50px_rgba(0,0,0,0.45)] resume-popover-enter"
    >
      <h2 className="px-0.5 mb-3.5 text-[18px] font-semibold tracking-[-0.015em] text-[var(--topic-text-primary)]">
        Continue practicing
      </h2>

      {loading && recentTopics.length === 0 ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[72px] animate-pulse rounded-[12px] border border-[var(--topic-divider)] bg-[var(--topic-dropdown-row-bg)] p-3 flex items-center gap-3"
            >
              <div className="h-[42px] w-[42px] rounded-[10px] bg-[var(--topic-badge-bg)] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/5 rounded bg-[var(--topic-badge-bg)]" />
                <div className="h-[7px] w-full rounded-full bg-[var(--topic-badge-bg)]" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {recentTopics.map((item) => {
            const { ratio } = calculateProgressStats(item.solved, item.total);
            const showLastActive = hasReliableActivity && item.isLastActive;

            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => onSelectTopic(item)}
                className={`w-full text-left flex items-center gap-3.5 rounded-[12px] border px-3.5 py-3 min-h-[72px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--topic-mint)] ${
                  showLastActive
                    ? 'bg-[var(--topic-active-row-bg)] border-[var(--topic-active-row-border)] hover:border-[var(--topic-card-hover-border)]'
                    : 'bg-[var(--topic-dropdown-row-bg)] border-[var(--topic-divider)] hover:bg-[var(--topic-dropdown-row-hover)] hover:border-[var(--topic-card-hover-border)]'
                }`}
              >
                <TopicIcon
                  slug={item.slug}
                  iconKey={item.iconKey}
                  size={21}
                  boxClassName="h-[42px] w-[42px] rounded-[10px]"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-[15.5px] font-semibold text-[var(--topic-text-primary)]">
                        {item.name}
                      </span>
                      {showLastActive && (
                        <span className="shrink-0 rounded-[5px] bg-[var(--topic-last-active-bg)] px-2 py-[2px] text-[11px] font-semibold leading-tight text-[var(--topic-last-active-text)]">
                          Last active
                        </span>
                      )}
                    </div>

                    <span className="shrink-0 text-[14px] font-medium tabular-nums text-[var(--topic-text-secondary)]">
                      {item.solved}/{item.total}
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-valuenow={item.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${item.name}: ${item.solved} of ${item.total} problems solved (${item.percentage}%)`}
                    className="mt-2.5 h-[7px] w-full overflow-hidden rounded-full bg-[var(--topic-progress-track)]"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--topic-progress-fill)] transition-[width] duration-300 ease-out"
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>,
    document.body
  );
};
