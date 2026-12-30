import React, { useEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import {
  GUEST_LEADERBOARD_ENTRIES,
  type GuestLeaderboardEntry,
} from '../../../utils/guestPreviewData';
import type {
  LeaderboardPreviewEntry,
  NearbyLeaderboardResult,
} from '../../../utils/getNearbyLeaderboardEntries';
import { UserAvatar } from '../../UserAvatar';
import {
  FeaturePreviewFallback,
  FeaturePreviewSkeleton,
} from './FeaturePreviewSkeleton';

export interface LeaderboardPreviewProps {
  mode: 'guest' | 'authenticated';
  loading: boolean;
  error: boolean;
  data: NearbyLeaderboardResult | null;
  isActive: boolean;
  reducedMotion: boolean;
}

const ROW_HEIGHT = 40;
const ROW_GAP = 8;

type GuestLeaderboardPhase = 'rest' | 'increment-one' | 'overtake' ;

export const LeaderboardPreview: React.FC<LeaderboardPreviewProps> = ({
  mode,
  loading,
  error,
  data,
  isActive,
  reducedMotion,
}) => {
  const [guestPhase, setGuestPhase] = useState<GuestLeaderboardPhase>('rest');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const clearAll = () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };

    if (mode !== 'guest' || !isActive || reducedMotion) {
      clearAll();
      setGuestPhase('rest');
      return;
    }

    clearAll();
    // Smooth choreographed score uptick & position overtake:
    // #3 You (7 -> 8 -> 9) slides cleanly above #2 pratik_singhania (8) -> hold -> restore
    timersRef.current.push(
      window.setTimeout(() => setGuestPhase('increment-one'), 160),
      window.setTimeout(() => setGuestPhase('overtake'), 620),
      window.setTimeout(() => setGuestPhase('rest'), 2550)
    );

    return clearAll;
  }, [isActive, mode, reducedMotion]);

  if (mode === 'authenticated') {
    if (loading) {
      return <FeaturePreviewSkeleton variant="leaderboard" />;
    }
    if (error || !data) {
      return <FeaturePreviewFallback message="Leaderboard preview unavailable" />;
    }

    if (!data.isEnabled || data.userState === 'DISABLED') {
      return (
        <div className="flex flex-col items-center justify-center gap-2 text-center px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--feat-row-border)] bg-[var(--feat-row-bg)] text-[var(--feat-row-muted)]">
            <Trophy size={16} />
          </div>
          <p className="text-[12.5px] font-medium text-[var(--feat-subtitle)]">
            Leaderboard is currently paused
          </p>
        </div>
      );
    }

    if (data.userState === 'EMPTY' || data.entries.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 text-center px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--feat-active-border)] bg-[var(--feat-active-bg)] text-[var(--feat-mint)]">
            <Trophy size={16} />
          </div>
          <p className="text-[12.5px] font-medium text-[var(--feat-subtitle)]">
            Verify a solved problem to enter the rankings
          </p>
        </div>
      );
    }
  }

  // Guest animated layout with persistent keyed GPU-translated rows
  if (mode === 'guest') {
    const containerHeight =
      GUEST_LEADERBOARD_ENTRIES.length * ROW_HEIGHT +
      (GUEST_LEADERBOARD_ENTRIES.length - 1) * ROW_GAP;

    const getGuestDisplay = (entry: GuestLeaderboardEntry) => {
      if (entry.isCurrentUser) {
        if (guestPhase === 'increment-one') {
          return { slotIdx: 2, rank: 3, score: 8, isMovingUp: false };
        }
        if (guestPhase === 'overtake') {
          return { slotIdx: 1, rank: 2, score: 9, isMovingUp: true };
        }
        return { slotIdx: 2, rank: 3, score: 7, isMovingUp: false };
      }

      if (entry.id === 'pratik_singhania' && guestPhase === 'overtake') {
        return { slotIdx: 2, rank: 3, score: entry.baseScore, isMovingUp: false };
      }

      return {
        slotIdx: entry.baseRank - 1,
        rank: entry.baseRank,
        score: entry.baseScore,
        isMovingUp: false,
      };
    };

    return (
      <div className="relative w-full max-w-[310px]" style={{ height: containerHeight }}>
        {GUEST_LEADERBOARD_ENTRIES.map((entry) => {
          const { slotIdx, rank, score, isMovingUp } = getGuestDisplay(entry);
          const translateY = slotIdx * (ROW_HEIGHT + ROW_GAP);

          return (
            <div
              key={entry.id}
              className="feat-lb-row absolute left-0 right-0 top-0 grid h-[40px] grid-cols-[18px_26px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border px-3.5"
              style={{
                transform: `translateY(${translateY}px)`,
                zIndex: isMovingUp ? 20 : entry.isCurrentUser ? 10 : 1,
                backgroundColor: entry.isCurrentUser
                  ? 'var(--feat-active-bg)'
                  : 'var(--feat-row-bg)',
                borderColor: entry.isCurrentUser
                  ? 'var(--feat-active-border)'
                  : 'var(--feat-row-border)',
                boxShadow: entry.isCurrentUser
                  ? isMovingUp
                    ? 'inset 3px 0 0 var(--feat-mint), 0 8px 20px rgba(85, 239, 196, 0.16)'
                    : 'inset 3px 0 0 var(--feat-mint)'
                  : undefined,
              }}
            >
              <span
                className={`text-[13px] font-semibold tabular-nums ${
                  entry.isCurrentUser
                    ? 'text-[var(--feat-heading)]'
                    : 'text-[var(--feat-row-muted)]'
                }`}
              >
                {rank}
              </span>

              <div
                className="flex h-[24px] w-[24px] items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--feat-avatar-bg)',
                  color: 'var(--feat-avatar-text)',
                }}
              >
                {entry.initial}
              </div>

              <span
                className={`truncate text-[13px] ${
                  entry.isCurrentUser
                    ? 'font-semibold text-[var(--feat-mint)]'
                    : 'font-medium text-[var(--feat-row-text)]'
                }`}
              >
                {entry.username}
              </span>

              <span
                key={`${entry.id}-${score}`}
                className={`feat-score-tick text-[13.5px] font-bold tabular-nums ${
                  entry.isCurrentUser
                    ? 'text-[var(--feat-mint)]'
                    : 'text-[var(--feat-row-text)]'
                }`}
              >
                {score}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  // Authenticated mode: authoritative nearby slice around user's real rank & verified count
  const entries = data?.entries || [];
  const authHighlight = isActive && !reducedMotion;

  return (
    <div className="w-full max-w-[310px] flex flex-col gap-[8px]">
      {entries.map((entry: LeaderboardPreviewEntry) => (
        <div
          key={entry.id}
          className="feat-lb-row grid h-[40px] grid-cols-[22px_26px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border px-3.5"
          style={{
            backgroundColor: entry.isCurrentUser
              ? 'var(--feat-active-bg)'
              : 'var(--feat-row-bg)',
            borderColor: entry.isCurrentUser
              ? 'var(--feat-active-border)'
              : 'var(--feat-row-border)',
            boxShadow: entry.isCurrentUser
              ? authHighlight
                ? 'inset 3px 0 0 var(--feat-mint), 0 6px 16px rgba(85, 239, 196, 0.14)'
                : 'inset 3px 0 0 var(--feat-mint)'
              : undefined,
          }}
        >
          <span
            className={`text-[13px] font-semibold tabular-nums ${
              entry.isCurrentUser
                ? 'text-[var(--feat-heading)]'
                : 'text-[var(--feat-row-muted)]'
            }`}
          >
            {entry.rank}
          </span>

          <UserAvatar
            user={entry}
            size={24}
            lazy={false}
            className="!border-0"
          />

          <div className="min-w-0 flex items-center gap-1.5">
            <span
              className={`truncate text-[13px] ${
                entry.isCurrentUser
                  ? 'font-semibold text-[var(--feat-mint)]'
                  : 'font-medium text-[var(--feat-row-text)]'
              }`}
            >
              {entry.username}
            </span>
            {entry.isCurrentUser && data?.gapToAbove && authHighlight && (
              <span className="hidden sm:inline-block shrink-0 rounded bg-[var(--feat-preview-pill-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--feat-mint)]">
                +{data.gapToAbove} to #{data.aboveRank}
              </span>
            )}
          </div>

          <span
            className={`text-[13.5px] font-bold tabular-nums ${
              entry.isCurrentUser
                ? 'text-[var(--feat-mint)]'
                : 'text-[var(--feat-row-text)]'
            }`}
          >
            {entry.score}
          </span>
        </div>
      ))}

      {data?.userState === 'UNRANKED' && (
        <p className="text-center text-[11px] font-medium text-[var(--feat-row-muted)] pt-0.5">
          Solve &amp; verify a problem to enter the rankings
        </p>
      )}
    </div>
  );
};
