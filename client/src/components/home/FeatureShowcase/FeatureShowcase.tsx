import React, { useEffect, useRef, useState } from 'react';
import { useFeaturePreviewData } from '../../../hooks/useFeaturePreviewData';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { ActivityPreview } from './ActivityPreview';
import { FeatureCard } from './FeatureCard';
import { LeaderboardPreview } from './LeaderboardPreview';
import { RoadmapPreview } from './RoadmapPreview';

export const FeatureShowcase: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLAnchorElement | null>>([null, null, null]);
  const playedMobileDemosRef = useRef<Set<number>>(new Set());

  const reducedMotion = useReducedMotion();
  const previewState = useFeaturePreviewData(sectionRef);

  const [cardsVisible, setCardsVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver !== 'function') {
      return true;
    }
    return false;
  });

  const [mobileDemoFlags, setMobileDemoFlags] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);

  // Subtle one-time staggered reveal at 15%-20% viewport entry
  useEffect(() => {
    if (reducedMotion || cardsVisible) {
      setCardsVisible(true);
      return;
    }
    const target = gridRef.current;
    if (!target || typeof IntersectionObserver !== 'function') {
      setCardsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setCardsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [cardsVisible, reducedMotion]);

  // Touch / narrow viewport once-per-visit per-card demonstration when each card reaches ~55% visibility
  useEffect(() => {
    if (reducedMotion || previewState.mode !== 'guest') return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const isTouchOrNarrow =
      window.matchMedia('(hover: none)').matches || window.innerWidth < 768;
    if (!isTouchOrNarrow) return;
    if (typeof IntersectionObserver !== 'function') return;

    const timers: number[] = [];
    const observers: IntersectionObserver[] = [];

    cardRefs.current.forEach((el, idx) => {
      if (!el || playedMobileDemosRef.current.has(idx)) return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          if (playedMobileDemosRef.current.has(idx)) return;

          playedMobileDemosRef.current.add(idx);
          observer.disconnect();

          const delayTimer = window.setTimeout(() => {
            setMobileDemoFlags((prev) => {
              const next: [boolean, boolean, boolean] = [...prev];
              next[idx] = true;
              return next;
            });

            const clearTimer = window.setTimeout(() => {
              setMobileDemoFlags((prev) => {
                const next: [boolean, boolean, boolean] = [...prev];
                next[idx] = false;
                return next;
              });
            }, 2650);
            timers.push(clearTimer);
          }, 180 + idx * 90);

          timers.push(delayTimer);
        },
        { threshold: 0.55 }
      );

      observer.observe(el);
      observers.push(observer);
    });

    return () => {
      for (const obs of observers) obs.disconnect();
      for (const id of timers) window.clearTimeout(id);
    };
  }, [previewState.mode, reducedMotion]);

  const isGuest = previewState.mode === 'guest';
  const progressDestination = isGuest ? '/login' : '/profile?tab=overview';

  const roadmapAria = isGuest
    ? 'Structured roadmap. See what to practice next. Interactive platform preview. Explore topics.'
    : previewState.roadmap.data
      ? `Structured roadmap. ${previewState.roadmap.data.completedTopicCount} of ${previewState.roadmap.data.totalTopicCount} topics completed. Explore topics.`
      : 'Structured roadmap. Explore topics.';

  const activityAria = isGuest
    ? 'Practice history. See your streaks and active days. Interactive platform preview. View progress.'
    : previewState.activity.data
      ? `Practice history. Current streak: ${previewState.activity.data.currentStreak} days. View progress.`
      : 'Practice history. View progress.';

  const leaderboardAria = isGuest
    ? 'Friendly competition. Compare verified solves with other learners. Interactive platform preview. View leaderboard.'
    : previewState.leaderboard.data?.userRank
      ? `Friendly competition. Ranked #${previewState.leaderboard.data.userRank} with ${previewState.leaderboard.data.userScore ?? 0} verified solves. View leaderboard.`
      : 'Friendly competition. View leaderboard.';

  return (
    <section
      ref={sectionRef}
      aria-labelledby="feature-showcase-heading"
      className="page-wrap pt-16 sm:pt-20 lg:pt-24 pb-12 sm:pb-14 lg:pb-16"
    >
      <div className="mx-auto w-full max-w-[1320px]">
        <div className="mx-auto max-w-3xl text-center mb-10 sm:mb-12">
          <h2
            id="feature-showcase-heading"
            className="text-[30px] sm:text-[38px] lg:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[var(--feat-heading)]"
          >
            Build your <span className="text-[var(--feat-mint)]">DSA routine.</span>
          </h2>
          <p className="mt-3 mx-auto max-w-2xl text-[15px] sm:text-[17px] leading-relaxed text-[var(--feat-subtitle)]">
            Pick a topic, track your practice, and see where you stand.
          </p>
        </div>

        <div ref={gridRef} className="feat-showcase-grid">
          <FeatureCard
            to="/topics"
            title="Structured roadmap"
            description="See what to practice next."
            ctaLabel="Explore topics"
            ariaLabel={roadmapAria}
            showGuestBadge={isGuest}
            reducedMotion={reducedMotion}
            isVisible={cardsVisible}
            staggerIndex={0}
            mobileDemoActive={mobileDemoFlags[0]}
            cardRef={(el) => {
              cardRefs.current[0] = el;
            }}
            renderPreview={(isActive) => (
              <RoadmapPreview
                mode={previewState.mode}
                loading={previewState.roadmap.loading}
                error={previewState.roadmap.error}
                data={previewState.roadmap.data}
                isActive={isActive}
                reducedMotion={reducedMotion}
              />
            )}
          />

          <FeatureCard
            to={progressDestination}
            title="Practice history"
            description="See your streaks and active days."
            ctaLabel="View progress"
            ariaLabel={activityAria}
            showGuestBadge={isGuest}
            reducedMotion={reducedMotion}
            isVisible={cardsVisible}
            staggerIndex={1}
            mobileDemoActive={mobileDemoFlags[1]}
            cardRef={(el) => {
              cardRefs.current[1] = el;
            }}
            renderPreview={(isActive) => (
              <ActivityPreview
                mode={previewState.mode}
                loading={previewState.activity.loading}
                error={previewState.activity.error}
                data={previewState.activity.data}
                isActive={isActive}
                reducedMotion={reducedMotion}
              />
            )}
          />

          <FeatureCard
            to="/leaderboard"
            title="Friendly competition"
            description="Compare verified solves with other learners."
            ctaLabel="View leaderboard"
            ariaLabel={leaderboardAria}
            showGuestBadge={isGuest}
            reducedMotion={reducedMotion}
            isVisible={cardsVisible}
            staggerIndex={2}
            mobileDemoActive={mobileDemoFlags[2]}
            cardRef={(el) => {
              cardRefs.current[2] = el;
            }}
            renderPreview={(isActive) => (
              <LeaderboardPreview
                mode={previewState.mode}
                loading={previewState.leaderboard.loading}
                error={previewState.leaderboard.error}
                data={previewState.leaderboard.data}
                isActive={isActive}
                reducedMotion={reducedMotion}
              />
            )}
          />
        </div>
      </div>
    </section>
  );
};
