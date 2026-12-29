import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ProfileActivityCalendarData, ProfileCalendarDay } from '../../../utils/activityCalendarUtils';
import { ActivityDetailsDrawer } from './ActivityDetailsDrawer';
import { ActivityHeatmap } from './ActivityHeatmap';

interface ActivityPanelProps {
  calendar: ProfileActivityCalendarData;
  selectedYear: number | 'rolling';
  onYearChange: (year: number | 'rolling') => void;
  onViewDateHistory: (dateKey: string) => void;
}

const HEAT_LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;

/**
 * Right Overview card displaying annual/rolling activity heatmap, summary & streaks,
 * interactive day drawer inspection, and Less/More intensity legend.
 */
export const ActivityPanel: React.FC<ActivityPanelProps> = ({
  calendar,
  selectedYear,
  onYearChange,
  onViewDateHistory,
}) => {
  const [selectedDay, setSelectedDay] = useState<ProfileCalendarDay | null>(null);

  return (
    <section
      aria-label="Activity history"
      className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-5 flex flex-col justify-between h-full min-w-0"
    >
      <div>
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-[18px] sm:text-[19px] leading-tight font-semibold text-[var(--prof-text-primary)] tracking-[-0.015em]">
              Activity
            </h2>
            <p className="mt-1 text-[13px] sm:text-[13.5px] text-[var(--prof-text-muted)] tabular-nums">
              <span>
                {calendar.periodSubmissions}{' '}
                {calendar.periodSubmissions === 1 ? 'submission' : 'submissions'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>
                {calendar.periodActiveDays}{' '}
                {calendar.periodActiveDays === 1 ? 'active day' : 'active days'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>Current streak {calendar.currentStreak}d</span>
              <span aria-hidden="true"> · </span>
              <span>Best {calendar.maxStreak}d</span>
            </p>
          </div>

          {/* Year Selector Dropdown */}
          <div className="relative shrink-0">
            <select
              aria-label="Select activity year"
              value={selectedYear}
              onChange={(e) => {
                const val = e.target.value;
                onYearChange(val === 'rolling' ? 'rolling' : Number(val));
              }}
              className="appearance-none h-[34px] pl-3 pr-7 rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[13px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] focus:outline-none focus:border-[var(--prof-mint)] cursor-pointer transition-colors"
            >
              {calendar.availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
              <option value="rolling">Past 12 months</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--prof-text-muted)]"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Monthly Grid */}
        <ActivityHeatmap calendar={calendar} onSelectDay={setSelectedDay} />
      </div>

      {/* Bottom Legend Row */}
      <div className="mt-3 flex items-center justify-end gap-2 text-[12px] text-[var(--prof-text-muted)] select-none">
        <span>Less</span>
        <div className="flex items-center gap-[2px]">
          {HEAT_LEGEND_LEVELS.map((level) => (
            <span
              key={level}
              className="w-[10px] h-[10px] rounded-[2px]"
              style={{ backgroundColor: `var(--prof-heat-${level})` }}
              aria-hidden="true"
            />
          ))}
        </div>
        <span>More</span>
      </div>

      <ActivityDetailsDrawer
        day={selectedDay}
        onClose={() => setSelectedDay(null)}
        onViewFullHistory={onViewDateHistory}
      />
    </section>
  );
};
