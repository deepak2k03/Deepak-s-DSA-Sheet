import { CODING_PLATFORMS, type PlatformKey } from './platformProfiles.ts';

export type ProfileVerificationPlatform = 'LEETCODE' | 'GFG' | 'CODEFORCES';

export type OwnershipPresentationState =
  | 'NOT_LINKED'
  | 'LINKED'
  | 'VERIFIED'
  | 'PENDING'
  | 'MANUAL_REVIEW'
  | 'REVOKED';

export interface PlatformConnectionLike {
  id: string;
  platform: ProfileVerificationPlatform;
  username: string;
  ownershipStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'MANUAL_REVIEW' | 'REVOKED';
  ownershipVerifiedAt?: string | null;
  connectionStatus: 'ACTIVE' | 'DISCONNECTED' | 'SUSPENDED';
}

export interface PendingChallengeLike {
  id: string;
  platform: ProfileVerificationPlatform;
  tokenHint?: string;
  expiresAt: string;
  status: string;
}

export const VERIFIABLE_PROFILE_KEY_MAP: Partial<Record<PlatformKey, ProfileVerificationPlatform>> = {
  leetcode: 'LEETCODE',
  geeksforgeeks: 'GFG',
  codeforces: 'CODEFORCES',
};

export const supportsOwnershipVerification = (platformKey: PlatformKey): boolean =>
  Boolean(VERIFIABLE_PROFILE_KEY_MAP[platformKey]);

export const countLinkedCodingProfiles = (
  profiles?: Partial<Record<string, unknown>> | null
): { linked: number; total: number } => {
  const total = CODING_PLATFORMS.length;
  if (!profiles || typeof profiles !== 'object') {
    return { linked: 0, total };
  }
  let linked = 0;
  for (const platform of CODING_PLATFORMS) {
    const val = profiles[platform.key];
    if (typeof val === 'string' && val.trim().length > 0) {
      linked += 1;
    }
  }
  return { linked, total };
};

export const resolvePlatformOwnershipPresentation = ({
  platformKey,
  savedUsername,
  connection,
  pendingChallenge,
  nowMs = Date.now(),
}: {
  platformKey: PlatformKey;
  savedUsername?: string | null;
  connection?: PlatformConnectionLike | null;
  pendingChallenge?: PendingChallengeLike | null;
  nowMs?: number;
}): {
  state: OwnershipPresentationState;
  label: string;
  isVerifiable: boolean;
  canStartOrContinueVerify: boolean;
  canEditDirectly: boolean;
} => {
  const trimmedHandle = (savedUsername || connection?.username || '').trim();
  const isVerifiable = supportsOwnershipVerification(platformKey);

  if (!trimmedHandle) {
    return {
      state: 'NOT_LINKED',
      label: 'Not linked',
      isVerifiable,
      canStartOrContinueVerify: false,
      canEditDirectly: true,
    };
  }

  if (!isVerifiable) {
    return {
      state: 'LINKED',
      label: 'Linked',
      isVerifiable: false,
      canStartOrContinueVerify: false,
      canEditDirectly: true,
    };
  }

  if (connection?.ownershipStatus === 'VERIFIED') {
    return {
      state: 'VERIFIED',
      label: 'Verified',
      isVerifiable: true,
      canStartOrContinueVerify: false,
      canEditDirectly: false,
    };
  }

  if (connection?.ownershipStatus === 'MANUAL_REVIEW') {
    return {
      state: 'MANUAL_REVIEW',
      label: 'Manual review',
      isVerifiable: true,
      canStartOrContinueVerify: true,
      canEditDirectly: true,
    };
  }

  if (connection?.ownershipStatus === 'REVOKED') {
    return {
      state: 'REVOKED',
      label: 'Verification expired',
      isVerifiable: true,
      canStartOrContinueVerify: true,
      canEditDirectly: true,
    };
  }

  const hasValidPendingChallenge = Boolean(
    pendingChallenge &&
      pendingChallenge.status === 'PENDING' &&
      new Date(pendingChallenge.expiresAt).getTime() > nowMs
  );

  if (connection?.ownershipStatus === 'PENDING' || hasValidPendingChallenge) {
    return {
      state: 'PENDING',
      label: 'Pending',
      isVerifiable: true,
      canStartOrContinueVerify: true,
      canEditDirectly: true,
    };
  }

  return {
    state: 'LINKED',
    label: 'Linked',
    isVerifiable: true,
    canStartOrContinueVerify: true,
    canEditDirectly: true,
  };
};
