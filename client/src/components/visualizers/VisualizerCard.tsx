import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Layers } from 'lucide-react';
import type { VisualizerAlgorithm } from '../../data/visualizers';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  formatComplexityNotation,
  getCategoryFilterValue,
  getVisualizerShortDescription,
} from '../../utils/visualizerDisplay';
import { AlgorithmPreview } from './AlgorithmPreview';

interface VisualizerCardProps {
  visualizer: VisualizerAlgorithm;
  layout?: 'grid' | 'list';
}

const getDifficultyTokenColor = (difficulty?: string) => {
  if (difficulty === 'Easy') return 'var(--vis-diff-easy)';
  if (difficulty === 'Hard') return 'var(--vis-diff-hard)';
  return 'var(--vis-diff-medium)';
};

export const VisualizerCard: React.FC<VisualizerCardProps> = React.memo(({
  visualizer,
  layout = 'grid',
}) => {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [inView, setInView] = useState(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: '60px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isTouchOnly =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  const isActive = !isTouchOnly && inView && (isHovered || isFocused);

  const categoryLabel = getCategoryFilterValue(visualizer);
  const difficulty = visualizer.problemDifficulty || visualizer.difficulty || 'Medium';
  const diffColor = getDifficultyTokenColor(difficulty);
  const shortDesc = getVisualizerShortDescription(visualizer);
  const avgTime = formatComplexityNotation(visualizer.timeComplexity?.average, 'O(n)');
  const spaceTime = formatComplexityNotation(visualizer.spaceComplexity, 'O(1)');

  if (layout === 'list') {
    return (
      <Link
        ref={cardRef}
        to={`/visualizers/${encodeURIComponent(visualizer.slug)}`}
        onMouseEnter={() => {
          if (!isTouchOnly) setIsHovered(true);
        }}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => {
          if (!isTouchOnly) setIsFocused(true);
        }}
        onBlur={() => setIsFocused(false)}
        className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-3.5 transition-colors duration-150 bg-[var(--vis-card-bg)] hover:bg-[var(--vis-card-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vis-mint)]"
      >
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <AlgorithmPreview
            visualizer={visualizer}
            isActive={isActive}
            reducedMotion={reducedMotion}
            inView={inView}
            variant="compact"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 text-[12.5px] mb-0.5">
              <span className="text-[var(--vis-text-muted)] truncate">{categoryLabel}</span>
              <span className="text-[var(--vis-divider)]">•</span>
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: diffColor }}>
                <span className="h-[7px] w-[7px] rounded-full shrink-0" style={{ backgroundColor: diffColor }} />
                {difficulty}
              </span>
            </div>

            <h3 className="text-[17px] font-semibold text-[var(--vis-text-primary)] truncate">
              {visualizer.name}
            </h3>
            <p className="text-[13.5px] text-[var(--vis-text-desc)] truncate mt-0.5">
              {shortDesc}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 pl-0 sm:pl-2">
          <div className="flex items-center gap-2.5 vis-mono text-[13px] text-[var(--vis-text-secondary)]">
            <span className="inline-flex items-center gap-1.5" title="Average Time Complexity">
              <Clock size={14} className="text-[var(--vis-text-muted)]" />
              <span>{avgTime}</span>
            </span>
            <span className="h-3.5 w-px bg-[var(--vis-divider)]" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5" title="Auxiliary Space Complexity">
              <Layers size={14} className="text-[var(--vis-text-muted)]" />
              <span>{spaceTime}</span>
            </span>
          </div>

          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--vis-mint)] text-[var(--vis-mint)] transition-colors duration-180 group-hover:bg-[var(--vis-mint)] group-hover:text-[var(--vis-mint-text-on)] group-focus-visible:bg-[var(--vis-mint)] group-focus-visible:text-[var(--vis-mint-text-on)] shrink-0"
          >
            <svg viewBox="0 0 12 12" className="h-3 w-3 translate-x-[0.5px]" fill="currentColor">
              <polygon points="3,1.8 10.2,6 3,10.2" />
            </svg>
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      ref={cardRef}
      to={`/visualizers/${encodeURIComponent(visualizer.slug)}`}
      onMouseEnter={() => {
        if (!isTouchOnly) setIsHovered(true);
      }}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => {
        if (!isTouchOnly) setIsFocused(true);
      }}
      onBlur={() => setIsFocused(false)}
      className="group relative flex h-full flex-col overflow-hidden rounded-[16px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] transition-colors duration-150 hover:border-[var(--vis-border-hover)] hover:bg-[var(--vis-card-hover-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vis-mint)]"
    >
      {/* Top Preview Region (~46–48% of card height) */}
      <AlgorithmPreview
        visualizer={visualizer}
        isActive={isActive}
        reducedMotion={reducedMotion}
        inView={inView}
        variant="card"
      />

      {/* Bottom Info & Metadata Region */}
      <div className="flex flex-1 flex-col justify-between px-[18px] py-3.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13.5px] font-normal text-[var(--vis-text-muted)] truncate">
              {categoryLabel}
            </span>

            <span
              className="inline-flex items-center gap-1.5 text-[13.5px] font-medium shrink-0"
              style={{ color: diffColor }}
            >
              <span
                className="h-[8px] w-[8px] rounded-full shrink-0"
                style={{ backgroundColor: diffColor }}
                aria-hidden="true"
              />
              <span>{difficulty}</span>
            </span>
          </div>

          <h3 className="mt-1.5 text-[19.5px] font-semibold leading-[1.28] tracking-[-0.015em] text-[var(--vis-text-primary)]">
            {visualizer.name}
          </h3>

          <p className="mt-1 text-[14.5px] font-normal leading-[21px] text-[var(--vis-text-desc)]">
            {shortDesc}
          </p>
        </div>

        {/* Complexity & Play Footer */}
        <div className="mt-3 pt-2.5 border-t border-[var(--vis-divider)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 vis-mono text-[13px] text-[var(--vis-text-secondary)]">
            <span
              className="inline-flex items-center gap-1.5 truncate"
              title="Average Time Complexity"
            >
              <Clock size={15.5} className="text-[var(--vis-text-muted)] shrink-0" strokeWidth={1.8} />
              <span>{avgTime}</span>
            </span>

            <span className="h-3.5 w-px bg-[var(--vis-divider)] shrink-0" aria-hidden="true" />

            <span
              className="inline-flex items-center gap-1.5 truncate"
              title="Auxiliary Space Complexity"
            >
              <Layers size={15.5} className="text-[var(--vis-text-muted)] shrink-0" strokeWidth={1.8} />
              <span>{spaceTime}</span>
            </span>
          </div>

          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[var(--vis-mint)] text-[var(--vis-mint)] transition-colors duration-180 group-hover:bg-[var(--vis-mint)] group-hover:text-[var(--vis-mint-text-on)] group-focus-visible:bg-[var(--vis-mint)] group-focus-visible:text-[var(--vis-mint-text-on)] shrink-0"
          >
            <svg viewBox="0 0 12 12" className="h-3 w-3 translate-x-[0.5px]" fill="currentColor">
              <polygon points="3,1.8 10.2,6 3,10.2" />
            </svg>
          </span>
        </div>
      </div>
    </Link>
  );
});

VisualizerCard.displayName = 'VisualizerCard';
