export interface ApiLeaderboardUser {
  rank: number;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  profilePicture?: { url?: string | null; updatedAt?: string | null } | null;
  score?: number;
  solvedCount?: number;
  totalSolved?: number;
  verifiedSolved?: number;
  currentStreak?: number;
  isCurrentUser?: boolean;
}

export interface LeaderboardApiPayload {
  isEnabled?: boolean;
  users?: ApiLeaderboardUser[];
  podium?: ApiLeaderboardUser[];
  currentUser?: ApiLeaderboardUser | null;
  nearbyUsers?: ApiLeaderboardUser[];
  summary?: {
    totalLearners?: number;
    totalSolved?: number;
  };
}

export interface LeaderboardPreviewEntry {
  id: string;
  rank: number;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  profilePicture?: { url?: string | null } | null;
  score: number;
  isCurrentUser: boolean;
}

export type LeaderboardUserState =
  | 'RANKED'
  | 'UNRANKED'
  | 'EMPTY'
  | 'DISABLED';

export interface NearbyLeaderboardResult {
  isEnabled: boolean;
  entries: LeaderboardPreviewEntry[];
  userState: LeaderboardUserState;
  userRank: number | null;
  userScore: number | null;
  gapToAbove: number | null;
  aboveRank: number | null;
  totalLearners: number;
}

const getNumericScore = (entry: ApiLeaderboardUser): number => {
  if (typeof entry.score === 'number' && Number.isFinite(entry.score)) return Math.max(0, entry.score);
  if (typeof entry.solvedCount === 'number' && Number.isFinite(entry.solvedCount)) {
    return Math.max(0, entry.solvedCount);
  }
  if (typeof entry.totalSolved === 'number' && Number.isFinite(entry.totalSolved)) {
    return Math.max(0, entry.totalSolved);
  }
  return 0;
};

const toPreviewEntry = (
  user: ApiLeaderboardUser,
  targetUsername?: string | null
): LeaderboardPreviewEntry => {
  const uname = user.username || 'Anonymous';
  const normalizedTarget = targetUsername ? targetUsername.trim().toLowerCase() : '';
  const isCurrentUser = Boolean(
    user.isCurrentUser || (normalizedTarget && uname.toLowerCase() === normalizedTarget)
  );

  return {
    id: `${user.rank}:${uname.toLowerCase()}`,
    rank: Number(user.rank) || 1,
    username: uname,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
    profilePicture: user.profilePicture ?? null,
    score: getNumericScore(user),
    isCurrentUser,
  };
};

/**
 * Normalizes authoritative leaderboard responses into up to 3 nearby rows around the
 * current authenticated learner, preserving global ranks and honest tie/gap metadata.
 */
export const getNearbyLeaderboardEntries = (
  payload: LeaderboardApiPayload | null | undefined,
  currentUsername?: string | null
): NearbyLeaderboardResult => {
  if (!payload) {
    return {
      isEnabled: true,
      entries: [],
      userState: 'EMPTY',
      userRank: null,
      userScore: null,
      gapToAbove: null,
      aboveRank: null,
      totalLearners: 0,
    };
  }

  if (payload.isEnabled === false) {
    return {
      isEnabled: false,
      entries: [],
      userState: 'DISABLED',
      userRank: null,
      userScore: null,
      gapToAbove: null,
      aboveRank: null,
      totalLearners: payload.summary?.totalLearners ?? 0,
    };
  }

  const totalLearners = payload.summary?.totalLearners ?? 0;

  if (Array.isArray(payload.nearbyUsers) && payload.nearbyUsers.length > 0) {
    const entries = payload.nearbyUsers
      .slice(0, 3)
      .map((u) => toPreviewEntry(u, currentUsername));
    const currentIdx = entries.findIndex((e) => e.isCurrentUser);
    const current = currentIdx >= 0 ? entries[currentIdx] : null;
    const above = currentIdx > 0 ? entries[currentIdx - 1] : null;
    const rawGap = current && above ? Math.max(0, above.score - current.score) : null;

    return {
      isEnabled: true,
      entries,
      userState: current ? 'RANKED' : 'UNRANKED',
      userRank: current?.rank ?? payload.currentUser?.rank ?? null,
      userScore: current?.score ?? (payload.currentUser ? getNumericScore(payload.currentUser) : null),
      gapToAbove: rawGap && rawGap > 0 ? rawGap : null,
      aboveRank: above ? above.rank : null,
      totalLearners,
    };
  }

  if (payload.currentUser) {
    const current = toPreviewEntry({ ...payload.currentUser, isCurrentUser: true }, currentUsername);
    return {
      isEnabled: true,
      entries: [current],
      userState: 'RANKED',
      userRank: current.rank,
      userScore: current.score,
      gapToAbove: null,
      aboveRank: null,
      totalLearners,
    };
  }

  const fallbackPool =
    Array.isArray(payload.users) && payload.users.length > 0
      ? payload.users
      : Array.isArray(payload.podium)
        ? payload.podium
        : [];

  if (fallbackPool.length === 0) {
    return {
      isEnabled: true,
      entries: [],
      userState: 'EMPTY',
      userRank: null,
      userScore: null,
      gapToAbove: null,
      aboveRank: null,
      totalLearners,
    };
  }

  const entries = fallbackPool
    .slice(0, 3)
    .map((u) => toPreviewEntry(u, currentUsername));

  return {
    isEnabled: true,
    entries,
    userState: 'UNRANKED',
    userRank: null,
    userScore: null,
    gapToAbove: null,
    aboveRank: null,
    totalLearners,
  };
};
