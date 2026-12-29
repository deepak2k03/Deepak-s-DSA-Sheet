import React, { useCallback, useRef } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { LearningState, ResumeTopicEntry } from '../../utils/progressApi';
import { ResumeLearningDropdown } from './ResumeLearningDropdown';

interface ResumeLearningSplitButtonProps {
  ctaLabel: string;
  learningState: LearningState;
  loading: boolean;
  recentTopics: ResumeTopicEntry[];
  hasReliableActivity: boolean;
  dropdownOpen: boolean;
  onToggleDropdown: () => void;
  onCloseDropdown: (restoreFocus?: boolean) => void;
  onPrimaryClick: () => void;
  onSelectTopic: (topic: ResumeTopicEntry) => void;
}

export const ResumeLearningSplitButton: React.FC<ResumeLearningSplitButtonProps> = ({
  ctaLabel,
  learningState,
  loading,
  recentTopics,
  hasReliableActivity,
  dropdownOpen,
  onToggleDropdown,
  onCloseDropdown,
  onPrimaryClick,
  onSelectTopic,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const chevronRef = useRef<HTMLButtonElement>(null);

  const showChevron = recentTopics.length > 0;
  const isDisabled = learningState === 'EMPTY';

  const handleClose = useCallback(
    (restoreFocus = false) => {
      onCloseDropdown(restoreFocus);
      if (restoreFocus) {
        requestAnimationFrame(() => chevronRef.current?.focus());
      }
    },
    [onCloseDropdown]
  );

  return (
    <div
      ref={wrapperRef}
      className="inline-flex h-[48px] sm:h-[50px] items-stretch overflow-hidden rounded-[10px] bg-[var(--topic-btn-bg)] text-[var(--topic-btn-text)] shrink-0 shadow-[0_2px_10px_rgba(0,0,0,0.2)]"
    >
      <button
        type="button"
        disabled={isDisabled || loading}
        onClick={onPrimaryClick}
        aria-label={ctaLabel}
        className="group/main inline-flex items-center justify-center gap-2 px-5 text-[15px] sm:text-[15.5px] font-semibold leading-none transition-colors duration-150 hover:bg-[var(--topic-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#071B14] disabled:opacity-55 disabled:pointer-events-none"
      >
        <span>{ctaLabel}</span>
        <ArrowRight
          size={17}
          strokeWidth={2.2}
          className="transition-transform duration-150 group-hover/main:translate-x-[3px]"
          aria-hidden="true"
        />
      </button>

      {showChevron && (
        <>
          <span
            aria-hidden="true"
            className="w-px self-stretch bg-[var(--topic-btn-sep)] shrink-0"
          />
          <button
            ref={chevronRef}
            type="button"
            onClick={onToggleDropdown}
            aria-expanded={dropdownOpen}
            aria-controls="resume-learning-popover"
            aria-label={
              dropdownOpen
                ? 'Close continue practicing topic menu'
                : 'Open continue practicing topic menu'
            }
            className="inline-flex w-[44px] sm:w-[46px] items-center justify-center transition-colors duration-150 hover:bg-[var(--topic-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#071B14]"
          >
            <ChevronDown
              size={18}
              strokeWidth={2.2}
              className={`transition-transform duration-180 ${dropdownOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </>
      )}

      <ResumeLearningDropdown
        open={dropdownOpen && showChevron}
        loading={loading}
        anchorRef={wrapperRef}
        recentTopics={recentTopics}
        hasReliableActivity={hasReliableActivity}
        onSelectTopic={(topic) => {
          handleClose(false);
          onSelectTopic(topic);
        }}
        onClose={handleClose}
      />
    </div>
  );
};
