import React from 'react';
import { createPortal } from 'react-dom';
import type { ProfileCalendarDay } from '../../../utils/activityCalendarUtils';
import { formatCalendarFullDate } from '../../../utils/profileDateFormatting';

interface ActivityTooltipProps {
  day: ProfileCalendarDay | null;
  anchorRect: DOMRect | null;
}

/**
 * Floating tooltip positioned cleanly via portal above the hovered/focused calendar square
 * without triggering reflow or getting clipped by horizontal overflow containers.
 */
export const ActivityTooltip: React.FC<ActivityTooltipProps> = ({ day, anchorRect }) => {
  if (!day || !anchorRect || day.isFuture || typeof document === 'undefined') {
    return null;
  }

  const centerX = anchorRect.left + anchorRect.width / 2;
  const topY = anchorRect.top;

  return createPortal(
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[90] -translate-x-1/2 -translate-y-full pb-2"
      style={{
        left: `${Math.max(95, Math.min(window.innerWidth - 95, centerX))}px`,
        top: `${Math.max(48, topY)}px`,
      }}
    >
      <div className="rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] px-3 py-2 text-[12px] shadow-xl whitespace-nowrap">
        <p className="font-semibold text-[var(--prof-text-primary)]">
          {formatCalendarFullDate(day.date)}
        </p>
        {day.count === 0 ? (
          <p className="mt-0.5 text-[var(--prof-text-muted)]">No activity</p>
        ) : (
          <div className="mt-0.5 space-y-0.5">
            <p className="font-medium text-[var(--prof-mint)] tabular-nums">
              {day.count} {day.count === 1 ? 'submission' : 'submissions'}
            </p>
            {day.hasMethodBreakdown && (
              <p className="text-[11px] text-[var(--prof-text-secondary)] tabular-nums">
                {day.verifiedCount} verified · {day.manualCount} manual
              </p>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
