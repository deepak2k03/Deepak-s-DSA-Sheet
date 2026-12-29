import { getHeatmapIntensityLevel, toLocalDateKey, type SolvedHistoryEntry } from './heatmap.ts';
import type { EnrichedSolvedProblem } from './solvedProblemsUtils.ts';

export interface ActivityDayProblemDetail {
  id: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topicName: string;
  topicSlug: string;
  link: string;
  verified: boolean;
  verifiedPlatforms: string[];
  solvedAt: string;
}

export interface ProfileCalendarDay {
  date: Date;
  key: string;
  count: number;
  verifiedCount: number;
  manualCount: number;
  hasMethodBreakdown: boolean;
  problems: ActivityDayProblemDetail[];
  month: number;
  isFuture: boolean;
  intensityLevel: 0 | 1 | 2 | 3 | 4 | -1;
}

export interface ProfileCalendarMonth {
  year: number;
  month: number;
  key: string;
  label: string;
  shortLabel: string;
  totalSubmissions: number;
  activeDays: number;
  weeks: Array<Array<ProfileCalendarDay | null>>;
}

export interface ProfileActivityCalendarData {
  months: ProfileCalendarMonth[];
  periodSubmissions: number;
  periodActiveDays: number;
  currentStreak: number;
  maxStreak: number;
  availableYears: number[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const parseKeyToDate = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/**
 * Monday = 0 ... Sunday = 6 weekday row index for the horizontal calendar.
 */
const getMondayFirstWeekday = (date: Date): number => (date.getDay() + 6) % 7;

/**
 * Builds a Monday-through-Sunday month-separated GitHub-style calendar heatmap
 * with verified/manual per-day attribution derived strictly from authoritative records.
 */
export const buildProfileActivityCalendar = ({
  solvedHistory = [],
  enrichedSolvedProblems = [],
  options = {},
}: {
  solvedHistory?: SolvedHistoryEntry[];
  enrichedSolvedProblems?: EnrichedSolvedProblem[];
  options?: { year?: number | 'rolling'; referenceDate?: Date };
}): ProfileActivityCalendarData => {
  const today = new Date(options.referenceDate ?? new Date());
  today.setHours(0, 0, 0, 0);

  const solvedProblemById = new Map<string, EnrichedSolvedProblem>();
  for (const item of enrichedSolvedProblems) {
    solvedProblemById.set(String(item.id), item);
  }

  const hasProblemCatalog = enrichedSolvedProblems.length > 0;
  const countsByDay = new Map<string, number>();
  const problemIdsByDay = new Map<string, Map<string, ActivityDayProblemDetail>>();
  const yearSet = new Set<number>([today.getFullYear()]);

  for (const entry of solvedHistory) {
    if (!entry?.solvedAt) continue;
    const solvedDate = new Date(entry.solvedAt);
    if (Number.isNaN(solvedDate.getTime())) continue;

    const key = toLocalDateKey(solvedDate);
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    yearSet.add(solvedDate.getFullYear());

    if (entry.problemId) {
      const pidStr = String(entry.problemId).trim();
      const problemInfo = solvedProblemById.get(pidStr);
      if (problemInfo) {
        if (!problemIdsByDay.has(key)) {
          problemIdsByDay.set(key, new Map());
        }
        const dayMap = problemIdsByDay.get(key)!;
        if (!dayMap.has(pidStr)) {
          dayMap.set(pidStr, {
            id: problemInfo.id,
            title: problemInfo.title,
            difficulty: problemInfo.difficulty,
            topicName: problemInfo.topicName,
            topicSlug: problemInfo.topicSlug,
            link: problemInfo.link,
            verified: problemInfo.verified,
            verifiedPlatforms: problemInfo.verifiedPlatforms,
            solvedAt: solvedDate.toISOString(),
          });
        }
      }
    }
  }

  const selectedYear = options.year ?? today.getFullYear();
  const monthCoords: Array<{ year: number; month: number }> = [];
  if (typeof selectedYear === 'number') {
    for (let m = 0; m < 12; m++) {
      monthCoords.push({ year: selectedYear, month: m });
    }
  } else {
    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      monthCoords.push({ year: d.getFullYear(), month: d.getMonth() });
    }
  }

  const spansMultipleYears = new Set(monthCoords.map((c) => c.year)).size > 1;
  let periodSubmissions = 0;
  let periodActiveDays = 0;

  const months: ProfileCalendarMonth[] = monthCoords.map(({ year, month }) => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const weeks: Array<Array<ProfileCalendarDay | null>> = [];
    let currentWeek: Array<ProfileCalendarDay | null> = Array(getMondayFirstWeekday(firstDay)).fill(null);

    let monthSubmissions = 0;
    let monthActiveDays = 0;

    for (let dayNum = 1; dayNum <= lastDay.getDate(); dayNum++) {
      const cellDate = new Date(year, month, dayNum);
      const key = toLocalDateKey(cellDate);
      const isFuture = cellDate.getTime() > today.getTime();
      const count = isFuture ? 0 : countsByDay.get(key) || 0;

      const dayProblemMap = !isFuture ? problemIdsByDay.get(key) : undefined;
      const problems = dayProblemMap ? Array.from(dayProblemMap.values()) : [];
      const verifiedCount = problems.filter((p) => p.verified).length;
      const manualCount = problems.filter((p) => !p.verified).length;
      const hasMethodBreakdown = !isFuture && count > 0 && hasProblemCatalog && problems.length > 0;

      if (!isFuture && count > 0) {
        monthSubmissions += count;
        monthActiveDays += 1;
      }

      currentWeek.push({
        date: cellDate,
        key,
        count,
        verifiedCount,
        manualCount,
        hasMethodBreakdown,
        problems,
        month,
        isFuture,
        intensityLevel: getHeatmapIntensityLevel(count, isFuture),
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }

    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(null);
      }
      weeks.push(currentWeek);
    }

    periodSubmissions += monthSubmissions;
    periodActiveDays += monthActiveDays;

    const baseName = MONTH_NAMES[month];
    const shortYear = String(year).slice(-2);
    const shortLabel =
      spansMultipleYears && (month === 0 || (year === monthCoords[0].year && month === monthCoords[0].month))
        ? `${baseName} '${shortYear}`
        : baseName;

    return {
      year,
      month,
      key: `${year}-${String(month + 1).padStart(2, '0')}`,
      label: `${baseName} ${year}`,
      shortLabel,
      totalSubmissions: monthSubmissions,
      activeDays: monthActiveDays,
      weeks,
    };
  });

  // Global current streak across full stored history (unaffected by selected year)
  let currentStreak = 0;
  let streakDate = new Date(today);
  while (true) {
    const key = toLocalDateKey(streakDate);
    if ((countsByDay.get(key) || 0) > 0) {
      currentStreak += 1;
      streakDate.setDate(streakDate.getDate() - 1);
    } else if (currentStreak === 0 && streakDate.getTime() === today.getTime()) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      if ((countsByDay.get(toLocalDateKey(yesterday)) || 0) > 0) {
        currentStreak += 1;
        streakDate = yesterday;
        streakDate.setDate(streakDate.getDate() - 1);
        continue;
      }
      break;
    } else {
      break;
    }
  }

  // Global max streak across full stored history
  const sortedDates = Array.from(countsByDay.keys()).sort();
  let maxStreak = 0;
  let tempStreak = 0;
  let previousDate: Date | null = null;
  for (const dateStr of sortedDates) {
    const current = parseKeyToDate(dateStr);
    if (!previousDate) {
      tempStreak = 1;
    } else {
      const diffDays = Math.round((current.getTime() - previousDate.getTime()) / (1000 * 60 * 60 * 24));
      tempStreak = diffDays === 1 ? tempStreak + 1 : 1;
    }
    if (tempStreak > maxStreak) maxStreak = tempStreak;
    previousDate = current;
  }

  return {
    months,
    periodSubmissions,
    periodActiveDays,
    currentStreak,
    maxStreak,
    availableYears: Array.from(yearSet).sort((a, b) => b - a),
  };
};
