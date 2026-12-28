import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  Mail,
  Calendar,
  Trophy,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  ExternalLink,
  PlayCircle,
  FileCode,
  Layers,
  BookOpen,
  Flame,
  Zap,
  CheckCircle2,
  ArrowRight,
  Pencil,
  Check,
  History,
} from 'lucide-react';
import AnimatedBackground from '../components/AnimatedBackground';
import { CodingProfilesCard } from '../components/CodingProfilesCard';
import { ProfilePictureCropModal } from '../components/ProfilePictureCropModal';
import { RecentSubmissionsModal } from '../components/RecentSubmissionsModal';
import { UserAvatar } from '../components/UserAvatar';
import Footer from '../components/Footer';
import { apiUrl } from '../config';
import { useToast } from '../contexts/ToastContext';
import {
  getStoredToken,
  getStoredUser,
  updateStoredUser,
  type ProfilePictureInfo,
  type UserProblemProgressItem,
} from '../utils/auth';
import { cropAndCompressAvatar, validateAvatarFileBeforeCrop } from '../utils/imageCrop';
import { removeProfilePictureApi, uploadProfilePictureApi } from '../utils/profilePictureApi';
import type { Area } from 'react-easy-crop';
import { fetchPublicTopics } from '../utils/topicApi';
import { getCanonicalTopicSlug } from '../utils/topics';
import { buildMonthwiseHeatmap, getHeatmapIntensityLevel } from '../utils/heatmap';
import { validateUsernameHandle } from '../utils/username';
import { checkUsernameAvailability } from '../utils/usernameApi';
import type { PlatformProfiles } from '../utils/platformProfiles';
import { type TopicDefinition } from '../data/topics';

interface Problem {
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

interface UserData {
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

const difficultyStyle: Record<string, string> = { 
  Easy: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20', 
  Medium: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20', 
  Hard: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20' 
};

const PROBLEMS_PER_PAGE = 8;

const ProfilePage: React.FC = () => {
  const { username: paramUsername } = useParams<{ username?: string }>();
  const navigate = useNavigate();
  const [user, setUser] = useState<UserData | null>(null);
  const [allProblems, setAllProblems] = useState<Problem[]>([]);
  const [topicCatalog, setTopicCatalog] = useState<TopicDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  // Solved explorer state
  const [selectedTopicSlug, setSelectedTopicSlug] = useState<string>('all');
  const [topicSearch, setTopicSearch] = useState('');
  const [problemSearch, setProblemSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');
  const [problemPage, setProblemPage] = useState(1);
  const [heatmapYear, setHeatmapYear] = useState<'rolling' | number>('rolling');
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{
    state: 'idle' | 'checking' | 'available' | 'unavailable';
    msg: string;
  }>({ state: 'idle', msg: '' });
  const [savingUsername, setSavingUsername] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<{ type: 'error' | 'success'; msg: string } | null>(null);

  const toast = useToast();
  const avatarFileInputRef = useRef<HTMLInputElement>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [cropModalError, setCropModalError] = useState<string | null>(null);
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const token = localStorage.getItem('token');

        if (paramUsername) {
          // Public profile view for requested username
          const [userRes, probRes, topics] = await Promise.all([
            fetch(apiUrl(`/api/auth/profile/${encodeURIComponent(paramUsername)}`)),
            fetch(apiUrl('/api/problems/all')),
            fetchPublicTopics(),
          ]);

          if (!userRes.ok) {
            if (isMounted) setUser(null);
            return;
          }

          const profileData = await userRes.json();
          const probData = await probRes.json();

          if (isMounted) {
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

            if (probRes.ok) setAllProblems(probData);
            setTopicCatalog(topics);
          }
        } else {
          // Own profile view
          if (!token) {
            if (isMounted) setUser(null);
            return;
          }

          const [userRes, probRes, topics] = await Promise.all([
            fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } }),
            fetch(apiUrl('/api/problems/all')),
            fetchPublicTopics(),
          ]);

          const userData = await userRes.json();
          const probData = await probRes.json();

          if (isMounted) {
            if (userRes.ok) {
              setUser(userData);
              updateStoredUser((prev) => ({
                ...prev,
                avatarUrl: userData.avatarUrl ?? null,
                profilePicture: userData.profilePicture ?? null,
              }));
            }
            if (probRes.ok) setAllProblems(probData);
            setTopicCatalog(topics);
          }
        }
      } catch (err) {
        console.error('Failed to load profile data', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [paramUsername]);

  // Reset problem page when filters change
  useEffect(() => {
    setProblemPage(1);
  }, [selectedTopicSlug, problemSearch, difficultyFilter]);

  useEffect(() => {
    setIsSubmissionsModalOpen(false);
  }, [paramUsername]);

  useEffect(() => {
    if (!isEditingUsername || !user) return;
    const trimmed = usernameDraft.trim();
    if (!trimmed || trimmed.toLowerCase() === user.username.toLowerCase()) {
      const local = validateUsernameHandle(trimmed);
      setUsernameStatus(
        local.valid ? { state: 'idle', msg: '' } : { state: 'unavailable', msg: local.msg || 'Invalid username.' }
      );
      return;
    }

    const local = validateUsernameHandle(trimmed);
    if (!local.valid) {
      setUsernameStatus({ state: 'unavailable', msg: local.msg || 'Invalid username.' });
      return;
    }

    const controller = new AbortController();
    setUsernameStatus({ state: 'checking', msg: 'Checking availability...' });
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkUsernameAvailability(trimmed, getStoredToken(), controller.signal);
        setUsernameStatus({
          state: result.available ? 'available' : 'unavailable',
          msg: result.msg,
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setUsernameStatus({ state: 'idle', msg: '' });
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isEditingUsername, usernameDraft, user]);

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const check = validateUsernameHandle(usernameDraft);
    if (!check.valid) {
      setUsernameFeedback({ type: 'error', msg: check.msg || 'Invalid username.' });
      return;
    }

    const token = getStoredToken();
    if (!token) return;

    setSavingUsername(true);
    setUsernameFeedback(null);
    try {
      const res = await fetch(apiUrl('/api/auth/username'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token,
        },
        body: JSON.stringify({ username: check.username }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || 'Failed to update username.');
      }

      const updatedUsername = data.user?.username || check.username;
      setUser((curr) => (curr ? { ...curr, username: updatedUsername } : curr));
      updateStoredUser((curr) => ({ ...curr, username: updatedUsername }));
      setIsEditingUsername(false);
      setUsernameFeedback({ type: 'success', msg: 'Username updated.' });
      window.setTimeout(() => setUsernameFeedback(null), 3000);
      if (paramUsername) {
        navigate(`/profile/${encodeURIComponent(updatedUsername)}`, { replace: true });
      }
    } catch (err: any) {
      setUsernameFeedback({ type: 'error', msg: err.message || 'Failed to update username.' });
    } finally {
      setSavingUsername(false);
    }
  };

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

  const heatmapData = useMemo(() => {
    if (!user) {
      return null;
    }

    return buildMonthwiseHeatmap(user.solvedHistory || [], { year: heatmapYear });
  }, [user, heatmapYear]);

  const getColorClass = (count: number, isFuture: boolean) => {
    const level = getHeatmapIntensityLevel(count, isFuture);
    if (level === -1) return 'bg-transparent';
    if (level === 0) return 'bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]';
    if (level === 1) return 'bg-emerald-500/25 border border-emerald-500/25 dark:bg-emerald-500/30';
    if (level === 2) return 'bg-emerald-500/50 border border-emerald-500/30 dark:bg-emerald-500/55';
    if (level === 3) return 'bg-emerald-500/75 border border-emerald-500/40 dark:bg-emerald-400/80';
    return 'bg-emerald-600 border border-emerald-700/40 dark:bg-emerald-400 dark:border-emerald-300/40';
  };

  const difficultyStats = useMemo(() => {
    if (!user || allProblems.length === 0) {
      return { 
        Easy: { total: 0, solved: 0 }, 
        Medium: { total: 0, solved: 0 }, 
        Hard: { total: 0, solved: 0 } 
      };
    }
    
    const stats = {
      Easy: { total: 0, solved: 0 },
      Medium: { total: 0, solved: 0 },
      Hard: { total: 0, solved: 0 }
    };

    const solvedSet = new Set(user.solvedProblems);

    allProblems.forEach(p => {
       if (stats[p.difficulty]) {
           stats[p.difficulty].total++;
           if (solvedSet.has(String(p.id))) {
               stats[p.difficulty].solved++;
           }
       }
    });

    return stats;
  }, [user, allProblems]);

  // Topic progress and metrics
  const topicSummaries = useMemo(() => {
    if (!user || topicCatalog.length === 0) return [];

    const solvedSet = new Set(user.solvedProblems);

    return topicCatalog.map((topic) => {
      const canonicalTopicSlug = getCanonicalTopicSlug(topic.slug);
      const topicProbs = allProblems.filter((p) => {
        const pSlug = getCanonicalTopicSlug(p.topic);
        return pSlug === canonicalTopicSlug || p.topic.toLowerCase() === topic.name.toLowerCase();
      });

      const solvedTopicProbs = topicProbs.filter((p) => solvedSet.has(String(p.id)));

      return {
        id: topic.id || topic.slug,
        name: topic.name,
        slug: topic.slug,
        total: topicProbs.length,
        solved: solvedTopicProbs.length,
        percentage: topicProbs.length > 0 ? (solvedTopicProbs.length / topicProbs.length) * 100 : 0,
      };
    });
  }, [user, allProblems, topicCatalog]);

  // Filtered topics for the sidebar
  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return topicSummaries;
    return topicSummaries.filter(
      (t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q)
    );
  }, [topicSummaries, topicSearch]);

  // Solved problems filtered by selected topic, difficulty, and problem search query
  const solvedProblemsList = useMemo(() => {
    if (!user || allProblems.length === 0) return [];

    const solvedSet = new Set(user.solvedProblems);
    const solvedAtMap = new Map<string, string>();
    (user.solvedHistory || []).forEach((h) => {
      if (h.problemId) {
        solvedAtMap.set(String(h.problemId), h.solvedAt);
      }
    });

    const canonicalSelected = getCanonicalTopicSlug(selectedTopicSlug);
    const q = problemSearch.trim().toLowerCase();

    return allProblems
      .filter((p) => solvedSet.has(String(p.id)))
      .filter((p) => {
        if (selectedTopicSlug === 'all') return true;
        const pSlug = getCanonicalTopicSlug(p.topic);
        return pSlug === canonicalSelected || p.topic.toLowerCase() === selectedTopicSlug.toLowerCase();
      })
      .filter((p) => {
        if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) {
          return false;
        }
        if (q) {
          const matchTitle = p.title.toLowerCase().includes(q);
          const matchId = String(p.id).includes(q);
          const matchTopic = p.topic.toLowerCase().includes(q);
          return matchTitle || matchId || matchTopic;
        }
        return true;
      })
      .map((p) => ({
        ...p,
        solvedAt: solvedAtMap.get(String(p.id)) || null,
      }))
      .sort((a, b) => {
        // Sort by solvedAt descending if available, otherwise by problem order/ID
        if (a.solvedAt && b.solvedAt) {
          return new Date(b.solvedAt).getTime() - new Date(a.solvedAt).getTime();
        }
        return (a.order || a.id) - (b.order || b.id);
      });
  }, [user, allProblems, selectedTopicSlug, difficultyFilter, problemSearch]);

  // Pagination for problems
  const totalPages = Math.max(1, Math.ceil(solvedProblemsList.length / PROBLEMS_PER_PAGE));
  const paginatedProblems = useMemo(() => {
    const start = (problemPage - 1) * PROBLEMS_PER_PAGE;
    return solvedProblemsList.slice(start, start + PROBLEMS_PER_PAGE);
  }, [solvedProblemsList, problemPage]);

  // Active topic metadata
  const activeTopicInfo = useMemo(() => {
    if (selectedTopicSlug === 'all') {
      return {
        name: 'All Solved Problems',
        solved: user?.solvedProblems.length || 0,
        total: allProblems.length,
        isAll: true,
      };
    }
    const found = topicSummaries.find(
      (t) => getCanonicalTopicSlug(t.slug) === getCanonicalTopicSlug(selectedTopicSlug)
    );
    return {
      name: found ? found.name : selectedTopicSlug,
      solved: found ? found.solved : 0,
      total: found ? found.total : 0,
      isAll: false,
    };
  }, [selectedTopicSlug, topicSummaries, user, allProblems]);

  if (loading) {
     return (
       <div className="page-shell flex min-h-screen items-center justify-center">
         <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--text-primary)]"></div>
       </div>
     );
  }

  if (!user) {
    return (
       <div className="page-shell">
         <AnimatedBackground />
         <div className="page-wrap py-20 text-center">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              {paramUsername ? `Learner "${paramUsername}" not found.` : 'Please sign in to view your profile.'}
            </h1>
            <div className="mt-4">
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-surface-hover)] transition"
              >
                Back to Leaderboard
              </Link>
            </div>
         </div>
       </div>
    );
  }

  const joinDate = new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const totalProblemsCount = allProblems.length;
  const overallCompletionPct = totalProblemsCount > 0 ? ((user.solvedProblems.length / totalProblemsCount) * 100).toFixed(1) : '0';
  const storedUser = getStoredUser();
  const isOwnProfile =
    Boolean(getStoredToken()) &&
    (!paramUsername ||
      (Boolean(storedUser?.username) &&
        storedUser!.username.toLowerCase() === user.username.toLowerCase()));

  return (
    <div className="page-shell">
      <AnimatedBackground />
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        
        {/* ========================================================= */}
        {/* 1. PROFILE HEADER HERO */}
        {/* ========================================================= */}
        <div className="mb-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[var(--shadow-sm)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <UserAvatar
                user={user}
                size={96}
                editable={isOwnProfile}
                uploading={avatarBusy}
                onUploadClick={() => avatarFileInputRef.current?.click()}
                onRemoveClick={handleRemoveAvatar}
                lazy={false}
              />
              {isOwnProfile && (
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileSelect}
                  aria-label="Choose profile picture file"
                  className="hidden"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[var(--text-primary)] truncate">
                    {user.username}
                  </h1>
                  {user.level && (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      Lv. {user.level}
                    </span>
                  )}
                  {user.role && user.role !== 'user' && (
                    <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                      {user.role}
                    </span>
                  )}
                  {isOwnProfile && !isEditingUsername && (
                    <button
                      type="button"
                      onClick={() => {
                        setUsernameDraft(user.username);
                        setUsernameFeedback(null);
                        setIsEditingUsername(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition"
                    >
                      <Pencil size={11} />
                      <span>Edit username</span>
                    </button>
                  )}
                </div>

                {isOwnProfile && isEditingUsername && (
                  <form onSubmit={handleSaveUsername} className="mt-2.5 space-y-1.5 max-w-md">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={usernameDraft}
                        onChange={(e) => setUsernameDraft(e.target.value)}
                        placeholder="new_username"
                        minLength={3}
                        maxLength={24}
                        autoFocus
                        className="flex-1 min-w-[180px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-3 py-1.5 text-xs sm:text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={savingUsername || usernameStatus.state === 'unavailable'}
                        className="button-primary !px-3 !py-1.5 text-xs disabled:opacity-50"
                      >
                        <Check size={13} />
                        <span>{savingUsername ? 'Saving...' : 'Save'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingUsername(false);
                          setUsernameFeedback(null);
                        }}
                        className="button-secondary !px-3 !py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                    <p
                      className={`text-xs ${
                        usernameStatus.state === 'unavailable'
                          ? 'text-rose-600 dark:text-rose-400'
                          : usernameStatus.state === 'available'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {usernameStatus.msg || '3–24 chars: letters, numbers, underscores, or hyphens.'}
                    </p>
                  </form>
                )}

                {isOwnProfile && !isEditingUsername && !validateUsernameHandle(user.username).valid && (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    Your current username contains spaces or unsupported characters. Set a URL-safe username to share your profile and API stats cleanly.
                  </p>
                )}

                {usernameFeedback && (
                  <p
                    className={`mt-1.5 text-xs font-medium ${
                      usernameFeedback.type === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {usernameFeedback.msg}
                  </p>
                )}

                <div className="mt-1.5 flex items-center gap-4 text-xs sm:text-sm text-[var(--text-secondary)] flex-wrap">
                  {user.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail size={14} className="text-[var(--text-muted)]" /> {user.email}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-[var(--text-muted)]" /> Joined {joinDate}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setIsSubmissionsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition shadow-xs"
              >
                <History size={14} className="text-emerald-500" />
                <span>Recent Submissions</span>
              </button>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] px-4 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition shadow-xs"
              >
                <Trophy size={14} className="text-amber-500" />
                <span>Leaderboard</span>
              </Link>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 2. TOP DASHBOARD GRID: STATS (4 cols) + HEATMAP (8 cols) */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 mb-8">
          
          {/* Solved Progress & Difficulty Breakdown Card (col-span-4) */}
          <section className="xl:col-span-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[var(--border-subtle)] mb-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                    <Trophy size={18} className="text-amber-500" />
                  </div>
                  <div>
                    <h2 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Solved Progress
                    </h2>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl sm:text-3xl font-black text-[var(--text-primary)]">
                        {user.solvedProblems.length}
                      </span>
                      <span className="text-xs font-medium text-[var(--text-muted)]">
                        / {totalProblemsCount} total
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    {overallCompletionPct}%
                  </span>
                </div>
              </div>

              {/* Difficulty Breakdown Bars */}
              <div className="space-y-4">
                {(['Easy', 'Medium', 'Hard'] as const).map((diff) => {
                  const stats = difficultyStats[diff];
                  const pct = stats.total > 0 ? (stats.solved / stats.total) * 100 : 0;
                  const color = diff === 'Easy' ? 'bg-emerald-500' : diff === 'Medium' ? 'bg-amber-500' : 'bg-rose-500';
                  
                  return (
                    <div key={diff}>
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${color}`} />
                          {diff}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {stats.solved} <span className="text-[var(--text-muted)] font-normal">/ {stats.total}</span>
                          <span className="ml-1 text-[10px] text-[var(--text-muted)]">({pct.toFixed(0)}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Overall Completion Percentage footer */}
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={13} />
                  Verified: {user.verifiedProblemIds?.length ?? user.verifiedSolved ?? 0}
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)]">
                  Manual: {Math.max(0, user.solvedProblems.length - (user.verifiedProblemIds?.length ?? user.verifiedSolved ?? 0))}
                </span>
              </div>
              <span className="font-semibold text-[var(--text-primary)]">
                Total: {user.solvedProblems.length}
              </span>
            </div>
          </section>

          {/* Activity Heatmap & Streaks Card (col-span-8) */}
          {heatmapData && (
            <section className="xl:col-span-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[var(--shadow-sm)] flex flex-col justify-between">
              <div>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <Calendar size={18} className="text-emerald-500" /> Activity History
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {heatmapYear === 'rolling'
                        ? 'Month-by-month submissions over the past 12 months'
                        : `Month-by-month submissions in ${heatmapYear}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">
                      {heatmapData.totalSubmissions} submissions · {heatmapData.activeDays} active days
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsSubmissionsModalOpen(true)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-base)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition"
                    >
                      <History size={12} className="text-emerald-500" />
                      <span>History</span>
                    </button>
                    {heatmapData.availableYears.length > 1 && (
                      <select
                        aria-label="Select activity year"
                        value={heatmapYear}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeatmapYear(val === 'rolling' ? 'rolling' : Number(val));
                        }}
                        className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                      >
                        <option value="rolling">Past 12 months</option>
                        {heatmapData.availableYears.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto no-scrollbar pb-1">
                  <div className="w-full min-w-[670px] flex items-start gap-2">
                    {/* Weekday Labels */}
                    <div className="flex flex-col gap-[2px] text-[9px] font-medium text-[var(--text-muted)] pr-1 shrink-0 select-none">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((dayLabel, idx) => (
                        <div key={dayLabel} className="h-[9px] flex items-center justify-end leading-none">
                          {idx % 2 === 1 ? dayLabel : ''}
                        </div>
                      ))}
                    </div>

                    {/* Separated Month Blocks */}
                    <div className="flex-1 min-w-0 flex items-start justify-between gap-1.5">
                      {heatmapData.months.map((monthBlock) => (
                        <div key={monthBlock.key} className="flex flex-col items-center shrink-0">
                          <div className="flex gap-[2px]">
                            {monthBlock.weeks.map((week, weekIdx) => (
                              <div key={`${monthBlock.key}-w-${weekIdx}`} className="flex flex-col gap-[2px]">
                                {week.map((day, dayIdx) => {
                                  if (!day) {
                                    return (
                                      <div
                                        key={`${monthBlock.key}-empty-${weekIdx}-${dayIdx}`}
                                        className="w-[9px] h-[9px] bg-transparent"
                                        aria-hidden="true"
                                      />
                                    );
                                  }

                                  return (
                                    <div
                                      key={day.key}
                                      className={`w-[9px] h-[9px] rounded-[2px] ${getColorClass(day.count, day.isFuture)} ${
                                        day.isFuture ? '' : 'transition-transform hover:scale-125 cursor-pointer'
                                      }`}
                                      title={
                                        day.isFuture
                                          ? undefined
                                          : `${day.count} ${day.count === 1 ? 'submission' : 'submissions'} on ${day.date.toLocaleDateString('en-US', {
                                              month: 'short',
                                              day: 'numeric',
                                              year: 'numeric',
                                            })}`
                                      }
                                    />
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                          <span
                            className="mt-2 text-[10px] font-medium text-[var(--text-muted)] select-none"
                            title={`${monthBlock.label}: ${monthBlock.totalSubmissions} ${
                              monthBlock.totalSubmissions === 1 ? 'submission' : 'submissions'
                            }`}
                          >
                            {monthBlock.shortLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Streaks and legend footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4 text-sm">
                <div className="flex gap-6">
                  <div>
                    <p className="text-[var(--text-muted)] text-[11px] font-medium">Current Streak</p>
                    <p className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-1 mt-0.5">
                      <Flame size={15} className="text-amber-500" />
                      <span>{heatmapData.currentStreak} {heatmapData.currentStreak === 1 ? 'day' : 'days'}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--text-muted)] text-[11px] font-medium">Max Streak</p>
                    <p className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-1 mt-0.5">
                      <Zap size={15} className="text-emerald-500" />
                      <span>{heatmapData.maxStreak} {heatmapData.maxStreak === 1 ? 'day' : 'days'}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-muted)]">
                  Less
                  <div className="flex gap-[2.5px]">
                    {[0, 1, 2, 4, 6].map((c) => (
                      <div key={c} className={`w-[9px] h-[9px] rounded-[2px] ${getColorClass(c, false)}`} />
                    ))}
                  </div>
                  More
                </div>
              </div>
            </section>
          )}

        </div>

        {/* ========================================================= */}
        {/* 2.5. CODING PROFILES SECTION                              */}
        {/* ========================================================= */}
        <CodingProfilesCard
          profiles={user.platformProfiles}
          isOwnProfile={isOwnProfile}
          onUpdated={(nextProfiles) => {
            setUser((prev) => (prev ? { ...prev, platformProfiles: nextProfiles } : prev));
            updateStoredUser((prev) => ({ ...prev, platformProfiles: nextProfiles }));
          }}
          onVerificationChange={async () => {
            const token = getStoredToken();
            if (!token || !isOwnProfile) return;
            try {
              const res = await fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } });
              if (res.ok) {
                const updated = await res.json();
                setUser((prev) => (prev ? { ...prev, ...updated } : updated));
                updateStoredUser((prev) => ({ ...prev, ...updated }));
              }
            } catch {
              // Ignore silent refresh failures
            }
          }}
        />

        {/* ========================================================= */}
        {/* 3. MASTER-DETAIL CURRICULUM & SOLVED PROBLEMS EXPLORER    */}
        {/* ========================================================= */}
        <section className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-sm)]">
          
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                <BookOpen size={19} className="text-emerald-500" /> Curriculum & Solved Problems Explorer
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Browse completed problems by topic or view all practice history with instant search and filtering.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">Total Solved:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                {user.solvedProblems.length} Problems
              </span>
            </div>
          </div>

          {/* Mobile Topic Scroller (Shown on small screens) */}
          <div className="lg:hidden mt-4 overflow-x-auto pb-2 flex items-center gap-2 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedTopicSlug('all')}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                selectedTopicSlug === 'all'
                  ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] border-[var(--text-primary)] shadow-xs'
                  : 'bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              All Topics ({user.solvedProblems.length})
            </button>
            {topicSummaries.map((topic) => (
              <button
                key={topic.slug}
                type="button"
                onClick={() => setSelectedTopicSlug(topic.slug)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                  selectedTopicSlug === topic.slug
                    ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] border-[var(--text-primary)] shadow-xs'
                    : 'bg-[var(--bg-base)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                <span>{topic.name}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                  selectedTopicSlug === topic.slug
                    ? 'bg-black/15 dark:bg-black/25 text-[var(--text-inverted)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                }`}>
                  {topic.solved}
                </span>
              </button>
            ))}
          </div>

          {/* Master-Detail Dual Pane Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5">
            
            {/* Desktop Left Sidebar: Topic Selector & Progress List (col-span-4) */}
            <div className="hidden lg:flex lg:col-span-4 flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <Layers size={15} className="text-emerald-500" />
                  <span className="font-bold text-xs text-[var(--text-primary)]">Topics Overview</span>
                </div>
                <span className="text-[10px] font-semibold text-[var(--text-muted)] bg-[var(--bg-surface-muted)] px-2 py-0.5 rounded-full border border-[var(--border-subtle)]">
                  {topicCatalog.length} topics
                </span>
              </div>

              {/* Topic search filter */}
              <div className="relative mb-3">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                />
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Filter topics..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-7 pr-6 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                />
                {topicSearch && (
                  <button
                    onClick={() => setTopicSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Scrollable list of topics */}
              <div className="space-y-1 overflow-y-auto max-h-[540px] pr-1">
                {/* All Topics master option */}
                <button
                  type="button"
                  onClick={() => setSelectedTopicSlug('all')}
                  className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between ${
                      selectedTopicSlug === 'all'
                      ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] shadow-[var(--shadow-xs)]'
                      : 'border-transparent hover:bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                      <BookOpen size={13} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-[var(--text-primary)] truncate">All Solved Problems</p>
                      <p className="text-[10px] text-[var(--text-muted)]">Complete catalog history</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full shrink-0">
                    {user.solvedProblems.length}
                  </span>
                </button>

                {/* Individual Topics */}
                {filteredTopics.map((topic) => {
                  const isSelected = selectedTopicSlug === topic.slug;
                  const pct = topic.total > 0 ? Math.round((topic.solved / topic.total) * 100) : 0;
                  
                  return (
                    <button
                      key={topic.slug}
                      type="button"
                      onClick={() => setSelectedTopicSlug(topic.slug)}
                      className={`w-full text-left p-2.5 rounded-xl border transition ${
                        isSelected
                          ? 'bg-[var(--bg-surface)] border-[var(--border-strong)] shadow-xs ring-1 ring-[var(--text-primary)]/20'
                          : 'border-transparent hover:bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-semibold text-xs text-[var(--text-primary)] truncate">
                          {topic.name}
                        </span>
                        <span className="text-[10px] font-bold text-[var(--text-muted)] shrink-0">
                          {topic.solved} <span className="font-normal opacity-70">/ {topic.total}</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            pct === 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-[var(--text-primary)]' : 'bg-transparent'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Pane: Solved Problems Grid & Controls (col-span-8) */}
            <div className="col-span-12 lg:col-span-8 flex flex-col justify-between min-h-[480px]">
              <div>
                
                {/* Explorer Controls Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-[var(--text-primary)] truncate">
                        {activeTopicInfo.name}
                      </h3>
                      <span className="rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.2 text-[10px] font-bold shrink-0">
                        {activeTopicInfo.solved} {activeTopicInfo.isAll ? 'solved' : `/ ${activeTopicInfo.total} solved`}
                      </span>
                    </div>
                  </div>

                  {/* Search and Filters */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative w-full sm:w-48">
                      <Search
                        size={12}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                      />
                      <input
                        type="text"
                        value={problemSearch}
                        onChange={(e) => setProblemSearch(e.target.value)}
                        placeholder="Search problems..."
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1 pl-7 pr-6 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--text-primary)]"
                      />
                      {problemSearch && (
                        <button
                          onClick={() => setProblemSearch('')}
                          aria-label="Clear search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    {/* Difficulty Chips */}
                    <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-0.5 text-[11px] font-semibold">
                      {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setDifficultyFilter(diff)}
                          className={`rounded-md px-2 py-0.5 transition ${
                            difficultyFilter === diff
                              ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Problems Content */}
                {user.solvedProblems.length === 0 ? (
                  <div className="py-16 text-center space-y-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-base)]">
                    <BookOpen size={32} className="mx-auto text-[var(--text-muted)]" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">No problems solved yet</p>
                      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
                        Practice and complete questions from the DSA Sheet to track your progress here.
                      </p>
                    </div>
                    <Link
                      to="/topic/basics"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition"
                    >
                      <span>Start with Basics</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                ) : solvedProblemsList.length === 0 ? (
                  <div className="py-16 text-center space-y-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-base)]">
                    <Search size={28} className="mx-auto text-[var(--text-muted)]" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {activeTopicInfo.solved === 0
                          ? `No problems solved in ${activeTopicInfo.name} yet`
                          : 'No matching solved problems found'}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs mx-auto">
                        {activeTopicInfo.solved === 0
                          ? `Dive into ${activeTopicInfo.name} to solve your first problem in this pillar!`
                          : 'Try modifying your search term or difficulty filter.'}
                      </p>
                    </div>
                    {activeTopicInfo.solved === 0 && !activeTopicInfo.isAll ? (
                      <Link
                        to={`/topic/${selectedTopicSlug}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition"
                      >
                        <span>Practice {activeTopicInfo.name}</span>
                        <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProblemSearch('');
                          setDifficultyFilter('All');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  /* 2-Column Responsive Problem Cards Grid */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {paginatedProblems.map((problem) => (
                      <div
                        key={problem.id}
                        className="group relative flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] transition shadow-xs"
                      >
                        <div>
                          {/* Card Header: ID + Difficulty + Visualizer Pill */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[11px] font-bold text-[var(--text-muted)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]">
                                #{problem.id}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.2 text-[10px] font-semibold border ${
                                  difficultyStyle[problem.difficulty] || difficultyStyle.Medium
                                }`}
                              >
                                {problem.difficulty}
                              </span>
                            </div>

                            {problem.hasVisualizer && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/20 px-2 py-0.5 text-[10px] font-semibold">
                                <PlayCircle size={10} />
                                Visualizer
                              </span>
                            )}
                          </div>

                          {/* Problem Title */}
                          <h4 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-2 leading-snug">
                            <a
                              href={problem.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              {problem.title}
                            </a>
                          </h4>

                          {/* Problem Metadata: Topic & Solved Date */}
                          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)] flex-wrap">
                            <span className="truncate max-w-[130px] font-medium text-[var(--text-secondary)]">
                              {problem.topic}
                            </span>
                            {problem.solvedAt && (
                              <span>
                                Solved {new Date(problem.solvedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Card Action Bar */}
                        <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            {problem.visualizerSlug && (
                              <Link
                                to={`/visualizers/${encodeURIComponent(problem.visualizerSlug)}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2 py-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20 transition"
                                title="Open Interactive Visualizer"
                              >
                                <PlayCircle size={11} />
                                <span>Animate</span>
                              </Link>
                            )}

                            <Link
                              to={`/problem/${problem.id}/solution`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition"
                              title="View Solution Approaches"
                            >
                              <FileCode size={11} />
                              <span>Solution</span>
                            </Link>
                          </div>

                          {problem.link && (
                            <a
                              href={problem.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center h-6 w-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition"
                              title="Practice on external platform"
                            >
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Problem Pagination Controls */}
              {solvedProblemsList.length > PROBLEMS_PER_PAGE && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Showing {(problemPage - 1) * PROBLEMS_PER_PAGE + 1} to{' '}
                    {Math.min(problemPage * PROBLEMS_PER_PAGE, solvedProblemsList.length)} of{' '}
                    {solvedProblemsList.length} problems
                  </span>

                  <div className="flex items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setProblemPage((p) => Math.max(1, p - 1))}
                      disabled={problemPage === 1}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition"
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={16} />
                    </button>

                    {/* Page Numbers */}
                    {Array.from({ length: totalPages }).map((_, idx) => {
                      const pageNum = idx + 1;
                      // Display limited pages around current page if total pages is large
                      if (
                        totalPages > 6 &&
                        pageNum !== 1 &&
                        pageNum !== totalPages &&
                        Math.abs(pageNum - problemPage) > 1
                      ) {
                        if (pageNum === 2 || pageNum === totalPages - 1) {
                          return (
                            <span key={pageNum} className="px-1 text-xs text-[var(--text-muted)]">
                              ...
                            </span>
                          );
                        }
                        return null;
                      }

                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setProblemPage(pageNum)}
                          className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-semibold transition ${
                            problemPage === pageNum
                              ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] shadow-xs'
                              : 'border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setProblemPage((p) => Math.min(totalPages, p + 1))}
                      disabled={problemPage >= totalPages}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition"
                      aria-label="Next page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}

            </div>

          </div>

        </section>

      </main>
      <Footer />
      <ProfilePictureCropModal
        imageSrc={cropImageSrc || ''}
        isOpen={Boolean(cropImageSrc)}
        saving={avatarBusy}
        error={cropModalError}
        onCancel={closeCropModal}
        onSave={handleSaveCroppedAvatar}
      />
      <RecentSubmissionsModal
        username={user.username}
        isOpen={isSubmissionsModalOpen}
        onClose={() => setIsSubmissionsModalOpen(false)}
        userPreview={user}
      />
    </div>
  );
};

export default ProfilePage;
