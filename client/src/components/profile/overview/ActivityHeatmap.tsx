import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ProfileActivityCalendarData, ProfileCalendarDay } from '../../../utils/activityCalendarUtils';
import { formatCalendarFullDate } from '../../../utils/profileDateFormatting';
import { ActivityTooltip } from './ActivityTooltip';

interface ActivityHeatmapProps {
  calendar: ProfileActivityCalendarData;
  onSelectDay: (day: ProfileCalendarDay) => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const getHeatCellBackground = (level: -1 | 0 | 1 | 2 | 3 | 4): string => {
  if (level === -1) return 'transparent';
  return `var(--prof-heat-${level})`;
};

/**
 * GitHub-style Monday-to-Sunday monthly activity heatmap supporting hover tooltips,
 * click inspection, and roving arrow-key navigation without 365 sequential tab stops.
 */
export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ calendar, onSelectDay }) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [hoveredDay, setHoveredDay] = useState<{ day: ProfileCalendarDay; rect: DOMRect } | null>(
    null
  );

  const flatValidDays = useMemo(() => {
    const list: ProfileCalendarDay[] = [];
    for (const month of calendar.months) {
      for (const week of month.weeks) {
        for (const day of week) {
          if (day && !day.isFuture) list.push(day);
        }
      }
    }
    return list;
  }, [calendar]);

  const defaultFocusKey = useMemo(() => {
    for (let i = flatValidDays.length - 1; i >= 0; i--) {
      if (flatValidDays[i].count > 0) return flatValidDays[i].key;
    }
    return flatValidDays[flatValidDays.length - 1]?.key || '';
  }, [flatValidDays]);

  const [rovingKey, setRovingKey] = useState<string>(defaultFocusKey);

  useEffect(() => {
    setRovingKey(defaultFocusKey);
  }, [defaultFocusKey]);

  // Keep mobile horizontal scroller near most recent activity
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth) {
      el.scrollLeft = el.scrollWidth - el.clientWidth;
    }
  }, [calendar]);

  const moveFocusByOffset = (currentKey: string, dayOffset: number) => {
    const idx = flatValidDays.findIndex((d) => d.key === currentKey);
    if (idx < 0) return;
    const nextIdx = Math.max(0, Math.min(flatValidDays.length - 1, idx + dayOffset));
    const targetDay = flatValidDays[nextIdx];
    if (!targetDay) return;
    setRovingKey(targetDay.key);
    const btn = cellRefs.current.get(targetDay.key);
    if (btn) {
      btn.focus();
      setHoveredDay({ day: targetDay, rect: btn.getBoundingClientRect() });
    }
  };

  const handleCellKeyDown = (event: React.KeyboardEvent, day: ProfileCalendarDay) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveFocusByOffset(day.key, 7);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveFocusByOffset(day.key, -7);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocusByOffset(day.key, 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocusByOffset(day.key, -1);
    }
  };

  return (
    <div className="relative">
      <div
        ref={scrollContainerRef}
        onScroll={() => setHoveredDay(null)}
        className="overflow-x-auto no-scrollbar pb-0.5"
      >
        <div
          role="grid"
          aria-label="Activity calendar heatmap"
          className="w-full flex items-start gap-2"
        >
          {/* Weekday Axis Labels (Mon - Sun) matching calendar grid */}
          <div
            aria-hidden="true"
            className="flex flex-col gap-[3px] pt-[22px] pr-0.5 text-[10.5px] font-medium text-[var(--prof-text-muted)] shrink-0 select-none"
          >
            {WEEKDAY_LABELS.map((label) => (
              <div key={label} className="h-[10px] flex items-center leading-none">
                {label}
              </div>
            ))}
          </div>

          {/* Separated Monthly Grids */}
          <div className="flex-1 min-w-0 flex items-start justify-between gap-[3px]">
            {calendar.months.map((monthBlock) => (
              <div key={monthBlock.key} className="flex flex-col items-start shrink-0">
                <span className="h-[22px] text-[11.5px] font-medium text-[var(--prof-text-muted)] select-none leading-none flex items-center">
                  {monthBlock.shortLabel}
                </span>

                <div className="flex gap-[2px]">
                  {monthBlock.weeks.map((week, weekIdx) => (
                    <div
                      key={`${monthBlock.key}-w-${weekIdx}`}
                      className="flex flex-col gap-[3px]"
                    >
                      {week.map((day, dayIdx) => {
                        if (!day) {
                          return (
                            <span
                              key={`${monthBlock.key}-empty-${weekIdx}-${dayIdx}`}
                              className="w-[10px] h-[10px]"
                              aria-hidden="true"
                            />
                          );
                        }

                        if (day.isFuture) {
                          return (
                            <span
                              key={day.key}
                              aria-hidden="true"
                              className="w-[10px] h-[10px] rounded-[2px] opacity-25"
                              style={{ backgroundColor: 'var(--prof-heat-0)' }}
                            />
                          );
                        }

                        const isRovingFocus = rovingKey === day.key;
                        return (
                          <button
                            key={day.key}
                            ref={(el) => {
                              if (el) cellRefs.current.set(day.key, el);
                              else cellRefs.current.delete(day.key);
                            }}
                            type="button"
                            tabIndex={isRovingFocus ? 0 : -1}
                            onClick={() => {
                              setRovingKey(day.key);
                              setHoveredDay(null);
                              onSelectDay(day);
                            }}
                            onMouseEnter={(e) => {
                              setHoveredDay({
                                day,
                                rect: e.currentTarget.getBoundingClientRect(),
                              });
                            }}
                            onMouseLeave={() => setHoveredDay(null)}
                            onFocus={(e) => {
                              setRovingKey(day.key);
                              setHoveredDay({
                                day,
                                rect: e.currentTarget.getBoundingClientRect(),
                              });
                            }}
                            onBlur={() => setHoveredDay(null)}
                            onKeyDown={(e) => handleCellKeyDown(e, day)}
                            aria-label={`${formatCalendarFullDate(day.date)}: ${day.count} ${
                              day.count === 1 ? 'submission' : 'submissions'
                            }`}
                            className="w-[10px] h-[10px] rounded-[2px] transition-shadow hover:ring-1 hover:ring-[var(--prof-text-primary)]/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--prof-mint)]"
                            style={{ backgroundColor: getHeatCellBackground(day.intensityLevel) }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ActivityTooltip day={hoveredDay?.day ?? null} anchorRect={hoveredDay?.rect ?? null} />
    </div>
  );
};
