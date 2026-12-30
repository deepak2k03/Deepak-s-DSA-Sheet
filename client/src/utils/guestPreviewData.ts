export type GuestRoadmapNodeStatus = 'completed' | 'current' | 'upcoming';

export interface GuestRoadmapNode {
  slug: string;
  name: string;
  status: GuestRoadmapNodeStatus;
}

export interface GuestHeatmapCell {
  index: number;
  col: number;
  row: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GuestLeaderboardEntry {
  id: string;
  username: string;
  initial: string;
  baseRank: number;
  baseScore: number;
  isCurrentUser: boolean;
}

export const GUEST_ROADMAP_NODES: readonly GuestRoadmapNode[] = [
  { slug: 'basics', name: 'Basics', status: 'completed' },
  { slug: 'arrays', name: 'Arrays', status: 'current' },
  { slug: 'two-pointers', name: 'Two Pointers', status: 'upcoming' },
];

export const GUEST_HEATMAP_COLS = 18;
export const GUEST_HEATMAP_ROWS = 5;
export const GUEST_STREAK_BASE = 5;
export const GUEST_STREAK_TARGET = 10;

/**
 * 18x5 resting heatmap matrix matching the visual rhythm of the reference preview.
 * Indexed row-by-row for readability and converted into column-major cells for grid layout.
 */
const GUEST_HEATMAP_ROWS_MATRIX: ReadonlyArray<ReadonlyArray<0 | 1 | 2 | 3 | 4>> = [
  [0, 0, 0, 4, 3, 4, 0, 3, 0, 0, 0, 3, 4, 4, 0, 0, 0, 0],
  [0, 0, 0, 4, 0, 0, 0, 0, 0, 3, 2, 4, 3, 0, 2, 0, 3, 3],
  [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2, 0, 2],
  [0, 0, 0, 0, 0, 0, 0, 2, 4, 0, 0, 3, 0, 0, 0, 0, 4, 0],
  [1, 2, 0, 0, 0, 0, 3, 4, 3, 0, 2, 0, 0, 0, 3, 4, 0, 0],
];

export const GUEST_ACTIVITY_CELLS: readonly GuestHeatmapCell[] = (() => {
  const cells: GuestHeatmapCell[] = [];
  for (let col = 0; col < GUEST_HEATMAP_COLS; col++) {
    for (let row = 0; row < GUEST_HEATMAP_ROWS; row++) {
      const level = GUEST_HEATMAP_ROWS_MATRIX[row]?.[col] ?? 0;
      cells.push({
        index: col * GUEST_HEATMAP_ROWS + row,
        col,
        row,
        level,
      });
    }
  }
  return cells;
})();

/**
 * Five inactive (level 0) cells in the rightmost practice cluster that light up sequentially
 * during the guest hover streak animation (5 -> 10 days).
 */
export const GUEST_STREAK_EXTENSION_CELLS: ReadonlyArray<{
  col: number;
  row: number;
  index: number;
  level: 3 | 4;
}> = [
  { col: 15, row: 3, index: 15 * GUEST_HEATMAP_ROWS + 3, level: 3 },
  { col: 16, row: 2, index: 16 * GUEST_HEATMAP_ROWS + 2, level: 4 },
  { col: 16, row: 4, index: 16 * GUEST_HEATMAP_ROWS + 4, level: 3 },
  { col: 17, row: 3, index: 17 * GUEST_HEATMAP_ROWS + 3, level: 4 },
  { col: 17, row: 4, index: 17 * GUEST_HEATMAP_ROWS + 4, level: 4 },
];

export const GUEST_LEADERBOARD_ENTRIES: readonly GuestLeaderboardEntry[] = [
  {
    id: 'anshika',
    username: 'Anshika',
    initial: 'A',
    baseRank: 1,
    baseScore: 18,
    isCurrentUser: false,
  },
  {
    id: 'pratik_singhania',
    username: 'pratik_singhania',
    initial: 'P',
    baseRank: 2,
    baseScore: 8,
    isCurrentUser: false,
  },
  {
    id: 'guest-you',
    username: 'You',
    initial: 'D',
    baseRank: 3,
    baseScore: 7,
    isCurrentUser: true,
  },
];
