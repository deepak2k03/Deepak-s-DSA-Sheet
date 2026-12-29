import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Area } from 'react-easy-crop';
import Footer from '../components/Footer';
import { ProfilePictureCropModal } from '../components/ProfilePictureCropModal';
import { EditProfileDrawer } from '../components/profile/EditProfileDrawer';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { ProfileTabs } from '../components/profile/ProfileTabs';
import { CodingProfilesTab } from '../components/profile/coding-profiles/CodingProfilesTab';
import { OverviewTab } from '../components/profile/overview/OverviewTab';
import { ProfileErrorState } from '../components/profile/shared/ProfileEmptyState';
import { ProfilePageSkeleton } from '../components/profile/shared/ProfileSkeleton';
import { SolvedProblemsTab } from '../components/profile/solved/SolvedProblemsTab';
import { SubmissionsTab } from '../components/profile/submissions/SubmissionsTab';
import { apiUrl } from '../config';
import { useToast } from '../contexts/ToastContext';
import type { TopicDefinition } from '../data/topics';
import { useProfileTabs } from '../hooks/useProfileTabs';
import { buildProfileActivityCalendar } from '../utils/activityCalendarUtils';
import {
  AUTH_STATE_EVENT,
  getStoredToken,
  getStoredUser,
  updateStoredUser,
  type ProfilePictureInfo,
  type UserProblemProgressItem,
} from '../utils/auth';
import { cropAndCompressAvatar, validateAvatarFileBeforeCrop } from '../utils/imageCrop';
import type { PlatformProfiles } from '../utils/platformProfiles';
import { countLinkedCodingProfiles } from '../utils/profileDisplayStatus';
import { removeProfilePictureApi, uploadProfilePictureApi } from '../utils/profilePictureApi';
import {
  buildEnrichedSolvedProblems,
  calculateProfileSheetProgress,
  type SolvedSortOrder,
} from '../utils/solvedProblemsUtils';
import type { SubmissionDatePreset } from '../utils/submissionHistory';
import { fetchPublicTopics } from '../utils/topicApi';

interface ProblemCatalogItem {
  id: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  link: string;
  solutionLink?: string;
  visualizerSlug?: string;
  hasVisualizer?: boolean;
  order?: number;
}

interface ProfileUserData {
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
  profilePicture?: ProfilePictureInfo | null;
  platformProfiles?: PlatformProfiles;
  email?: string;
  solvedProblems: string[];
  verifiedProblemIds?: string[];
  selfReportedProblemIds?: string[];
  verifiedSolved?: number;
  selfReportedSolved?: number;
  problemProgress?: UserProblemProgressItem[];
  solvedHistory?: Array<{ problemId: string; solvedAt: string }>;
  createdAt: string;
  level?: number;
  role?: string;
}

const ProfilePage: React.FC = () => {
  const { username: paramUsername } = useParams<{ username?: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { activeTab, setActiveTab } = useProfileTabs();

  const [user, setUser] = useState<ProfileUserData | null>(null);
  const [allProblems, setAllProblems] = useState<ProblemCatalogItem[]>([]);
  const [topicCatalog, setTopicCatalog] = useState<TopicDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Overview state
  const [heatmapYear, setHeatmapYear] = useState<number | 'rolling'>(() =>
    new Date().getFullYear()
  );

  // Solved problems tab filters (kept independent and drill-down ready from Overview)
  const [solvedSearch, setSolvedSearch] = useState('');
  const [solvedTopicSlug, setSolvedTopicSlug] = useState('all');
  const [solvedDifficulty, setSolvedDifficulty] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');
  const [solvedMethod, setSolvedMethod] = useState<'all' | 'verified' | 'manual'>('all');
  const [solvedSortBy, setSolvedSortBy] = useState<SolvedSortOrder>('newest');

  // Submissions tab date filters (drill-down ready from Activity heatmap date click)
  const [submissionsDatePreset, setSubmissionsDatePreset] =
    useState<SubmissionDatePreset>('all');
  const [submissionsFrom, setSubmissionsFrom] = useState('');
  const [submissionsTo, setSubmissionsTo] = useState('');
  const [submissionsRefreshKey, setSubmissionsRefreshKey] = useState(0);

  // Edit profile drawer + avatar upload
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const editTriggerRef = useRef<HTMLElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [cropModalError, setCropModalError] = useState<string | null>(null);

  const getAuthSessionSignature = useCallback(() => {
    const token = getStoredToken() || '';
    const stored = getStoredUser();
    return `${token}::${stored?.id || ''}`;
  }, []);

  const lastAuthSessionRef = useRef<string>(getAuthSessionSignature());

  // Clear ephemeral cross-account state whenever target username or auth identity changes
  const resetTransientState = useCallback(() => {
    setSolvedSearch('');
    setSolvedTopicSlug('all');
    setSolvedDifficulty('All');
    setSolvedMethod('all');
    setSolvedSortBy('newest');
    setSubmissionsDatePreset('all');
    setSubmissionsFrom('');
    setSubmissionsTo('');
    setEditDrawerOpen(false);
    setSubmissionsRefreshKey((n) => n + 1);
  }, []);

  useEffect(() => {
    resetTransientState();
  }, [paramUsername, resetTransientState]);

  useEffect(() => {
    let active = true;

    const loadProfileData = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        setNotFound(false);

        const token = getStoredToken();
        lastAuthSessionRef.current = `${token || ''}::${getStoredUser()?.id || ''}`;

        if (paramUsername) {
          const [userRes, probRes, topics] = await Promise.all([
            fetch(apiUrl(`/api/auth/profile/${encodeURIComponent(paramUsername)}`)),
            fetch(apiUrl('/api/problems/all')),
            fetchPublicTopics().catch(() => [] as TopicDefinition[]),
          ]);

          if (!active) return;

          if (userRes.status === 404) {
            setUser(null);
            setNotFound(true);
            return;
          }
          if (!userRes.ok) {
            throw new Error('Unable to load learner profile right now.');
          }

          const profileData = await userRes.json();
          const probData = probRes.ok ? await probRes.json() : [];

          if (!active) return;
          setUser({
            username: profileData.user.username,
            displayName: profileData.user.displayName,
            avatarUrl: profileData.user.avatarUrl || null,
            profilePicture: profileData.user.profilePicture || null,
            platformProfiles: profileData.user.platformProfiles,
            solvedProblems: profileData.user.solvedProblems || [],
            verifiedProblemIds: profileData.user.verifiedProblemIds || [],
            selfReportedProblemIds: profileData.user.selfReportedProblemIds || [],
            verifiedSolved: profileData.user.verifiedSolved,
            selfReportedSolved: profileData.user.selfReportedSolved,
            solvedHistory: profileData.user.solvedHistory || [],
            createdAt: profileData.user.createdAt,
            level: profileData.user.level,
            role: profileData.user.role,
          });
          setAllProblems(Array.isArray(probData) ? probData : []);
          setTopicCatalog(Array.isArray(topics) ? topics : []);
          return;
        }

        if (!token) {
          if (active) {
            setUser(null);
          }
          return;
        }

        const [userRes, probRes, topics] = await Promise.all([
          fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } }),
          fetch(apiUrl('/api/problems/all')),
          fetchPublicTopics().catch(() => [] as TopicDefinition[]),
        ]);

        if (!active) return;

        if (userRes.status === 401) {
          setUser(null);
          return;
        }
        if (!userRes.ok) {
          throw new Error('Unable to load your profile right now.');
        }

        const userData = await userRes.json();
        const probData = probRes.ok ? await probRes.json() : [];

        if (!active) return;
        lastAuthSessionRef.current = `${token || ''}::${userData.id || getStoredUser()?.id || ''}`;
        setUser(userData);
        updateStoredUser((prev) => ({
          ...prev,
          id: userData.id ?? prev.id,
          username: userData.username ?? prev.username,
          avatarUrl: userData.avatarUrl ?? null,
          profilePicture: userData.profilePicture ?? null,
          platformProfiles: userData.platformProfiles ?? prev.platformProfiles,
        }));
        setAllProblems(Array.isArray(probData) ? probData : []);
        setTopicCatalog(Array.isArray(topics) ? topics : []);
      } catch (err: any) {
        if (!active) return;
        console.error('Failed to load profile data:', err);
        setLoadError(err?.message || 'Unable to load profile data. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadProfileData();
    return () => {
      active = false;
    };
  }, [paramUsername, reloadNonce]);

  // Guard against stale user state ONLY on actual login/logout/account switches
  useEffect(() => {
    const handleAuthChange = () => {
      const nextSignature = getAuthSessionSignature();
      if (nextSignature === lastAuthSessionRef.current) {
        return;
      }
      lastAuthSessionRef.current = nextSignature;
      resetTransientState();
      setReloadNonce((n) => n + 1);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'token' || event.key === 'user') {
        handleAuthChange();
      }
    };

    window.addEventListener(AUTH_STATE_EVENT, handleAuthChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AUTH_STATE_EVENT, handleAuthChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [getAuthSessionSignature, resetTransientState]);

  useEffect(() => {
    return () => {
      if (cropImageSrc) {
        URL.revokeObjectURL(cropImageSrc);
      }
    };
  }, [cropImageSrc]);

  const closeCropModal = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropModalError(null);
  };

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = await validateAvatarFileBeforeCrop(file);
    if (!validation.valid) {
      toast.error(validation.message);
      return;
    }

    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    const objectUrl = URL.createObjectURL(file);
    setCropModalError(null);
    setCropImageSrc(objectUrl);
  };

  const handleSaveCroppedAvatar = async (croppedAreaPixels: Area) => {
    if (!cropImageSrc || avatarBusy) return;
    setAvatarBusy(true);
    setCropModalError(null);

    try {
      const compressedBlob = await cropAndCompressAvatar(cropImageSrc, croppedAreaPixels);
      const res = await uploadProfilePictureApi(compressedBlob);
      const nextPicture = res.profilePicture || null;

      setUser((prev) => (prev ? { ...prev, profilePicture: nextPicture } : prev));
      updateStoredUser((prev) => ({
        ...prev,
        profilePicture: nextPicture,
      }));
      closeCropModal();
      toast.success('Profile picture updated.');
    } catch (err: any) {
      const message = err?.message || 'Unable to update your profile picture. Please try again.';
      setCropModalError(message);
      toast.error(message);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (avatarBusy) return;
    setAvatarBusy(true);
    try {
      await removeProfilePictureApi();
      setUser((prev) => (prev ? { ...prev, profilePicture: null } : prev));
      updateStoredUser((prev) => ({
        ...prev,
        profilePicture: null,
      }));
      toast.success('Profile picture removed.');
    } catch (err: any) {
      toast.error(err?.message || 'Unable to remove your profile picture. Please try again.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const storedUser = getStoredUser();
  const isOwnProfile = Boolean(
    user &&
      getStoredToken() &&
      (!paramUsername ||
        (storedUser?.username &&
          storedUser.username.toLowerCase() === user.username.toLowerCase()))
  );

  const handleRefreshOwnUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token || !isOwnProfile) return;
    try {
      const res = await fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } });
      if (res.ok) {
        const updated = await res.json();
        setUser((prev) => (prev ? { ...prev, ...updated } : updated));
        updateStoredUser((prev) => ({ ...prev, ...updated }));
        setSubmissionsRefreshKey((n) => n + 1);
      }
    } catch {
      // Preserve confirmed state if silent refresh fails
    }
  }, [isOwnProfile]);

  const sheetProgressStats = useMemo(
    () =>
      calculateProfileSheetProgress({
        allProblems,
        solvedProblems: user?.solvedProblems,
        verifiedProblemIds: user?.verifiedProblemIds,
        problemProgress: user?.problemProgress,
      }),
    [allProblems, user]
  );

  const enrichedSolvedProblems = useMemo(
    () =>
      buildEnrichedSolvedProblems({
        allProblems,
        topicCatalog,
        solvedProblems: user?.solvedProblems,
        solvedHistory: user?.solvedHistory,
        verifiedProblemIds: user?.verifiedProblemIds,
        problemProgress: user?.problemProgress,
      }),
    [allProblems, topicCatalog, user]
  );

  const activityCalendar = useMemo(
    () =>
      buildProfileActivityCalendar({
        solvedHistory: user?.solvedHistory,
        enrichedSolvedProblems,
        options: { year: heatmapYear },
      }),
    [user?.solvedHistory, enrichedSolvedProblems, heatmapYear]
  );

  const linkedCounts = useMemo(
    () => countLinkedCodingProfiles(user?.platformProfiles),
    [user?.platformProfiles]
  );

  const handleFilterSolvedTab = useCallback(
    (filters: {
      difficulty?: 'All' | 'Easy' | 'Medium' | 'Hard';
      completionMethod?: 'all' | 'verified' | 'manual';
    }) => {
      setSolvedSearch('');
      setSolvedTopicSlug('all');
      setSolvedDifficulty(filters.difficulty ?? 'All');
      setSolvedMethod(filters.completionMethod ?? 'all');
      setActiveTab('solved');
    },
    [setActiveTab]
  );

  const handleResetSolvedFilters = useCallback(() => {
    setSolvedSearch('');
    setSolvedTopicSlug('all');
    setSolvedDifficulty('All');
    setSolvedMethod('all');
    setSolvedSortBy('newest');
  }, []);

  const handleViewDateHistory = useCallback(
    (dateKey: string) => {
      setSubmissionsDatePreset('custom');
      setSubmissionsFrom(dateKey);
      setSubmissionsTo(dateKey);
      setActiveTab('submissions');
    },
    [setActiveTab]
  );

  if (loading) {
    return <ProfilePageSkeleton />;
  }

  if (loadError) {
    return (
      <div className="profile-page-shell min-h-screen flex flex-col">
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-16">
          <ProfileErrorState
            message={loadError}
            onRetry={() => setReloadNonce((n) => n + 1)}
          />
        </main>
        <Footer className="mt-4" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="profile-page-shell min-h-screen flex flex-col">
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-20 text-center">
          <h1 className="text-[24px] font-bold text-[var(--prof-text-primary)]">
            {notFound || paramUsername
              ? `Learner "${paramUsername}" not found.`
              : 'Please sign in to view your profile.'}
          </h1>
          <p className="mt-2 text-[14.5px] text-[var(--prof-text-muted)]">
            {paramUsername
              ? 'The profile link may be outdated or the account is no longer active.'
              : 'Sign in to access your progress overview, coding profiles, and submission history.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {!paramUsername && (
              <Link
                to="/login"
                className="inline-flex items-center justify-center h-[40px] px-5 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[14px] font-semibold"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/leaderboard"
              className="inline-flex items-center justify-center h-[40px] px-5 rounded-[10px] border border-[var(--prof-border)] text-[14px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors"
            >
              View Leaderboard
            </Link>
          </div>
        </main>
        <Footer className="mt-4" />
      </div>
    );
  }

  return (
    <div className="profile-page-shell min-h-[calc(100vh-68px)] flex flex-col">
      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pb-4">
        {/* Identity Header */}
        <ProfileHeader
          user={user}
          isOwnProfile={isOwnProfile}
          avatarBusy={avatarBusy}
          onUploadPhotoClick={() => avatarFileInputRef.current?.click()}
          onRemovePhotoClick={() => void handleRemoveAvatar()}
          onEditProfileClick={(triggerEl) => {
            editTriggerRef.current = triggerEl;
            setEditDrawerOpen(true);
          }}
          onCopyShareLink={() => {
            const url = `${window.location.origin}/profile/${encodeURIComponent(user.username)}`;
            navigator.clipboard?.writeText(url);
            toast.success('Profile link copied.');
          }}
        />

        {isOwnProfile && (
          <input
            ref={avatarFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleAvatarFileSelect(e)}
            aria-label="Choose profile picture file"
            className="hidden"
          />
        )}

        {/* Tab Navigation */}
        <ProfileTabs
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          solvedCount={sheetProgressStats.totalSolved}
          linkedProfilesCount={linkedCounts.linked}
          totalPlatformsCount={linkedCounts.total}
        />

        {/* Active Tab Panel */}
        <div
          role="tabpanel"
          id={`profile-tabpanel-${activeTab}`}
          aria-labelledby={`profile-tab-${activeTab}`}
        >
          {activeTab === 'overview' && (
            <OverviewTab
              stats={sheetProgressStats}
              calendar={activityCalendar}
              selectedYear={heatmapYear}
              onYearChange={setHeatmapYear}
              recentProblems={enrichedSolvedProblems}
              isOwnProfile={isOwnProfile}
              onFilterSolvedTab={handleFilterSolvedTab}
              onViewAllSolved={() => {
                handleResetSolvedFilters();
                setActiveTab('solved');
              }}
              onViewDateHistory={handleViewDateHistory}
            />
          )}

          {activeTab === 'solved' && (
            <SolvedProblemsTab
              enrichedSolvedProblems={enrichedSolvedProblems}
              topicCatalog={topicCatalog}
              isOwnProfile={isOwnProfile}
              searchQuery={solvedSearch}
              onSearchChange={setSolvedSearch}
              topicSlug={solvedTopicSlug}
              onTopicChange={setSolvedTopicSlug}
              difficulty={solvedDifficulty}
              onDifficultyChange={setSolvedDifficulty}
              completionMethod={solvedMethod}
              onCompletionMethodChange={setSolvedMethod}
              sortBy={solvedSortBy}
              onSortChange={setSolvedSortBy}
              onResetFilters={handleResetSolvedFilters}
            />
          )}

          {activeTab === 'coding-profiles' && (
            <CodingProfilesTab
              profiles={user.platformProfiles}
              isOwnProfile={isOwnProfile}
              onProfilesUpdated={(nextProfiles) => {
                setUser((prev) => (prev ? { ...prev, platformProfiles: nextProfiles } : prev));
                updateStoredUser((prev) => ({ ...prev, platformProfiles: nextProfiles }));
              }}
              onVerificationStateChanged={handleRefreshOwnUser}
            />
          )}

          {activeTab === 'submissions' && (
            <SubmissionsTab
              username={user.username}
              isOwnProfile={isOwnProfile}
              refreshKey={submissionsRefreshKey}
              datePreset={submissionsDatePreset}
              onDatePresetChange={setSubmissionsDatePreset}
              customFrom={submissionsFrom}
              onCustomFromChange={setSubmissionsFrom}
              customTo={submissionsTo}
              onCustomToChange={setSubmissionsTo}
            />
          )}
        </div>
      </main>

      <Footer className="mt-4" />

      {/* Edit Profile Drawer (own profile only) */}
      {isOwnProfile && (
        <EditProfileDrawer
          isOpen={editDrawerOpen}
          user={user}
          avatarBusy={avatarBusy}
          returnFocusTo={editTriggerRef.current}
          onClose={() => setEditDrawerOpen(false)}
          onUploadPhotoClick={() => avatarFileInputRef.current?.click()}
          onRemovePhotoClick={() => void handleRemoveAvatar()}
          onUsernameSaved={(nextUsername) => {
            setUser((prev) => (prev ? { ...prev, username: nextUsername } : prev));
            toast.success('Username updated.');
            if (paramUsername) {
              navigate(`/profile/${encodeURIComponent(nextUsername)}`, { replace: true });
            }
          }}
        />
      )}

      {/* Existing Avatar Cropper & Compression Modal */}
      <ProfilePictureCropModal
        imageSrc={cropImageSrc || ''}
        isOpen={Boolean(cropImageSrc)}
        saving={avatarBusy}
        error={cropModalError}
        onCancel={closeCropModal}
        onSave={handleSaveCroppedAvatar}
      />
    </div>
  );
};

export default ProfilePage;
