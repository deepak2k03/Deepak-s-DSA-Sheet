import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PreviewBackground } from './PreviewBackground';

export interface FeatureCardProps {
  to: string;
  title: string;
  description: string;
  ctaLabel: string;
  ariaLabel: string;
  showGuestBadge?: boolean;
  reducedMotion: boolean;
  isVisible: boolean;
  staggerIndex: number;
  mobileDemoActive?: boolean;
  cardRef?: (el: HTMLAnchorElement | null) => void;
  renderPreview: (isActive: boolean) => React.ReactNode;
}

const HOVER_INTENT_MS = 100;

export const FeatureCard: React.FC<FeatureCardProps> = ({
  to,
  title,
  description,
  ctaLabel,
  ariaLabel,
  showGuestBadge = false,
  reducedMotion,
  isVisible,
  staggerIndex,
  mobileDemoActive = false,
  cardRef,
  renderPreview,
}) => {
  const [hoverActive, setHoverActive] = useState(false);
  const [focusActive, setFocusActive] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setPageHidden(hidden);
      if (hidden) {
        if (hoverTimerRef.current !== null) {
          window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        setHoverActive(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (reducedMotion) return;
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setHoverActive(true);
    }, HOVER_INTENT_MS);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoverActive(false);
  };

  const handleFocus = (e: React.FocusEvent<HTMLAnchorElement>) => {
    if (reducedMotion) return;
    // Trigger keyboard focus animation when navigated cleanly via keyboard
    if (typeof e.currentTarget.matches === 'function' && e.currentTarget.matches(':focus-visible')) {
      setFocusActive(true);
    }
  };

  const handleBlur = () => {
    setFocusActive(false);
  };

  const isActive =
    !reducedMotion && !pageHidden && (hoverActive || focusActive || mobileDemoActive);

  return (
    <Link
      ref={cardRef}
      to={to}
      aria-label={ariaLabel}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      data-visible={reducedMotion || isVisible ? 'true' : 'false'}
      style={
        reducedMotion
          ? undefined
          : { transitionDelay: isVisible ? `${staggerIndex * 90}ms` : '0ms' }
      }
      className="feat-card feat-reveal group"
    >
      <PreviewBackground showGuestBadge={showGuestBadge}>
        {renderPreview(isActive)}
      </PreviewBackground>

      <div className="flex flex-1 flex-col px-6 pb-6 pt-2.5 sm:px-7 sm:pb-7">
        <h3 className="text-[20px] font-bold tracking-[-0.02em] leading-snug text-[var(--feat-heading)]">
          {title}
        </h3>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--feat-subtitle)]">
          {description}
        </p>

        <div className="mt-auto pt-4">
          <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--feat-mint)]">
            <span>{ctaLabel}</span>
            <ArrowRight size={15} className="feat-cta-arrow" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
};
