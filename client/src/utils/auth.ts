import type { PlatformProfiles } from './platformProfiles';

export interface UserProblemProgressItem {
  problemId: number;
  personalCompletionStatus: 'NOT_SOLVED' | 'SELF_REPORTED' | 'VERIFIED';
  verificationStatus: 'UNVERIFIED' | 'VERIFIED' | 'PENDING' | 'FAILED' | 'RATE_LIMITED' | 'REVOKED';
  leaderboardEligible: boolean;
  verifiedPlatforms: Array<'LEETCODE' | 'GFG' | 'CODEFORCES'>;
  verifiedAt?: string | null;
}

export interface ProfilePictureInfo {
  url: string | null;
  updatedAt?: string | null;
}

export interface StoredUser {
  id?: string;
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
  profilePicture?: ProfilePictureInfo | null;
  platformProfiles?: PlatformProfiles;
  email: string;
  solvedProblems?: string[];
  verifiedProblemIds?: string[];
  selfReportedProblemIds?: string[];
  problemProgress?: UserProblemProgressItem[];
  solvedHistory?: Array<{ problemId: string; solvedAt: string }>;
  role?: 'user' | 'admin';
  isActive?: boolean;
  emailVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const AUTH_STATE_EVENT = 'auth-state-changed';

const notifyAuthStateChange = () => {
  window.dispatchEvent(new Event(AUTH_STATE_EVENT));
};

export const getStoredToken = () => localStorage.getItem('token');

export const getStoredUser = (): StoredUser | null => {
  const rawUser = localStorage.getItem('user');

  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser) as StoredUser;
  } catch (error) {
    console.error('Failed to parse stored user data', error);
    localStorage.removeItem('user');
    return null;
  }
};

export const setAuthSession = (token: string, user: StoredUser) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  notifyAuthStateChange();
};

export const clearAuthSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  notifyAuthStateChange();
};

export const updateStoredUser = (
  updater: (user: StoredUser) => StoredUser,
) => {
  const currentUser = getStoredUser();

  if (!currentUser) {
    return null;
  }

  const nextUser = updater(currentUser);
  localStorage.setItem('user', JSON.stringify(nextUser));
  notifyAuthStateChange();

  return nextUser;
};