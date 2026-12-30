import {
  buildMonthwiseHeatmap,
  getHeatmapIntensityLevel,
  toLocalDateKey,
  type SolvedHistoryEntry,
} from './heatmap.ts';

export interface RecentActivityCell {
  index: number;
  col: number;
  row: number;
  dateKey: string;
  dateLabel: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isStreakDay: boolean;
}

export interface RecentActivitySummary {
  cells: RecentActivityCell[];
  currentStreak: number;
  maxStreak: number;
  activeDays90d: number;
  submissions90d: number;
  totalActiveDays: number;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const COLS = 18;
const ROWS = 5;
const TOTAL_DAYS = COLS * ROWS; // 90 consecutive trailing local days ending today

const formatShortDate = (date: Date): string =>
  `${SHORT_MONTHS[date.getMonth()]} ${date.getDate()}`;

/**
 * Generates an authoritative 18x5 (90-day) chronological practice grid ending today
 * using local date keys so counts and streak continuity strictly match user history.
 */
export const getRecentActivityCells = (
  solvedHistory: SolvedHistoryEntry[] = [],
  options: {
    referenceDate?: Date;
    serverCurrentStreak?: number | null;
    serverMaxStreak?: number | null;
  } = {}
): RecentActivitySummary => {
  const today = new Date(options.referenceDate ?? new Date());
  today.setHours(0, 0, 0, 0);

  const heatmapSummary = buildMonthwiseHeatmap(solvedHistory, { referenceDate: today });

  const countsByDay = new Map<string, number>();
  for (const entry of solvedHistory || []) {
    if (!entry?.solvedAt) continue;
    const solvedDate = new Date(entry.solvedAt);
    if (Number.isNaN(solvedDate.getTime())) continue;
    const localDay = new Date(solvedDate);
    localDay.setHours(0, 0, 0, 0);
    if (localDay.getTime() > today.getTime()) continue;
    const key = toLocalDateKey(localDay);
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
  }

  // Compute exact current streak date keys anchored at today (or yesterday if today not yet solved)
  const streakKeys = new Set<string>();
  const todayKey = toLocalDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let streakCursor: Date | null = null;
  if ((countsByDay.get(todayKey) || 0) > 0) {
    streakCursor = new Date(today);
  } else if ((countsByDay.get(yesterdayKey) || 0) > 0) {
    streakCursor = new Date(yesterday);
  }

  while (streakCursor) {
    const key = toLocalDateKey(streakCursor);
    if ((countsByDay.get(key) || 0) > 0) {
      streakKeys.add(key);
      streakCursor.setDate(streakCursor.getDate() - 1);
    } else {
      break;
    }
  }

  // Build 90 days in column-major order ending at bottom-right (index 89 = today)
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - (TOTAL_DAYS - 1));

  const cells: RecentActivityCell[] = [];
  let activeDays90d = 0;
  let submissions90d = 0;

  for (let i = 0; i < TOTAL_DAYS; i++) {
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + i);
    const dateKey = toLocalDateKey(cellDate);
    const count = countsByDay.get(dateKey) || 0;
    const rawLevel = getHeatmapIntensityLevel(count, false);
    const level: 0 | 1 | 2 | 3 | 4 =
      rawLevel === 1 || rawLevel === 2 || rawLevel === 3 || rawLevel === 4 ? rawLevel : 0;

    if (count > 0) {
      activeDays90d += 1;
      submissions90d += count;
    }

    const col = Math.floor(i / ROWS);
    const row = i % ROWS;

    cells.push({
      index: i,
      col,
      row,
      dateKey,
      dateLabel: formatShortDate(cellDate),
      count,
      level,
      isToday: i === TOTAL_DAYS - 1,
      isStreakDay: streakKeys.has(dateKey),
    });
  }

  const currentStreak =
    typeof options.serverCurrentStreak === 'number' && Number.isFinite(options.serverCurrentStreak)
      ? Math.max(0, options.serverCurrentStreak)
      : heatmapSummary.currentStreak;

  const maxStreak =
    typeof options.serverMaxStreak === 'number' && Number.isFinite(options.serverMaxStreak)
      ? Math.max(0, options.serverMaxStreak)
      : heatmapSummary.maxStreak;

  return {
    cells,
    currentStreak,
    maxStreak,
    activeDays90d,
    submissions90d,
    totalActiveDays: countsByDay.size,
  };
};
