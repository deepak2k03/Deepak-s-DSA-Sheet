import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import { apiUrl } from '../config';
import { getStoredToken } from '../utils/auth';
import {
  CODING_PLATFORMS,
  PlatformKey,
  PlatformProfiles,
  buildPlatformProfileUrl,
  normalizeStoredPlatformProfiles,
  stripPlatformUrlPrefix,
  validatePlatformUsername,
} from '../utils/platformProfiles';
import {
  CodingPlatformConnectionItem,
  CodingProfilesOverviewResponse,
  StartOwnershipChallengeResponse,
  VerificationPlatform,
  confirmOwnershipVerification,
  connectVerificationProfile,
  disconnectVerificationProfile,
  fetchCodingProfilesOverview,
  startOwnershipVerificationChallenge,
} from '../utils/codingProfilesApi';

interface CodingProfilesCardProps {
  profiles?: Partial<Record<string, unknown>> | null;
  isOwnProfile: boolean;
  onUpdated?: (nextProfiles: PlatformProfiles) => void;
  onVerificationChange?: () => void;
}

const VERIFIABLE_KEY_MAP: Partial<Record<PlatformKey, VerificationPlatform>> = {
  leetcode: 'LEETCODE',
  geeksforgeeks: 'GFG',
  codeforces: 'CODEFORCES',
};

const PlatformFallbackSvg: React.FC<{ platform: PlatformKey }> = ({ platform }) => {
  switch (platform) {
    case 'leetcode':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M16.102 17.93l-2.697 2.607c-.466.467-1.111.66-1.7 0l-5.44-5.44c-.589-.589-.589-1.544 0-2.133l5.44-5.44c.589-.589 1.544-.589 2.133 0l2.697 2.607c.489.489 1.256.444 1.689-.111l.889-1.156c.444-.578.378-1.4-.133-1.911l-3.956-3.822c-2.311-2.311-6.067-2.311-8.378 0l-6.133 6.133c-2.311 2.311-2.311 6.067 0 8.378l6.133 6.133c2.311 2.311 6.067 2.311 8.378 0l3.956-3.822c.511-.511.577-1.333.133-1.911l-.889-1.156c-.433-.556-1.2-.6-1.689-.111z"
            fill="#FFA116"
          />
          <path
            d="M11.773 14.139l6.133-6.133c.422-.422.422-1.111 0-1.533l-.889-.889c-.422-.422-1.111-.422-1.533 0l-6.133 6.133c-.422.422-.422 1.111 0 1.533l.889.889c.422.422 1.111.422 1.533 0z"
            fill="#9CA3AF"
          />
        </svg>
      );
    case 'codestudio':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M12 2C7.2 2 3.5 5.4 3.5 10.2V14c0 4.2 3.8 7.5 8.5 7.5s8.5-3.3 8.5-7.5v-3.8C20.5 5.4 16.8 2 12 2z"
            fill="#F97316"
          />
          <path d="M5.2 9.5h13.6l-1.1 3.3H6.3L5.2 9.5z" fill="#18181B" />
          <polygon points="8,10.3 10.8,11.1 8.4,12" fill="#FFFFFF" />
          <polygon points="16,10.3 13.2,11.1 15.6,12" fill="#FFFFFF" />
        </svg>
      );
    case 'geeksforgeeks':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M5.665 5.823c-.667 0-1.247.08-1.741.241-.495.161-.93.356-1.308.583l-.342-.566h-.666l-.075 4.132h.683a11.2 11.2 0 0 1 .433-1.341c.172-.445.394-.842.666-1.192a3.02 3.02 0 0 1 1-.833c.389-.21.855-.316 1.4-.316.594 0 1.124.122 1.59.366.467.24.873.597 1.217 1.075.339.461.6 1.036.783 1.724.184.69.275 1.458.275 2.308 0 .192-.006.38-.017.567H0v.608c.133.016.314.044.541.083.222.033.403.083.542.15a.748.748 0 0 1 .358.358c.067.15.1.328.1.534v.916c0 .666-.003 1.116-.008 1.35a22.14 22.14 0 0 1-.033.574 12.57 12.57 0 0 0 2.207.767 9.138 9.138 0 0 0 2.158.266c.755 0 1.483-.141 2.183-.425a5.46 5.46 0 0 0 1.832-1.208 5.815 5.815 0 0 0 1.258-1.924 6.09 6.09 0 0 0 .389-1.441h.946c.075.511.204.992.389 1.44.31.756.73 1.398 1.258 1.925a5.46 5.46 0 0 0 1.833 1.208c.7.284 1.427.425 2.182.425.705 0 1.425-.089 2.158-.266a12.57 12.57 0 0 0 2.208-.767c-.012-.15-.023-.341-.034-.575a66.751 66.751 0 0 1-.008-1.35v-.915c0-.206.033-.384.1-.534a.748.748 0 0 1 .358-.358c.14-.067.32-.117.542-.15.228-.039.408-.067.541-.083v-.608h-9.563a9.108 9.108 0 0 1-.017-.567c0-.85.091-1.618.275-2.308.183-.688.444-1.263.783-1.724.344-.478.75-.835 1.217-1.075.466-.244.996-.366 1.59-.366.545 0 1.011.106 1.4.316a3.02 3.02 0 0 1 1 .833c.272.35.494.747.666 1.192.172.445.311.915.433 1.341h.683l-.075-4.132h-.666l-.342.566c-.378-.227-.813-.422-1.308-.583-.494-.161-1.074-.241-1.741-.241-.711 0-1.361.111-1.95.333a4.897 4.897 0 0 0-1.558.975 5.09 5.09 0 0 0-1.083 1.533 5.485 5.485 0 0 0-.642 2.009h-.933c-.111-.567-.286-1.103-.525-1.608a5.42 5.42 0 0 0-1.083-1.533 4.908 4.908 0 0 0-1.558-.975c-.589-.222-1.239-.333-1.95-.333z"
            fill="#2F8D46"
          />
        </svg>
      );
    case 'interviewbit':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <polygon points="12,3 14.8,5.8 12,8.6 9.2,5.8" fill="#5BC0BE" />
          <polygon points="8.5,6.5 11.3,9.3 8.5,12.1 5.7,9.3" fill="#5BC0BE" />
          <polygon points="15.5,6.5 18.3,9.3 15.5,12.1 12.7,9.3" fill="#7AD7D5" />
          <polygon points="5,10 7.8,12.8 5,15.6 2.2,12.8" fill="#F4A261" />
          <polygon points="12,10 14.8,12.8 12,15.6 9.2,12.8" fill="#F59E0B" />
          <polygon points="19,10 21.8,12.8 19,15.6 16.2,12.8" fill="#E76F51" />
          <polygon points="8.5,13.5 11.3,16.3 8.5,19.1 5.7,16.3" fill="#F4A261" />
          <polygon points="15.5,13.5 18.3,16.3 15.5,19.1 12.7,16.3" fill="#E76F51" />
        </svg>
      );
    case 'codechef':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 3.13c4.912 0 8.87 3.958 8.87 8.87 0 4.912-3.958 8.87-8.87 8.87-4.912 0-8.87-3.958-8.87-8.87 0-4.912 3.958-8.87 8.87-8.87zm-2.03 3.652c-1.726 0-3.13 1.404-3.13 3.13v4.174c0 1.726 1.404 3.13 3.13 3.13h4.06c1.726 0 3.13-1.404 3.13-3.13v-1.043h-2.086v1.043c0 .575-.469 1.044-1.044 1.044h-4.06c-.575 0-1.044-.469-1.044-1.044V9.913c0-.575.469-1.043 1.044-1.043h4.06c.575 0 1.044.468 1.044 1.043v1.044h2.086V9.913c0-1.726-1.404-3.13-3.13-3.13z"
            fill="#5B4638"
          />
        </svg>
      );
    case 'codeforces':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <rect x="2.5" y="9" width="4.5" height="12" rx="1.2" fill="#FACC15" />
          <rect x="9.75" y="4" width="4.5" height="17" rx="1.2" fill="#2563EB" />
          <rect x="17" y="11" width="4.5" height="10" rx="1.2" fill="#EF4444" />
        </svg>
      );
    case 'hackerrank':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M12 0c1.285 0 9.75 4.886 10.392 6 .645 1.115.645 10.885 0 12S13.287 24 12 24s-9.75-4.885-10.395-6c-.641-1.115-.641-10.885 0-12C2.25 4.886 10.715 0 12 0zm2.295 6.799c-.141 0-.258.115-.258.258v3.875H9.963V6.908h.701c.141 0 .254-.115.254-.258 0-.094-.031-.174-.094-.234-.06-.06-.14-.094-.234-.094H8.448c-.094 0-.174.034-.234.094-.06.06-.094.14-.094.234 0 .143.113.258.254.258h.701v3.875H5.856V6.908h.701c.141 0 .254-.115.254-.258 0-.094-.034-.174-.094-.234-.06-.06-.14-.094-.234-.094H4.341c-.094 0-.174.034-.234.094-.06.06-.094.14-.094.234 0 .143.113.258.254.258h.701v4.385c0 .141.113.258.254.258h4.636v3.875H8.384v-.701c0-.141-.113-.254-.254-.254-.094 0-.174.031-.234.094-.06.06-.094.14-.094.234v1.516c0 .094.034.174.094.234.06.06.14.094.234.094.141 0 .254-.113.254-.254v-.701h1.761v3.875H8.384v-.701c0-.141-.113-.254-.254-.254-.094 0-.174.031-.234.094-.06.06-.094.14-.094.234v1.516c0 .094.034.174.094.234.06.06.14.094.234.094.141 0 .254-.113.254-.254v-.701h4.636c.141 0 .254-.117.254-.258v-3.875h-4.381v-3.875h4.381V6.799z"
            fill="#00B75E"
          />
        </svg>
      );
    case 'hackerearth':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="#2C3454" />
          <path d="M7.5 6.8h2.2v4.3h4.6V6.8h2.2v10.4h-2.2v-4.2H9.7v4.2H7.5V6.8z" fill="#FFFFFF" />
        </svg>
      );
    case 'atcoder':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <circle cx="12" cy="11.5" r="8" fill="none" stroke="#18181B" strokeWidth="2.2" />
          <path
            d="M9.5 14.5L12 7.5l2.5 7M10.2 12.6h3.6"
            stroke="#18181B"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case 'algomaster':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
          <path
            d="M12 3.2L4.2 19.5h3.3l1.7-3.8h5.6l1.7 3.8h3.3L12 3.2zm-1.6 9.7L12 9.2l1.6 3.7h-3.2z"
            fill="#0EA5E9"
          />
        </svg>
      );
  }
};

const PLATFORM_DOMAIN_MAP = new Map(
  CODING_PLATFORMS.map((platform) => [platform.key, platform.faviconDomain])
);

const PlatformLogo: React.FC<{ platform: PlatformKey; name: string }> = ({ platform, name }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const domain = PLATFORM_DOMAIN_MAP.get(platform);
  const iconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
    : null;

  return (
    <span className="w-6 h-6 rounded-md bg-white border border-black/10 dark:border-white/15 p-0.5 inline-flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
      {iconUrl && !imgFailed ? (
        <img
          src={iconUrl}
          alt=""
          aria-hidden="true"
          title={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain rounded-[3px]"
        />
      ) : (
        <PlatformFallbackSvg platform={platform} />
      )}
    </span>
  );
};

const ownershipBadgeConfig: Record<string, { label: string; cls: string }> = {
  VERIFIED: {
    label: 'Ownership Verified',
    cls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  },
  PENDING: {
    label: 'Bio Check Pending',
    cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30',
  },
  MANUAL_REVIEW: {
    label: 'Manual Review Queued',
    cls: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/30',
  },
  REVOKED: {
    label: 'Revoked',
    cls: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30',
  },
  UNVERIFIED: {
    label: 'Unverified',
    cls: 'text-[var(--text-muted)] bg-[var(--bg-surface-muted)] border-[var(--border-default)]',
  },
};

export const CodingProfilesCard: React.FC<CodingProfilesCardProps> = ({
  profiles,
  isOwnProfile,
  onUpdated,
  onVerificationChange,
}) => {
  const savedProfiles = useMemo(
    () => normalizeStoredPlatformProfiles(profiles),
    [profiles]
  );

  const [drafts, setDrafts] = useState<PlatformProfiles>(savedProfiles);
  const [savingKey, setSavingKey] = useState<PlatformKey | null>(null);
  const [rowError, setRowError] = useState<Partial<Record<PlatformKey, string>>>({});
  const [rowNotice, setRowNotice] = useState<Partial<Record<PlatformKey, string>>>({});
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Ownership state for LeetCode & GeeksforGeeks (no submission sync buttons)
  const [overview, setOverview] = useState<CodingProfilesOverviewResponse | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<StartOwnershipChallengeResponse | null>(null);
  const [verifyingPlatform, setVerifyingPlatform] = useState<VerificationPlatform | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const loadVerificationOverview = useCallback(async () => {
    if (!isOwnProfile || !getStoredToken()) return;
    try {
      const data = await fetchCodingProfilesOverview();
      setOverview(data);
    } catch {
      // Keep card functional even if verification overview fails to fetch
    }
  }, [isOwnProfile]);

  useEffect(() => {
    setDrafts(savedProfiles);
  }, [savedProfiles]);

  useEffect(() => {
    loadVerificationOverview();
  }, [loadVerificationOverview]);

  const connectionsByPlatform = useMemo(() => {
    const map = new Map<VerificationPlatform, CodingPlatformConnectionItem>();
    for (const c of overview?.connections || []) {
      map.set(c.platform, c);
    }
    return map;
  }, [overview]);

  const linkedPlatforms = useMemo(
    () =>
      CODING_PLATFORMS.filter((platform) => Boolean((savedProfiles[platform.key] || '').trim())),
    [savedProfiles]
  );

  const persistHandle = async (platformKey: PlatformKey, username: string) => {
    const token = getStoredToken();
    if (!token) {
      setStatusBanner({ type: 'error', msg: 'Please log in again to update your coding profiles.' });
      return;
    }

    setSavingKey(platformKey);
    setRowError((prev) => ({ ...prev, [platformKey]: undefined }));
    setRowNotice((prev) => ({ ...prev, [platformKey]: undefined }));
    setStatusBanner(null);

    try {
      const verifiablePlatform = VERIFIABLE_KEY_MAP[platformKey];

      if (verifiablePlatform && username) {
        try {
          await connectVerificationProfile(verifiablePlatform, username);
        } catch (connErr: any) {
          setRowError((prev) => ({
            ...prev,
            [platformKey]: connErr?.message || 'Unable to connect coding profile.',
          }));
          return;
        }
      }

      let response: Response;
      try {
        response = await fetch(apiUrl('/api/auth/platform-profiles'), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-auth-token': token,
          },
          body: JSON.stringify({ platform: platformKey, username }),
        });
      } catch {
        setRowError((prev) => ({
          ...prev,
          [platformKey]: 'Network error while saving coding profile.',
        }));
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setRowError((prev) => ({
          ...prev,
          [platformKey]: data.msg || 'Failed to update coding profile',
        }));
        return;
      }

      const nextProfiles = normalizeStoredPlatformProfiles(
        data.platformProfiles || data.user?.platformProfiles
      );
      setDrafts(nextProfiles);
      onUpdated?.(nextProfiles);
      await loadVerificationOverview();
      onVerificationChange?.();

      const msg =
        username === ''
          ? 'Platform username removed.'
          : verifiablePlatform
            ? 'Handle connected. Verify ownership to enable individual problem verification.'
            : 'Coding profile saved.';
      setRowNotice((prev) => ({ ...prev, [platformKey]: msg }));
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSingle = async (platformKey: PlatformKey) => {
    const check = validatePlatformUsername(platformKey, drafts[platformKey] || '');
    if (!check.valid) {
      setRowError((prev) => ({ ...prev, [platformKey]: check.msg }));
      return;
    }

    await persistHandle(platformKey, check.handle);
  };

  const handleDisconnectOrDelete = async (platformKey: PlatformKey) => {
    const verifiablePlatform = VERIFIABLE_KEY_MAP[platformKey];
    const activeConn = verifiablePlatform ? connectionsByPlatform.get(verifiablePlatform) : undefined;
    const savedVal = (savedProfiles[platformKey] || '').trim();

    if (activeConn) {
      setSavingKey(platformKey);
      setRowError((prev) => ({ ...prev, [platformKey]: undefined }));
      setRowNotice((prev) => ({ ...prev, [platformKey]: undefined }));
      try {
        await disconnectVerificationProfile(activeConn.id);
        setDrafts((prev) => ({ ...prev, [platformKey]: '' }));
        if (activeChallenge?.platform === verifiablePlatform) {
          setActiveChallenge(null);
        }
        onUpdated?.({ ...savedProfiles, [platformKey]: '' });
        await loadVerificationOverview();
        onVerificationChange?.();
        setRowNotice((prev) => ({
          ...prev,
          [platformKey]: `${verifiablePlatform} disconnected cleanly.`,
        }));
      } catch (err: any) {
        setRowError((prev) => ({
          ...prev,
          [platformKey]: err?.message || 'Failed to disconnect account.',
        }));
      } finally {
        setSavingKey(null);
      }
      return;
    }

    setDrafts((prev) => ({ ...prev, [platformKey]: '' }));
    setRowError((prev) => ({ ...prev, [platformKey]: undefined }));
    if (!savedVal) return;
    await persistHandle(platformKey, '');
  };

  const handleStartOwnership = async (platformKey: PlatformKey) => {
    const platform = VERIFIABLE_KEY_MAP[platformKey];
    if (!platform) return;

    const handle = (drafts[platformKey] || savedProfiles[platformKey] || '').trim();
    if (!handle) {
      setRowError((prev) => ({ ...prev, [platformKey]: 'Save a username first.' }));
      return;
    }

    setVerifyingPlatform(platform);
    setRowError((prev) => ({ ...prev, [platformKey]: undefined }));
    setRowNotice((prev) => ({ ...prev, [platformKey]: undefined }));
    try {
      const challenge = await startOwnershipVerificationChallenge(platform, handle);
      setActiveChallenge(challenge);
      await loadVerificationOverview();
    } catch (err: any) {
      setRowError((prev) => ({
        ...prev,
        [platformKey]: err?.message || 'Could not start ownership verification.',
      }));
    } finally {
      setVerifyingPlatform(null);
    }
  };

  const handleConfirmOwnership = async (platformKey: PlatformKey) => {
    const platform = VERIFIABLE_KEY_MAP[platformKey];
    if (!platform) return;

    setVerifyingPlatform(platform);
    setRowError((prev) => ({ ...prev, [platformKey]: undefined }));
    setRowNotice((prev) => ({ ...prev, [platformKey]: undefined }));
    try {
      const res = await confirmOwnershipVerification(platform);
      await loadVerificationOverview();
      if (res.verified) {
        setActiveChallenge(null);
        setRowNotice((prev) => ({ ...prev, [platformKey]: res.msg }));
        onVerificationChange?.();
      } else if (res.ownershipStatus === 'MANUAL_REVIEW') {
        setActiveChallenge(null);
        setRowNotice((prev) => ({ ...prev, [platformKey]: res.msg }));
      } else {
        setRowError((prev) => ({ ...prev, [platformKey]: res.msg }));
      }
    } catch (err: any) {
      setRowError((prev) => ({
        ...prev,
        [platformKey]: err?.message || 'Ownership check failed.',
      }));
    } finally {
      setVerifyingPlatform(null);
    }
  };

  if (!isOwnProfile) {
    return (
      <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] mb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Coding Profiles</h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              External competitive programming and practice handles
            </p>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {linkedPlatforms.length} / {CODING_PLATFORMS.length} linked
          </span>
        </div>

        {linkedPlatforms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-default)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
            No coding platform usernames linked yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {linkedPlatforms.map((platform) => {
              const handle = savedProfiles[platform.key];
              const profileUrl = buildPlatformProfileUrl(platform.key, handle);
              return (
                <a
                  key={platform.key}
                  href={profileUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-3.5 py-2.5 hover:border-[var(--accent)]/60 transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlatformLogo platform={platform.key} name={platform.name} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)]">
                        {platform.name}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">{handle}</div>
                    </div>
                  </div>
                  <ExternalLink
                    size={13}
                    className="shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent)] transition-colors"
                  />
                </a>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <span>Connected Coding Profiles</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
              {linkedPlatforms.length}/{CODING_PLATFORMS.length} linked
            </span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Verify ownership of LeetCode, GeeksforGeeks, and Codeforces here. Each verifiable problem is checked individually from its topic page (submissions must be accepted within the last {overview?.submissionMaxAgeHours ?? 24} hours).
          </p>
        </div>

        {statusBanner && (
          <span
            className={`text-xs px-2.5 py-1 rounded-md border ${
              statusBanner.type === 'success'
                ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                : 'text-red-500 border-red-500/30 bg-red-500/10'
            }`}
          >
            {statusBanner.msg}
          </span>
        )}
      </div>

      <div className="space-y-3.5">
        {CODING_PLATFORMS.map((platform) => {
          const draftValue = drafts[platform.key] || '';
          const savedValue = savedProfiles[platform.key] || '';
          const isDirty = draftValue.trim() !== savedValue.trim();
          const hasSavedValue = savedValue.trim().length > 0;
          const isSavingThis = savingKey === platform.key;
          const profileUrl = buildPlatformProfileUrl(
            platform.key,
            draftValue.trim() || savedValue.trim()
          );
          const errorMsg = rowError[platform.key];
          const noticeMsg = rowNotice[platform.key];

          const verifiablePlatform = VERIFIABLE_KEY_MAP[platform.key];
          const connection = verifiablePlatform
            ? connectionsByPlatform.get(verifiablePlatform)
            : undefined;
          const ownershipStatus = connection?.ownershipStatus || (hasSavedValue ? 'UNVERIFIED' : undefined);
          const badge = ownershipStatus ? ownershipBadgeConfig[ownershipStatus] : null;
          const providerEnabled = verifiablePlatform
            ? Boolean(overview?.providers?.[verifiablePlatform])
            : true;
          const isChallengeOpen =
            verifiablePlatform && activeChallenge?.platform === verifiablePlatform;

          return (
            <div
              key={platform.key}
              className={`rounded-xl border p-3 sm:p-3.5 transition-colors ${
                verifiablePlatform
                  ? 'border-[var(--border-default)] bg-[var(--bg-base)]/40'
                  : 'border-transparent p-0 sm:p-0'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
                <div className="flex items-center gap-2.5 sm:w-48 shrink-0">
                  <PlatformLogo platform={platform.key} name={platform.name} />
                  {profileUrl ? (
                    <a
                      href={profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                      title={`Open ${platform.name} profile`}
                    >
                      <span>{platform.name}</span>
                      <ChevronRight size={14} className="text-[var(--text-muted)]" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--text-primary)]">
                      <span>{platform.name}</span>
                      <ChevronRight size={14} className="text-[var(--text-muted)] opacity-50" />
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div
                    className={`flex-1 min-w-0 flex items-center rounded-lg border bg-[var(--bg-base)] px-3 py-2 text-xs sm:text-[13px] transition-colors ${
                      errorMsg
                        ? 'border-red-500/70'
                        : 'border-[var(--border-default)] focus-within:border-[var(--border-strong)]'
                    }`}
                  >
                    <span className="text-[var(--text-muted)] select-none whitespace-nowrap shrink-0 max-w-[52%] truncate sm:max-w-none">
                      {platform.prefix}
                    </span>
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => {
                        const cleaned = stripPlatformUrlPrefix(platform.key, e.target.value);
                        setDrafts((prev) => ({ ...prev, [platform.key]: cleaned }));
                        setRowError((prev) => ({ ...prev, [platform.key]: undefined }));
                        setRowNotice((prev) => ({ ...prev, [platform.key]: undefined }));
                        setStatusBanner(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveSingle(platform.key);
                        }
                      }}
                      placeholder="username"
                      maxLength={128}
                      aria-label={`${platform.name} username`}
                      className="min-w-[70px] flex-1 bg-transparent pl-1 text-[var(--text-primary)] font-medium placeholder:text-[var(--text-muted)]/50 border-0 outline-none shadow-none focus:!outline-none focus:!shadow-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-0 focus-visible:ring-0"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveSingle(platform.key)}
                    disabled={isSavingThis || (!isDirty && !hasSavedValue && !draftValue.trim())}
                    title={
                      isDirty
                        ? `Save ${platform.name} username`
                        : hasSavedValue
                          ? `${platform.name} username saved`
                          : `Enter ${platform.name} username to save`
                    }
                    aria-label={isDirty ? `Save ${platform.name} username` : `${platform.name} status`}
                    className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors ${
                      isDirty
                        ? 'bg-emerald-500/15 border border-emerald-500/50 text-emerald-500 hover:bg-emerald-500/25'
                        : hasSavedValue
                          ? 'text-emerald-500 hover:bg-emerald-500/10'
                          : 'border border-[var(--border-default)] text-[var(--text-muted)]/40 cursor-not-allowed'
                    }`}
                  >
                    {isSavingThis ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : hasSavedValue && !isDirty ? (
                      <CheckCircle2 size={19} className="fill-emerald-500 text-white dark:text-[var(--bg-surface)]" />
                    ) : (
                      <Check size={16} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDisconnectOrDelete(platform.key)}
                    disabled={isSavingThis || (!hasSavedValue && !draftValue.trim() && !connection)}
                    title={connection ? `Disconnect ${platform.name}` : `Remove ${platform.name} username`}
                    aria-label={connection ? `Disconnect ${platform.name}` : `Remove ${platform.name} username`}
                    className={`w-8 h-8 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] inline-flex items-center justify-center shrink-0 transition-colors ${
                      hasSavedValue || draftValue.trim() || connection
                        ? 'text-blue-500 hover:border-red-500/50 hover:text-red-500'
                        : 'text-[var(--text-muted)]/35 cursor-not-allowed'
                    }`}
                  >
                    {connection ? <Unlink size={14} /> : <Trash2 size={15} />}
                  </button>
                </div>
              </div>

              {/* Ownership Status Bar (no bulk sync buttons) */}
              {verifiablePlatform && (hasSavedValue || connection) && (
                <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 sm:pl-52">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {badge && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium ${badge.cls}`}
                      >
                        {ownershipStatus === 'VERIFIED' ? (
                          <ShieldCheck size={12} />
                        ) : (
                          <ShieldAlert size={12} />
                        )}
                        {badge.label}
                      </span>
                    )}

                    {!providerEnabled && ownershipStatus !== 'VERIFIED' && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                        <AlertCircle size={12} />
                        Automated ownership check disabled (admin review fallback)
                      </span>
                    )}
                  </div>

                  {ownershipStatus !== 'VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => handleStartOwnership(platform.key)}
                      disabled={verifyingPlatform === verifiablePlatform || isDirty}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 disabled:opacity-50 transition-colors"
                    >
                      {verifyingPlatform === verifiablePlatform ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <ShieldCheck size={12} />
                      )}
                      <span>
                        {ownershipStatus === 'MANUAL_REVIEW'
                          ? verifiablePlatform === 'CODEFORCES'
                            ? 'Re-try Profile Check'
                            : 'Re-try Bio Check'
                          : 'Verify Ownership'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Ownership Bio Challenge Instructions Box */}
              {isChallengeOpen && activeChallenge && (
                <div className="mt-2.5 sm:ml-52 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Verify {platform.name} Account Ownership
                  </p>
                  <p className="text-[var(--text-secondary)]">{activeChallenge.instructions}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-default)] px-2.5 py-1 font-mono font-bold text-amber-600 dark:text-amber-400">
                      {activeChallenge.verificationToken}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeChallenge.verificationToken);
                        setCopiedToken(true);
                        setTimeout(() => setCopiedToken(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Copy size={12} />
                      <span>{copiedToken ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmOwnership(platform.key)}
                      disabled={verifyingPlatform === verifiablePlatform}
                      className="button-primary !px-3 !py-1 text-xs"
                    >
                      {verifyingPlatform === verifiablePlatform
                        ? 'Checking...'
                        : verifiablePlatform === 'CODEFORCES'
                          ? 'Check & Verify'
                          : 'Check Bio & Verify'}
                    </button>
                  </div>
                </div>
              )}

              {noticeMsg && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 sm:pl-52">
                  {noticeMsg}
                </p>
              )}
              {errorMsg && <p className="text-xs text-red-500 mt-1.5 sm:pl-52">{errorMsg}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
};
