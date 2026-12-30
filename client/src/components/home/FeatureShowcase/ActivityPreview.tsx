import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import {
  GUEST_ACTIVITY_CELLS,
  GUEST_STREAK_BASE,
  GUEST_STREAK_EXTENSION_CELLS,
} from '../../../utils/guestPreviewData';
import type { RecentActivityCell, RecentActivitySummary } from '../../../utils/getRecentActivityCells';
import {
  FeaturePreviewFallback,
  FeaturePreviewSkeleton,
} from './FeaturePreviewSkeleton';

export interface ActivityPreviewProps {
  mode: 'guest' | 'authenticated';
  loading: boolean;
  error: boolean;
  data: RecentActivitySummary | null;
  isActive: boolean;
  reducedMotion: boolean;
}

const HEAT_BG_VARS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--feat-heat-0)',
  1: 'var(--feat-heat-1)',
  2: 'var(--feat-heat-2)',
  3: 'var(--feat-heat-3)',
  4: 'var(--feat-heat-4)',
};

export const ActivityPreview: React.FC<ActivityPreviewProps> = ({
  mode,
  loading,
  error,
  data,
  isActive,
  reducedMotion,
}) => {
  const [guestLitSteps, setGuestLitSteps] = useState(0);
  const [pulseWaveActive, setPulseWaveActive] = useState(false);
  const [hoveredAuthCell, setHoveredAuthCell] = useState<RecentActivityCell | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const clearAll = () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };

    if (!isActive || reducedMotion) {
      clearAll();
      setGuestLitSteps(0);
      setPulseWaveActive(false);
      return;
    }

    clearAll();

    if (mode === 'guest') {
      // Choreography: flame pulse -> active cells wave -> 5 sequential streak days (5 -> 10) -> hold -> restore
      setPulseWaveActive(true);
      timersRef.current.push(
        window.setTimeout(() => setPulseWaveActive(false), 450),
        window.setTimeout(() => setGuestLitSteps(1), 420),
        window.setTimeout(() => setGuestLitSteps(2), 590),
        window.setTimeout(() => setGuestLitSteps(3), 760),
        window.setTimeout(() => setGuestLitSteps(4), 930),
        window.setTimeout(() => setGuestLitSteps(5), 1100),
        window.setTimeout(() => setGuestLitSteps(0), 2550)
      );
    } else {
      // Authenticated mode strictly emphasizes existing real active/streak cells without inventing days
      setPulseWaveActive(true);
      timersRef.current.push(window.setTimeout(() => setPulseWaveActive(false), 750));
    }

    return clearAll;
  }, [isActive, mode, reducedMotion]);

  const extensionLevelMap = useMemo(() => {
    const map = new Map<number, 3 | 4>();
    for (let i = 0; i < guestLitSteps; i++) {
      const target = GUEST_STREAK_EXTENSION_CELLS[i];
      if (target) {
        map.set(target.index, target.level);
      }
    }
    return map;
  }, [guestLitSteps]);

  if (mode === 'authenticated') {
    if (loading) {
      return <FeaturePreviewSkeleton variant="activity" />;
    }
    if (error || !data) {
      return <FeaturePreviewFallback message="Activity preview unavailable" />;
    }
  }

  const displayedStreak =
    mode === 'guest'
      ? GUEST_STREAK_BASE + guestLitSteps
      : (data?.currentStreak ?? 0);

  const streakLabel =
    mode === 'authenticated' && (data?.totalActiveDays ?? 0) === 0
      ? 'Start your streak'
      : `${displayedStreak}-day streak`;

  return (
    <div className="relative flex flex-col items-center">
      {/* Floating date/solve tooltip on authenticated cell inspection */}
      {mode === 'authenticated' && hoveredAuthCell && (
        <div
          className="pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-[var(--feat-card-border)] bg-[var(--feat-tooltip-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--feat-tooltip-text)] shadow-md"
          role="status"
        >
          {hoveredAuthCell.dateLabel} ·{' '}
          {hoveredAuthCell.count === 0
            ? 'No solves'
            : hoveredAuthCell.count === 1
              ? '1 solve'
              : `${hoveredAuthCell.count} solves`}
        </div>
      )}

      {/* Streak header */}
      <div className="flex items-center justify-center gap-2">
        <span
          className={`flex h-[24px] w-[24px] items-center justify-center rounded-full border border-[var(--feat-active-border)] bg-[var(--feat-active-bg)] text-[var(--feat-mint)] ${
            pulseWaveActive && !reducedMotion ? 'feat-flame-pulse' : ''
          }`}
        >
          <Flame size={13.5} strokeWidth={2.2} />
        </span>

        <span className="text-[15.5px] font-bold tracking-[-0.02em] text-[var(--feat-heading)] tabular-nums">
          {streakLabel}
        </span>
      </div>

      {/* 18x5 Heatmap matrix */}
      <div
        className="mt-3.5 grid grid-flow-col grid-rows-5 gap-[4px]"
        onMouseLeave={() => setHoveredAuthCell(null)}
      >
        {mode === 'guest'
          ? GUEST_ACTIVITY_CELLS.map((cell) => {
              const extLevel = extensionLevelMap.get(cell.index);
              const effectiveLevel = extLevel ?? cell.level;
              const isNewlyLit = extLevel !== undefined;
              const isPulsingRestCell = pulseWaveActive && cell.level > 0 && !reducedMotion;

              return (
                <div
                  key={cell.index}
                  className="feat-heat-cell h-[11.5px] w-[11.5px] sm:h-[12.5px] sm:w-[12.5px] rounded-[2.5px]"
                  style={{
                    backgroundColor: HEAT_BG_VARS[effectiveLevel],
                    transform: isNewlyLit
                      ? 'scale(1.16)'
                      : isPulsingRestCell
                        ? 'scale(1.07)'
                        : 'scale(1)',
                    boxShadow: isNewlyLit
                      ? '0 0 8px rgba(89, 233, 174, 0.45)'
                      : undefined,
                    transitionDelay: isPulsingRestCell ? `${cell.col * 14}ms` : '0ms',
                  }}
                />
              );
            })
          : (data?.cells || []).map((cell) => {
              const emphasizeRealCell =
                isActive &&
                !reducedMotion &&
                (cell.isStreakDay || (data?.currentStreak === 0 && cell.count > 0));

              return (
                <div
                  key={cell.dateKey}
                  onMouseEnter={() => setHoveredAuthCell(cell)}
                  className="feat-heat-cell h-[11.5px] w-[11.5px] sm:h-[12.5px] sm:w-[12.5px] rounded-[2.5px]"
                  style={{
                    backgroundColor: HEAT_BG_VARS[cell.level],
                    transform: emphasizeRealCell ? 'scale(1.08)' : 'scale(1)',
                    boxShadow: emphasizeRealCell
                      ? '0 0 0 1px rgba(85, 239, 196, 0.35)'
                      : undefined,
                    transitionDelay: emphasizeRealCell ? `${cell.col * 10}ms` : '0ms',
                  }}
                />
              );
            })}
      </div>
    </div>
  );
};
