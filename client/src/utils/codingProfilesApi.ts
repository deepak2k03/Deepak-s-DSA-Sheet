import { apiUrl } from '../config';
import { getStoredToken } from './auth';

export type VerificationPlatform = 'LEETCODE' | 'GFG' | 'CODEFORCES';

export type OwnershipStatus =
  | 'UNVERIFIED'
  | 'PENDING'
  | 'VERIFIED'
  | 'MANUAL_REVIEW'
  | 'REVOKED';

export interface CodingPlatformConnectionItem {
  id: string;
  platform: VerificationPlatform;
  username: string;
  ownershipStatus: OwnershipStatus;
  ownershipVerifiedAt?: string | null;
  connectionStatus: 'ACTIVE' | 'DISCONNECTED' | 'SUSPENDED';
}

export interface PendingChallengeItem {
  id: string;
  platform: VerificationPlatform;
  tokenHint: string;
  expiresAt: string;
  status: string;
}

export interface CodingProfilesOverviewResponse {
  providers: Record<VerificationPlatform, boolean>;
  submissionMaxAgeHours: number;
  connections: CodingPlatformConnectionItem[];
  pendingChallenges: PendingChallengeItem[];
}

export interface StartOwnershipChallengeResponse {
  challengeId: string;
  platform: VerificationPlatform;
  username: string;
  verificationToken: string;
  expiresAt: string;
  providerEnabled: boolean;
  instructions: string;
}

export interface ConfirmOwnershipResponse {
  verified: boolean;
  ownershipStatus: OwnershipStatus;
  ownershipVerifiedAt?: string;
  errorCode?: string;
  msg: string;
}

export interface SingleProblemVerifyResponse {
  verified: boolean;
  alreadyVerified?: boolean;
  problemId: number;
  verificationStatus?: string;
  verifiedPlatforms?: VerificationPlatform[];
  verifiedAt?: string;
  errorCode?: string;
  retryAfterSeconds?: number | null;
  msg: string;
}

const buildAuthHeaders = (): Record<string, string> => {
  const token = getStoredToken() || '';
  return {
    'Content-Type': 'application/json',
    'x-auth-token': token,
    Authorization: `Bearer ${token}`,
  };
};

export const fetchCodingProfilesOverview = async (): Promise<CodingProfilesOverviewResponse> => {
  const response = await fetch(apiUrl('/api/coding-profiles'), {
    headers: buildAuthHeaders(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.msg || 'Failed to load coding profile connections');
  }
  return data;
};

export const connectVerificationProfile = async (
  platform: VerificationPlatform,
  username: string
) => {
  const response = await fetch(apiUrl('/api/coding-profiles/connect'), {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ platform, username }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.msg || 'Failed to connect profile') as Error & { errorCode?: string };
    err.errorCode = data.errorCode;
    throw err;
  }
  return data;
};

export const startOwnershipVerificationChallenge = async (
  platform: VerificationPlatform,
  username?: string
): Promise<StartOwnershipChallengeResponse> => {
  const response = await fetch(apiUrl('/api/coding-profiles/verify-ownership/start'), {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ platform, username }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.msg || 'Failed to start ownership check') as Error & { errorCode?: string };
    err.errorCode = data.errorCode;
    throw err;
  }
  return data;
};

export const confirmOwnershipVerification = async (
  platform: VerificationPlatform
): Promise<ConfirmOwnershipResponse> => {
  const response = await fetch(apiUrl('/api/coding-profiles/verify-ownership'), {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ platform }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.msg || 'Ownership verification failed') as Error & { errorCode?: string };
    err.errorCode = data.errorCode;
    throw err;
  }
  return data;
};

export const disconnectVerificationProfile = async (connectionId: string) => {
  const response = await fetch(apiUrl(`/api/coding-profiles/${encodeURIComponent(connectionId)}`), {
    method: 'DELETE',
    headers: buildAuthHeaders(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.msg || 'Failed to disconnect profile');
  }
  return data;
};

export const verifyProblemCompletion = async (
  problemId: number
): Promise<SingleProblemVerifyResponse> => {
  const response = await fetch(apiUrl(`/api/problems/${problemId}/verify`), {
    method: 'POST',
    headers: buildAuthHeaders(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok && typeof data.verified !== 'boolean') {
    return {
      verified: false,
      problemId,
      errorCode: data.errorCode || 'PROVIDER_UNAVAILABLE',
      msg: data.msg || 'Unable to verify problem right now.',
      retryAfterSeconds: data.retryAfterSeconds || null,
    };
  }
  return data;
};
