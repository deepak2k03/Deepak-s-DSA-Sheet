import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Info, Plus, ShieldCheck } from 'lucide-react';
import { apiUrl } from '../../../config';
import { getStoredToken } from '../../../utils/auth';
import {
  CODING_PLATFORMS,
  buildPlatformProfileUrl,
  normalizeStoredPlatformProfiles,
  type PlatformDefinition,
  type PlatformKey,
  type PlatformProfiles,
} from '../../../utils/platformProfiles';
import {
  VERIFIABLE_PROFILE_KEY_MAP,
  resolvePlatformOwnershipPresentation,
} from '../../../utils/profileDisplayStatus';
import {
  connectVerificationProfile,
  disconnectVerificationProfile,
  fetchCodingProfilesOverview,
  type CodingPlatformConnectionItem,
  type CodingProfilesOverviewResponse,
  type PendingChallengeItem,
  type VerificationPlatform,
} from '../../../utils/codingProfilesApi';
import { useToast } from '../../../contexts/ToastContext';
import { PlatformLogo } from '../shared/PlatformLogo';
import { ProfileEmptyState, ProfileErrorState } from '../shared/ProfileEmptyState';
import { ProfileTableSkeleton } from '../shared/ProfileSkeleton';
import { ConnectProfileModal } from './ConnectProfileModal';
import { DisconnectProfileDialog } from './DisconnectProfileDialog';
import { ManageProfileMenu } from './ManageProfileMenu';
import { OwnershipStatus } from './OwnershipStatus';
import { OwnershipVerificationModal } from './OwnershipVerificationModal';
import { PlatformSelectorModal } from './PlatformSelectorModal';
import { VerificationPolicyModal } from './VerificationPolicyModal';

interface CodingProfilesTabProps {
  profiles?: Partial<Record<string, unknown>> | null;
  isOwnProfile: boolean;
  onProfilesUpdated: (nextProfiles: PlatformProfiles) => void;
  onVerificationStateChanged: () => Promise<void> | void;
}

const getPlatformDisplayName = (platform: PlatformDefinition): string =>
  platform.key === 'codestudio' ? 'Code360' : platform.name;

/**
 * Clean table-based Coding Profiles manager separating account linking,
 * ownership verification, and solve verification cleanly.
 */
export const CodingProfilesTab: React.FC<CodingProfilesTabProps> = ({
  profiles,
  isOwnProfile,
  onProfilesUpdated,
  onVerificationStateChanged,
}) => {
  const toast = useToast();
  const savedProfiles = useMemo(() => normalizeStoredPlatformProfiles(profiles), [profiles]);

  const [overview, setOverview] = useState<CodingProfilesOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(isOwnProfile);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);

  const [selectorOpen, setSelectorOpen] = useState(false);
  const [connectTarget, setConnectTarget] = useState<{
    platform: PlatformDefinition;
    isEditing: boolean;
  } | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<{
    platform: PlatformDefinition;
    verifiablePlatform: VerificationPlatform;
    username: string;
  } | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<{
    platform: PlatformDefinition;
    username: string;
    connection?: CodingPlatformConnectionItem;
  } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isOwnProfile || !getStoredToken()) {
      setOverviewLoading(false);
      return;
    }
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await fetchCodingProfilesOverview();
      setOverview(data);
    } catch (err: any) {
      setOverviewError(err?.message || 'Unable to load coding profile ownership details.');
    } finally {
      setOverviewLoading(false);
    }
  }, [isOwnProfile]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const connectionsByPlatform = useMemo(() => {
    const map = new Map<VerificationPlatform, CodingPlatformConnectionItem>();
    for (const conn of overview?.connections || []) {
      map.set(conn.platform, conn);
    }
    return map;
  }, [overview]);

  const challengesByPlatform = useMemo(() => {
    const map = new Map<VerificationPlatform, PendingChallengeItem>();
    for (const ch of overview?.pendingChallenges || []) {
      map.set(ch.platform, ch);
    }
    return map;
  }, [overview]);

  const unlinkedPlatforms = useMemo(
    () => CODING_PLATFORMS.filter((p) => !(savedProfiles[p.key] || '').trim()),
    [savedProfiles]
  );

  const publicLinkedPlatforms = useMemo(
    () => CODING_PLATFORMS.filter((p) => Boolean((savedProfiles[p.key] || '').trim())),
    [savedProfiles]
  );

  const handleConnectSubmit = async (
    platform: PlatformDefinition,
    handle: string
  ): Promise<{ ok: boolean; msg?: string }> => {
    const token = getStoredToken();
    if (!token) {
      return { ok: false, msg: 'Please sign in again to connect coding profiles.' };
    }

    const verifiablePlatform = VERIFIABLE_PROFILE_KEY_MAP[platform.key];
    if (verifiablePlatform) {
      try {
        await connectVerificationProfile(verifiablePlatform, handle);
      } catch (err: any) {
        return { ok: false, msg: err?.message || 'Unable to connect coding profile.' };
      }
    }

    try {
      const response = await fetch(apiUrl('/api/auth/platform-profiles'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token,
        },
        body: JSON.stringify({ platform: platform.key, username: handle }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return { ok: false, msg: data.msg || 'Failed to save coding profile.' };
      }

      const nextProfiles = normalizeStoredPlatformProfiles(
        data.platformProfiles || data.user?.platformProfiles
      );
      onProfilesUpdated(nextProfiles);
      await loadOverview();
      await onVerificationStateChanged();
      toast.success(`${getPlatformDisplayName(platform)} handle saved.`);
      return { ok: true };
    } catch {
      return { ok: false, msg: 'Network error while saving coding profile.' };
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || disconnecting) return;
    const { platform, connection } = disconnectTarget;
    const token = getStoredToken();
    if (!token) {
      toast.error('Please sign in again to modify profiles.');
      return;
    }

    setDisconnecting(true);
    try {
      if (connection) {
        await disconnectVerificationProfile(connection.id);
      } else {
        const res = await fetch(apiUrl('/api/auth/platform-profiles'), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-auth-token': token,
          },
          body: JSON.stringify({ platform: platform.key, username: '' }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.msg || 'Unable to remove profile.');
      }

      onProfilesUpdated({ ...savedProfiles, [platform.key]: '' });
      setDisconnectTarget(null);
      await loadOverview();
      await onVerificationStateChanged();
      toast.success(`${getPlatformDisplayName(platform)} disconnected cleanly.`);
    } catch (err: any) {
      toast.error(err?.message || 'Unable to disconnect coding profile.');
    } finally {
      setDisconnecting(false);
    }
  };

  const rowsToDisplay = isOwnProfile ? CODING_PLATFORMS : publicLinkedPlatforms;

  return (
    <div className="profile-tab-panel">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 lg:gap-4 mb-5">
        <h2 className="text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-[var(--prof-text-primary)] shrink-0">
          Coding profiles
        </h2>

        <div
          className={`flex flex-wrap items-center gap-2 text-[13.5px] sm:text-[14px] text-[var(--prof-text-muted)] ${
            isOwnProfile ? 'lg:flex-1 lg:justify-center lg:text-center' : 'lg:flex-1 lg:justify-start'
          }`}
        >
          <span>
            {isOwnProfile
              ? 'Verify account ownership here. Verify individual solves on the topic page.'
              : 'Linked competitive programming and practice handles.'}
          </span>
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setPolicyOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={policyOpen}
              aria-label="Open verification eligibility policy"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-mint)] transition-colors shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="underline underline-offset-2">Policy</span>
            </button>
          )}
        </div>

        {isOwnProfile && (
          <div className="shrink-0">
            {unlinkedPlatforms.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectorOpen(true)}
                className="inline-flex items-center gap-2 h-[40px] px-4 rounded-[10px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] hover:bg-[var(--prof-row-hover)] transition-colors"
              >
                <Plus className="w-4 h-4 text-[var(--prof-text-secondary)]" aria-hidden="true" />
                <span>Add profile</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-[9px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] text-[12.5px] font-medium text-[var(--prof-mint)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>All profiles connected</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Body */}
      {isOwnProfile && overviewLoading && !overview ? (
        <ProfileTableSkeleton rows={6} />
      ) : isOwnProfile && overviewError && !overview ? (
        <ProfileErrorState message={overviewError} onRetry={() => void loadOverview()} />
      ) : !isOwnProfile && rowsToDisplay.length === 0 ? (
        <ProfileEmptyState
          icon={<ShieldCheck className="w-5 h-5" />}
          title="No coding profiles linked yet"
          description="This learner has not connected any public coding platform handles."
        />
      ) : (
        <section
          aria-label="Coding profiles list"
          className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden"
        >
          {/* Desktop Card-Contained Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse table-fixed min-w-[640px]">
              <thead>
                <tr className="border-b border-[var(--prof-divider)] bg-[var(--prof-row-hover)] text-left text-[12.5px] font-semibold text-[var(--prof-text-secondary)]">
                  <th scope="col" className="w-[30%] py-3 pl-5 pr-4">
                    Platform
                  </th>
                  <th scope="col" className="w-[30%] py-3 px-3">
                    Username
                  </th>
                  <th
                    scope="col"
                    className={`w-[24%] py-3 ${isOwnProfile ? 'px-3' : 'pl-3 pr-5'}`}
                  >
                    Ownership
                  </th>
                  {isOwnProfile && (
                    <th scope="col" className="w-[16%] py-3 pl-3 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--prof-divider)]">
                {rowsToDisplay.map((platform) => {
                  const displayName = getPlatformDisplayName(platform);
                  const savedHandle = (savedProfiles[platform.key] || '').trim();
                  const verifiablePlatform = VERIFIABLE_PROFILE_KEY_MAP[platform.key];
                  const conn = verifiablePlatform
                    ? connectionsByPlatform.get(verifiablePlatform)
                    : undefined;
                  const pendingCh = verifiablePlatform
                    ? challengesByPlatform.get(verifiablePlatform)
                    : undefined;

                  const presentation = isOwnProfile
                    ? resolvePlatformOwnershipPresentation({
                        platformKey: platform.key,
                        savedUsername: savedHandle,
                        connection: conn,
                        pendingChallenge: pendingCh,
                      })
                    : {
                        state: 'LINKED' as const,
                        label: 'Linked',
                        isVerifiable: false,
                        canStartOrContinueVerify: false,
                        canEditDirectly: false,
                      };

                  const activeHandle = (savedHandle || conn?.username || '').trim();
                  const profileUrl = activeHandle
                    ? buildPlatformProfileUrl(platform.key, activeHandle)
                    : null;

                  return (
                    <tr
                      key={platform.key}
                      className="hover:bg-[var(--prof-row-hover)] transition-colors duration-150"
                    >
                      <td className="py-3.5 pl-5 pr-4 align-middle">
                        <div className="inline-flex items-center gap-3.5 min-w-0">
                          <PlatformLogo platformKey={platform.key} size={24} />
                          <span className="text-[15px] font-semibold text-[var(--prof-text-primary)] truncate">
                            {displayName}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-middle">
                        {activeHandle ? (
                          profileUrl ? (
                            <a
                              href={profileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[14.5px] font-medium text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors truncate max-w-full"
                            >
                              <span className="truncate">{activeHandle}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--prof-text-muted)] shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[14.5px] font-medium text-[var(--prof-text-primary)]">
                              {activeHandle}
                            </span>
                          )
                        ) : (
                          <span className="text-[14.5px] text-[var(--prof-text-muted)]">—</span>
                        )}
                      </td>

                      <td className={`py-3.5 ${isOwnProfile ? 'px-3' : 'pl-3 pr-5'} align-middle`}>
                        <OwnershipStatus state={presentation.state} label={presentation.label} />
                      </td>

                      {isOwnProfile && (
                        <td className="py-3.5 pl-3 pr-5 align-middle text-right">
                          {activeHandle ? (
                            <ManageProfileMenu
                              platformName={displayName}
                              profileUrl={profileUrl}
                              canStartOrContinueVerify={presentation.canStartOrContinueVerify}
                              isPendingChallenge={presentation.state === 'PENDING'}
                              canEditDirectly={presentation.canEditDirectly}
                              onEdit={() =>
                                setConnectTarget({ platform, isEditing: true })
                              }
                              onVerify={() => {
                                if (!verifiablePlatform) return;
                                setVerifyTarget({
                                  platform,
                                  verifiablePlatform,
                                  username: activeHandle,
                                });
                              }}
                              onDisconnect={() =>
                                setDisconnectTarget({
                                  platform,
                                  username: activeHandle,
                                  connection: conn,
                                })
                              }
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConnectTarget({ platform, isEditing: false })
                              }
                              className="inline-flex items-center gap-1.5 h-[32px] px-2.5 rounded-[8px] text-[14px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-mint)] hover:bg-[var(--prof-row-hover)] transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Connect</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive List */}
          <div className="md:hidden divide-y divide-[var(--prof-divider)]">
            {rowsToDisplay.map((platform) => {
              const displayName = getPlatformDisplayName(platform);
              const savedHandle = (savedProfiles[platform.key] || '').trim();
              const verifiablePlatform = VERIFIABLE_PROFILE_KEY_MAP[platform.key];
              const conn = verifiablePlatform
                ? connectionsByPlatform.get(verifiablePlatform)
                : undefined;
              const pendingCh = verifiablePlatform
                ? challengesByPlatform.get(verifiablePlatform)
                : undefined;

              const presentation = isOwnProfile
                ? resolvePlatformOwnershipPresentation({
                    platformKey: platform.key,
                    savedUsername: savedHandle,
                    connection: conn,
                    pendingChallenge: pendingCh,
                  })
                : {
                    state: 'LINKED' as const,
                    label: 'Linked',
                    isVerifiable: false,
                    canStartOrContinueVerify: false,
                    canEditDirectly: false,
                  };

              const activeHandle = (savedHandle || conn?.username || '').trim();
              const profileUrl = activeHandle
                ? buildPlatformProfileUrl(platform.key, activeHandle)
                : null;

              return (
                <div
                  key={platform.key}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--prof-row-hover)] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5">
                      <PlatformLogo platformKey={platform.key} size={22} />
                      <span className="text-[15px] font-semibold text-[var(--prof-text-primary)]">
                        {displayName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-8 text-[13px]">
                      {activeHandle && profileUrl ? (
                        <a
                          href={profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--prof-text-secondary)] hover:text-[var(--prof-mint)]"
                        >
                          <span>{activeHandle}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[var(--prof-text-muted)]">Not connected</span>
                      )}
                      <OwnershipStatus state={presentation.state} label={presentation.label} />
                    </div>
                  </div>

                  {isOwnProfile && (
                    <div className="shrink-0">
                      {activeHandle ? (
                        <ManageProfileMenu
                          platformName={displayName}
                          profileUrl={profileUrl}
                          canStartOrContinueVerify={presentation.canStartOrContinueVerify}
                          isPendingChallenge={presentation.state === 'PENDING'}
                          canEditDirectly={presentation.canEditDirectly}
                          onEdit={() => setConnectTarget({ platform, isEditing: true })}
                          onVerify={() => {
                            if (!verifiablePlatform) return;
                            setVerifyTarget({
                              platform,
                              verifiablePlatform,
                              username: activeHandle,
                            });
                          }}
                          onDisconnect={() =>
                            setDisconnectTarget({
                              platform,
                              username: activeHandle,
                              connection: conn,
                            })
                          }
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConnectTarget({ platform, isEditing: false })}
                          className="inline-flex items-center gap-1 h-[34px] px-3 rounded-[8px] border border-[var(--prof-border)] text-[13px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-mint)]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Connect</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Add Profile Platform Selector */}
      <PlatformSelectorModal
        isOpen={selectorOpen}
        availablePlatforms={unlinkedPlatforms}
        onClose={() => setSelectorOpen(false)}
        onSelectPlatform={(platform) => {
          setSelectorOpen(false);
          setConnectTarget({ platform, isEditing: false });
        }}
      />

      {/* Verification Policy Popup Modal */}
      <VerificationPolicyModal
        isOpen={policyOpen}
        submissionMaxAgeHours={overview?.submissionMaxAgeHours ?? 24}
        onClose={() => setPolicyOpen(false)}
      />

      {/* Connect / Edit Username Modal */}
      <ConnectProfileModal
        platform={connectTarget?.platform || null}
        isEditing={Boolean(connectTarget?.isEditing)}
        initialUsername={
          connectTarget ? savedProfiles[connectTarget.platform.key] || '' : ''
        }
        onClose={() => setConnectTarget(null)}
        onSubmitConnect={handleConnectSubmit}
        onProceedToVerify={(platform, handle) => {
          setConnectTarget(null);
          const vPlat = VERIFIABLE_PROFILE_KEY_MAP[platform.key as PlatformKey];
          if (vPlat) {
            setVerifyTarget({ platform, verifiablePlatform: vPlat, username: handle });
          }
        }}
      />

      {/* Ownership Verification Modal */}
      <OwnershipVerificationModal
        isOpen={Boolean(verifyTarget)}
        platform={verifyTarget?.platform || null}
        verifiablePlatform={verifyTarget?.verifiablePlatform || null}
        username={verifyTarget?.username || ''}
        onClose={() => setVerifyTarget(null)}
        onOwnershipChanged={() => {
          void loadOverview();
          void onVerificationStateChanged();
        }}
      />

      {/* Disconnect Confirmation Dialog */}
      <DisconnectProfileDialog
        isOpen={Boolean(disconnectTarget)}
        platformName={disconnectTarget ? getPlatformDisplayName(disconnectTarget.platform) : ''}
        username={disconnectTarget?.username || ''}
        isVerifiable={
          disconnectTarget
            ? Boolean(VERIFIABLE_PROFILE_KEY_MAP[disconnectTarget.platform.key])
            : false
        }
        disconnecting={disconnecting}
        onCancel={() => !disconnecting && setDisconnectTarget(null)}
        onConfirmDisconnect={() => void handleConfirmDisconnect()}
      />
    </div>
  );
};
