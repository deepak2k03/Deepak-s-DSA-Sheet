export interface SolvedHistoryEntry {
  problemId?: string;
  solvedAt?: string;
}

export interface HeatmapDay {
  date: Date;
  key: string;
  count: number;
  month: number;
  isFuture: boolean;
}

export interface HeatmapMonth {
  year: number;
  month: number;
  key: string;
  label: string;
  shortLabel: string;
  totalSubmissions: number;
  activeDays: number;
  weeks: Array<Array<HeatmapDay | null>>;
}

export interface HeatmapSummary {
  months: HeatmapMonth[];
  totalSubmissions: number;
  activeDays: number;
  currentStreak: number;
  maxStreak: number;
  availableYears: number[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const toLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseLocalDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const getHeatmapIntensityLevel = (count: number, isFuture: boolean): 0 | 1 | 2 | 3 | 4 | -1 => {
  if (isFuture) return -1;
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
};

/**
 * Builds a separated month-by-month activity heatmap aligned to Sunday–Saturday week columns.
 * Defaults to the trailing 12 calendar months ending in `referenceDate`, or a specific calendar year.
 */
export const buildMonthwiseHeatmap = (
  solvedHistory: SolvedHistoryEntry[] = [],
  options: { referenceDate?: Date; year?: number | 'rolling' } = {}
): HeatmapSummary => {
  const today = new Date(options.referenceDate ?? new Date());
  today.setHours(0, 0, 0, 0);

  const countsByDay = new Map<string, number>();
  const yearSet = new Set<number>([today.getFullYear()]);

  for (const entry of solvedHistory) {
    if (!entry?.solvedAt) continue;
    const solvedDate = new Date(entry.solvedAt);
    if (Number.isNaN(solvedDate.getTime())) continue;
    const key = toLocalDateKey(solvedDate);
    countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    yearSet.add(solvedDate.getFullYear());
  }

  const monthCoords: Array<{ year: number; month: number }> = [];
  if (typeof options.year === 'number') {
    for (let m = 0; m < 12; m++) {
      monthCoords.push({ year: options.year, month: m });
    }
  } else {
    // Trailing 12 calendar months ending on today's month
    for (let offset = 11; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      monthCoords.push({ year: d.getFullYear(), month: d.getMonth() });
    }
  }

  const spansMultipleYears = new Set(monthCoords.map((c) => c.year)).size > 1;
  let totalSubmissions = 0;
  let activeDays = 0;

  const months: HeatmapMonth[] = monthCoords.map(({ year, month }) => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const weeks: Array<Array<HeatmapDay | null>> = [];
    let currentWeek: Array<HeatmapDay | null> = Array(firstDay.getDay()).fill(null);

    let monthSubmissions = 0;
    let monthActiveDays = 0;

    for (let dayNum = 1; dayNum <= lastDay.getDate(); dayNum++) {
      const cellDate = new Date(year, month, dayNum);
      const key = toLocalDateKey(cellDate);
      const isFuture = cellDate.getTime() > today.getTime();
      const count = isFuture ? 0 : countsByDay.get(key) || 0;

      if (!isFuture && count > 0) {
        monthSubmissions += count;
        monthActiveDays += 1;
      }

      currentWeek.push({
        date: cellDate,
        key,
        count,
        month,
        isFuture,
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

    totalSubmissions += monthSubmissions;
    activeDays += monthActiveDays;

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

  // Current streak (allowing today or yesterday as most recent active day)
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

  // Max streak across all recorded solved dates
  const sortedDates = Array.from(countsByDay.keys()).sort();
  let maxStreak = 0;
  let tempStreak = 0;
  let previousDate: Date | null = null;

  for (const dateStr of sortedDates) {
    const current = parseLocalDateKey(dateStr);
    if (!previousDate) {
      tempStreak = 1;
    } else {
      const diffDays = Math.round((current.getTime() - previousDate.getTime()) / (1000 * 60 * 60 * 24));
      tempStreak = diffDays === 1 ? tempStreak + 1 : 1;
    }
    if (tempStreak > maxStreak) {
      maxStreak = tempStreak;
    }
    previousDate = current;
  }

  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  return {
    months,
    totalSubmissions,
    activeDays,
    currentStreak,
    maxStreak,
    availableYears,
  };
};
