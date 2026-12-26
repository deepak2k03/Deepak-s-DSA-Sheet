import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Code2, ExternalLink, Filter, Globe, Loader2, Lock, ShieldAlert, ShieldCheck, Youtube, Star, FileText, X, Search } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import AnimatedBackground from '../components/AnimatedBackground';
import Footer from '../components/Footer';
import { apiUrl } from '../config';
import { defaultTopics, getTopicIcon, type TopicDefinition } from '../data/topics';
import { updateStoredUser, type UserProblemProgressItem } from '../utils/auth';
import { verifyProblemCompletion } from '../utils/codingProfilesApi';
import {
  formatSyncErrorMessage,
  requiresExternalVerificationForProblem,
  resolveProblemCompletionState,
  type ProblemProgressSummary,
} from '../utils/verification';
import { fetchPublicTopics } from '../utils/topicApi';
import { getCanonicalTopicSlug } from '../utils/topics';
import { resolveProblemPlatformInfo } from '../utils/platformProfiles';

interface Problem {
  id: number;
  title: string;
  link: string;
  tutorialLink?: string;
  solutionLink?: string;
  githubLink?: string;
  videoSolutionUrl?: string;
  visualizerSlug?: string;
  hasVisualizer?: boolean;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  externalReferences?: Array<{ platform: string; slug: string; verifiedMapping?: boolean }>;
}

const difficultyStyle: Record<string, string> = { 
  Easy: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/30 border-emerald-200/50 dark:border-emerald-900/30', 
  Medium: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/30 border-amber-200/50 dark:border-amber-900/30', 
  Hard: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/30 border-rose-200/50 dark:border-rose-900/30' 
};

const TopicPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const normalizedSlug = getCanonicalTopicSlug(slug || '');
  const [problems, setProblems] = useState<Problem[]>([]);
  const [catalog, setCatalog] = useState<TopicDefinition[]>(defaultTopics);
  const [solved, setSolved] = useState<string[]>([]);
  const [progressMap, setProgressMap] = useState<Map<number, ProblemProgressSummary>>(() => new Map());
  const [pendingVerifyIds, setPendingVerifyIds] = useState<Set<number>>(() => new Set());
  const [unavailableVerifyIds, setUnavailableVerifyIds] = useState<Set<number>>(() => new Set());
  const [revisions, setRevisions] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [editingNote, setEditingNote] = useState<{ id: string, text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [feedbackModal, setFeedbackModal] = useState<{
    title: string;
    message: string;
    variant: 'success' | 'warning' | 'error';
    problemLink?: string;
  } | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [filter, setFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'revision'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const topic = catalog.find(item => item.slug === normalizedSlug);

  useEffect(() => {
    if (!feedbackModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFeedbackModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [feedbackModal]);

  useEffect(() => {
    const load = async () => {
      if (!slug) return;
      try {
        setLoading(true);
        const token = localStorage.getItem('token');
        setAuthenticated(Boolean(token));
        const apiSlug = normalizedSlug || getCanonicalTopicSlug(slug);
        const [topics, response] = await Promise.all([fetchPublicTopics().catch(() => defaultTopics), fetch(apiUrl(`/api/problems/${apiSlug}`))]);
        setCatalog(topics);
        const result = response.ok ? response : await fetch(apiUrl(`/api/problems/${slug}`));
        if (!result.ok) throw new Error('Failed to fetch problems');
        setProblems((await result.json()) || []);
        if (token) {
          const userResponse = await fetch(apiUrl('/api/auth/me'), { headers: { 'x-auth-token': token } });
          if (userResponse.ok) {
            const userData = await userResponse.json();
            setSolved(userData.solvedProblems?.map(String) || []);
            if (Array.isArray(userData.problemProgress)) {
              const pMap = new Map<number, ProblemProgressSummary>();
              for (const item of userData.problemProgress as UserProblemProgressItem[]) {
                pMap.set(Number(item.problemId), item);
              }
              setProgressMap(pMap);
            }
            setRevisions(userData.revisionProblems?.map(String) || []);
            
            const notesMap: Record<string, string> = {};
            userData.problemNotes?.forEach((n: any) => {
              notesMap[String(n.problemId)] = n.note;
            });
            setNotes(notesMap);
          } else {
            setAuthenticated(false);
            setAuthNotice('Your session has expired. Please log in again to save progress.');
          }
        }
      } catch (loadError) { console.error(loadError); setError('Could not load data. Please refresh.'); }
      finally { setLoading(false); }
    };
    load();
  }, [normalizedSlug, slug]);

  const toggleProblem = async (id: number) => {
    if (!authenticated) return;
    const value = String(id); const before = [...solved];
    setSolved(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
    try {
      const response = await fetch(apiUrl('/api/problems/sync'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-auth-token': localStorage.getItem('token') || '' }, body: JSON.stringify({ problemId: value }) });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        if (response.status === 401) {
          setAuthenticated(false);
          setAuthNotice(data?.msg || 'Your session has expired. Please log in again to save progress.');
        } else {
          setFeedbackModal({
            title: 'Verification Required',
            message: data?.msg || 'Could not save this update. Please try again.',
            variant: response.status === 403 ? 'warning' : 'error',
          });
        }
        throw new Error('Sync failed');
      }
      const updated = (await response.json()).map(String);
      setSolved(updated);
      const isNowSolved = updated.includes(value);
      if (!isNowSolved) {
        setProgressMap((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      }
      updateStoredUser((user) => ({
        ...user,
        solvedProblems: updated,
        verifiedProblemIds: isNowSolved
          ? user.verifiedProblemIds
          : (user.verifiedProblemIds || []).filter((pid) => pid !== value),
      }));
    } catch (syncError) { console.error(syncError); setSolved(before); }
  };

  const handleVerifyProblem = async (problem: Problem) => {
    if (!authenticated) return;
    const pid = problem.id;
    setPendingVerifyIds((prev) => new Set(prev).add(pid));
    setUnavailableVerifyIds((prev) => {
      const next = new Set(prev);
      next.delete(pid);
      return next;
    });

    try {
      const result = await verifyProblemCompletion(pid);
      if (result.verified) {
        const verifiedEntry: ProblemProgressSummary = {
          problemId: pid,
          personalCompletionStatus: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          leaderboardEligible: true,
          verifiedPlatforms: result.verifiedPlatforms || [],
          verifiedAt: result.verifiedAt || new Date().toISOString(),
        };
        setProgressMap((prev) => {
          const next = new Map(prev);
          next.set(pid, verifiedEntry);
          return next;
        });
        setSolved((curr) => (curr.includes(String(pid)) ? curr : [...curr, String(pid)]));
        updateStoredUser((user) => ({
          ...user,
          solvedProblems: user.solvedProblems?.includes(String(pid))
            ? user.solvedProblems
            : [...(user.solvedProblems || []), String(pid)],
          verifiedProblemIds: user.verifiedProblemIds?.includes(String(pid))
            ? user.verifiedProblemIds
            : [...(user.verifiedProblemIds || []), String(pid)],
        }));
        setFeedbackModal({
          title: problem.title,
          message: result.msg,
          variant: 'success',
        });
      } else {
        if (result.errorCode === 'PROVIDER_UNAVAILABLE' || result.errorCode === 'NETWORK_FAILURE') {
          setUnavailableVerifyIds((prev) => new Set(prev).add(pid));
        }
        setFeedbackModal({
          title: problem.title,
          message: formatSyncErrorMessage(result.errorCode, result.msg),
          variant:
            result.errorCode === 'NETWORK_FAILURE' || result.errorCode === 'PROVIDER_UNAVAILABLE'
              ? 'error'
              : 'warning',
          problemLink: problem.link,
        });
      }
    } catch {
      setUnavailableVerifyIds((prev) => new Set(prev).add(pid));
      setFeedbackModal({
        title: problem.title,
        message: formatSyncErrorMessage('NETWORK_FAILURE'),
        variant: 'error',
      });
    } finally {
      setPendingVerifyIds((prev) => {
        const next = new Set(prev);
        next.delete(pid);
        return next;
      });
    }
  };

  const toggleRevision = async (id: number) => {
    if (!authenticated) return;
    const value = String(id);
    const before = [...revisions];
    setRevisions(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
    try {
      const response = await fetch(apiUrl('/api/problems/sync-revision'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': localStorage.getItem('token') || '' },
        body: JSON.stringify({ problemId: value })
      });
      if (!response.ok) throw new Error('Sync failed');
      const updated = (await response.json()).map(String);
      setRevisions(updated);
    } catch (error) {
      console.error(error);
      setRevisions(before);
      setFeedbackModal({
        title: 'Sync Error',
        message: 'Could not sync revision status.',
        variant: 'error',
      });
    }
  };

  const saveNote = async () => {
    if (!authenticated || !editingNote) return;
    const { id, text } = editingNote;
    const beforeNotes = { ...notes };
    
    setNotes(prev => {
      const next = { ...prev };
      if (!text.trim()) delete next[id];
      else next[id] = text;
      return next;
    });
    setEditingNote(null);

    try {
      const response = await fetch(apiUrl('/api/problems/sync-note'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': localStorage.getItem('token') || '' },
        body: JSON.stringify({ problemId: id, note: text })
      });
      if (!response.ok) throw new Error('Sync failed');
      
      const updatedNotes = await response.json();
      const notesMap: Record<string, string> = {};
      updatedNotes.forEach((n: any) => {
        notesMap[String(n.problemId)] = n.note;
      });
      setNotes(notesMap);
    } catch (error) {
      console.error(error);
      setNotes(beforeNotes);
      setFeedbackModal({
        title: 'Save Error',
        message: 'Could not save note.',
        variant: 'error',
      });
    }
  };

  const stats = useMemo(() => {
    const count = (level?: string) => { const list = level ? problems.filter(item => item.difficulty === level) : problems; return { total: list.length, solved: list.filter(item => solved.includes(String(item.id))).length }; };
    const verifiedCount = problems.filter((item) => {
      const p = progressMap.get(item.id);
      return Boolean(p && p.leaderboardEligible && p.verificationStatus === 'VERIFIED');
    }).length;
    return { Total: count(), Easy: count('Easy'), Medium: count('Medium'), Hard: count('Hard'), verifiedCount };
  }, [problems, solved, progressMap]);
  
  const visible = problems.filter(item => {
    if (filter !== 'All' && item.difficulty !== filter) return false;
    if (statusFilter === 'unsolved' && solved.includes(String(item.id))) return false;
    if (statusFilter === 'revision' && !revisions.includes(String(item.id))) return false;
    if (searchQuery.trim() && !item.title.toLowerCase().includes(searchQuery.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="page-shell">
      <AnimatedBackground />
      
      {/* Topic Header & Progress Cards */}
      <header className="sticky top-[64px] sm:top-[68px] z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/85 backdrop-blur-md">
        <div className="page-wrap py-3.5 sm:py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6">
            {/* Left: Back button + Title ("Learning track") */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <Link 
                to="/topics" 
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] shrink-0 shadow-[var(--shadow-xs)]"
                title="Back to all topics"
              >
                <ArrowLeft size={16} />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">Learning track</p>
                  {topic?.difficulty && (
                    <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                      {topic.difficulty}
                    </span>
                  )}
                </div>
                <h1 className="mt-0.5 flex items-center gap-2 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--text-primary)] capitalize truncate">
                  {topic && (
                    <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)] shrink-0">
                      {getTopicIcon(topic.iconKey, 18)}
                    </span>
                  )}
                  <span className="truncate">{topic?.name || normalizedSlug.replace(/-/g, ' ')}</span>
                </h1>
              </div>
            </div>

            {/* In Front of "Learning track": 4 Redesigned Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 w-full lg:w-auto lg:flex-1 lg:max-w-[620px] xl:max-w-[700px] 2xl:max-w-[760px] lg:ml-auto">
              <StatCard label="TOTAL" solved={stats.Total.solved} verified={stats.verifiedCount} total={stats.Total.total} variant="total" />
              <StatCard label="EASY" solved={stats.Easy.solved} total={stats.Easy.total} variant="easy" />
              <StatCard label="MEDIUM" solved={stats.Medium.solved} total={stats.Medium.total} variant="medium" />
              <StatCard label="HARD" solved={stats.Hard.solved} total={stats.Hard.total} variant="hard" />
            </div>
          </div>
        </div>
      </header>

      <main className="page-wrap py-8">
        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]" />)}
          </div>
        )}
        
        {error && (
          <div className="py-24 text-center text-rose-500">
            <AlertCircle className="mx-auto mb-3" />
            <p className="font-bold">{error}</p>
          </div>
        )}
        
        {!loading && !authenticated && !error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
            <div className="flex items-center gap-3">
              <Lock size={18} className="text-[var(--text-muted)] shrink-0" />
              <p><strong>Track your progress.</strong> {authNotice || 'Log in to save completed problems permanently.'}</p>
            </div>
            <Link to="/login" className="button-primary !py-1.5 !px-3.5 text-xs font-semibold shrink-0">
              Log in
            </Link>
          </div>
        )}
        
        {!loading && !error && (
          <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--border-subtle)] p-3">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <Filter size={16} className="ml-1 mr-1 text-[var(--text-muted)] shrink-0" />
                {(['All', 'Easy', 'Medium', 'Hard'] as const).map(level => (
                  <button 
                    key={level} 
                    onClick={() => setFilter(level)} 
                    className={`rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors shrink-0 ${
                      filter === level 
                        ? 'bg-[var(--text-primary)] text-[var(--text-inverted)]' 
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    {level}
                  </button>
                ))}
                {authenticated && (
                  <>
                    <span className="mx-1 h-4 w-px bg-[var(--border-subtle)] shrink-0" />
                    {(['all', 'unsolved', 'revision'] as const).map(mode => (
                      <button
                        key={mode}
                        onClick={() => setStatusFilter(mode)}
                        className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors shrink-0 ${
                          statusFilter === mode
                            ? 'bg-[var(--accent-surface)] text-[var(--text-primary)] border border-[var(--border-default)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                        }`}
                      >
                        {mode === 'all' ? 'All Status' : mode === 'revision' ? 'Revision' : 'Unsolved'}
                      </button>
                    ))}
                  </>
                )}
              </div>

              <label className="relative block w-full md:w-64 shrink-0">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search problems..."
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] py-1.5 pl-9 pr-3 text-xs sm:text-sm outline-none transition-colors focus:border-[var(--border-strong)]"
                />
              </label>
            </div>
            
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[var(--border-subtle)]">
              {visible.length ? visible.map((problem, index) => {
                const requiresVerify = requiresExternalVerificationForProblem(problem);
                const resolved = resolveProblemCompletionState(
                  problem.id,
                  solved,
                  progressMap,
                  pendingVerifyIds,
                  unavailableVerifyIds,
                  requiresVerify
                );
                const complete = resolved.state === 'VERIFIED' || resolved.state === 'SELF_REPORTED';
                const isVerified = resolved.state === 'VERIFIED';
                const isPending = resolved.state === 'PENDING';
                const isUnavailable = resolved.state === 'UNAVAILABLE';
                const isRevision = revisions.includes(String(problem.id));
                const hasNote = !!notes[String(problem.id)];
                const handleCheckAction = () => {
                  if (requiresVerify) {
                    if (isVerified || complete) {
                      toggleProblem(problem.id);
                    } else {
                      handleVerifyProblem(problem);
                    }
                    return;
                  }
                  toggleProblem(problem.id);
                };
                return (
                  <div key={problem.id} className={`p-4 space-y-3 ${complete ? 'bg-[var(--bg-surface-muted)]/40 opacity-90' : ''}`}>
                    <div className="flex items-start gap-3">
                      <button
                        onClick={handleCheckAction}
                        disabled={!authenticated || isPending}
                        title={resolved.tooltip}
                        aria-label={
                          requiresVerify && !isVerified && !complete
                            ? `Verify ${problem.title} solution`
                            : `Mark ${problem.title} as solved`
                        }
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                          isPending
                            ? 'border-amber-500/60 bg-amber-500/10 text-amber-500'
                            : isVerified
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : isUnavailable
                                ? 'border-amber-500 bg-amber-500/15 text-amber-600'
                                : complete
                                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                                  : requiresVerify
                                    ? 'border-amber-500/50 text-amber-500/70 hover:border-emerald-500'
                                    : 'border-[var(--border-strong)] text-transparent'
                        } ${!authenticated ? 'cursor-not-allowed opacity-50' : ''}`}
                      >
                        {isPending ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : isVerified ? (
                          <ShieldCheck size={12} strokeWidth={2.5} />
                        ) : isUnavailable ? (
                          <ShieldAlert size={12} />
                        ) : complete ? (
                          <Check size={12} strokeWidth={3} />
                        ) : requiresVerify ? (
                          <ShieldCheck size={11} />
                        ) : (
                          <Check size={12} strokeWidth={3} />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <a
                          href={problem.link}
                          target="_blank"
                          rel="noreferrer"
                          className={`block text-sm font-semibold leading-snug ${
                            complete ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {index + 1}. {problem.title}
                        </a>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${difficultyStyle[problem.difficulty]}`}>
                            {problem.difficulty}
                          </span>
                          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${resolveProblemPlatformInfo(problem.link, problem.externalReferences).badgeClass}`}>
                            <Globe size={10} />
                            {resolveProblemPlatformInfo(problem.link, problem.externalReferences).name}
                          </span>
                          {isVerified && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <ShieldCheck size={10} /> Verified
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 ml-auto">
                            {authenticated && requiresVerify && !isVerified && (
                              <button
                                type="button"
                                onClick={() => handleVerifyProblem(problem)}
                                disabled={isPending}
                                title="Verify external accepted submission"
                                aria-label={`Verify ${problem.title}`}
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-base)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-emerald-500/50 hover:text-emerald-600"
                              >
                                {isPending ? <Loader2 size={11} className="animate-spin" /> : <ShieldCheck size={11} />}
                                <span>Verify</span>
                              </button>
                            )}
                            <button
                              onClick={() => setEditingNote({ id: String(problem.id), text: notes[String(problem.id)] || '' })}
                              disabled={!authenticated}
                              aria-label="Edit Note"
                              className={`p-1 text-[var(--text-muted)] ${!authenticated ? 'opacity-50' : ''}`}
                            >
                              <FileText size={16} className={hasNote ? 'text-blue-500 fill-blue-500/20' : ''} />
                            </button>
                            <button
                              onClick={() => toggleRevision(problem.id)}
                              disabled={!authenticated}
                              aria-label="Mark for Revision"
                              className={`p-1 text-[var(--text-muted)] ${!authenticated ? 'opacity-50' : ''}`}
                            >
                              <Star size={16} className={isRevision ? 'text-yellow-500 fill-yellow-500' : ''} />
                            </button>
                            <Resource href={problem.videoSolutionUrl || problem.tutorialLink || `https://www.google.com/search?q=${encodeURIComponent(`${problem.title} tutorial`)}`} label="Tutorial" Icon={Youtube} />
                            <Resource href={`/problem/${problem.id}/solution`} label="Code" Icon={Code2} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }) : (
                <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                  No problems found for this filter.
                </div>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed text-left">
                <colgroup>
                  <col className="w-[5%]" />
                  <col className="w-[5%]" />
                  <col className="w-[38%]" />
                  <col className="w-[8%]" />
                  <col className="w-[8%]" />
                  <col className="w-[15%]" />
                  <col className="w-[10%]" />
                  <col className="w-[11%]" />
                </colgroup>
                <thead className="bg-[var(--bg-surface-muted)] text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)]">#</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)]">Done</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)]">Problem</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)] text-center">Notes</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)] text-center">Revise</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)] text-center">Platform</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)] text-center">Level</th>
                    <th className="px-5 py-3 border-b border-[var(--border-subtle)] text-center">Resources</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visible.length ? visible.map((problem, index) => {
                    const requiresVerify = requiresExternalVerificationForProblem(problem);
                    const resolved = resolveProblemCompletionState(
                      problem.id,
                      solved,
                      progressMap,
                      pendingVerifyIds,
                      unavailableVerifyIds,
                      requiresVerify
                    );
                    return (
                      <ProblemRow
                        key={problem.id}
                        problem={problem}
                        index={index}
                        requiresVerification={requiresVerify}
                        completion={resolved}
                        isRevision={revisions.includes(String(problem.id))}
                        hasNote={!!notes[String(problem.id)]}
                        authenticated={authenticated}
                        onToggle={toggleProblem}
                        onVerify={handleVerifyProblem}
                        onToggleRevision={toggleRevision}
                        onEditNote={() => setEditingNote({ id: String(problem.id), text: notes[String(problem.id)] || '' })}
                      />
                    );
                  }) : (
                    <tr>
                      <td colSpan={8} className="py-14 text-center text-sm text-[var(--text-muted)]">
                        No problems found for this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <Footer />
      
      {editingNote && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-[var(--text-primary)]">Problem Notes</h3>
              <button onClick={() => setEditingNote(null)} className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors">
                <X size={20} />
              </button>
            </div>
            <textarea
              value={editingNote.text}
              onChange={(e) => setEditingNote({ ...editingNote, text: e.target.value })}
              placeholder="Write your notes here..."
              className="min-h-[150px] w-full resize-y rounded-xl border border-[var(--border-strong)] bg-[var(--bg-base)] p-3 text-[var(--text-primary)] outline-none focus:border-blue-500 transition-colors"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => setEditingNote(null)} className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-colors">Cancel</button>
              <button onClick={saveNote} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors">Save Note</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {feedbackModal && createPortal(
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setFeedbackModal(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="verification-feedback-title"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                    feedbackModal.variant === 'success'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500'
                      : feedbackModal.variant === 'warning'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-500'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {feedbackModal.variant === 'success' ? (
                    <ShieldCheck size={20} />
                  ) : feedbackModal.variant === 'warning' ? (
                    <ShieldAlert size={20} />
                  ) : (
                    <AlertCircle size={20} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {feedbackModal.variant === 'success'
                      ? 'Verification Complete'
                      : feedbackModal.variant === 'warning'
                        ? 'Verification Notice'
                        : 'Verification Failed'}
                  </p>
                  <h3
                    id="verification-feedback-title"
                    className="text-base font-bold text-[var(--text-primary)] truncate"
                  >
                    {feedbackModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                aria-label="Close popup"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
              {feedbackModal.message}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              {feedbackModal.problemLink && (
                <a
                  href={feedbackModal.problemLink}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setFeedbackModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-base)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors"
                >
                  <span>Solve Problem</span>
                  <ExternalLink size={13} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="button-primary !px-5 !py-2 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

const ProblemRow = ({
  problem,
  index,
  requiresVerification,
  completion,
  isRevision,
  hasNote,
  authenticated,
  onToggle,
  onVerify,
  onToggleRevision,
  onEditNote,
}: {
  problem: Problem;
  index: number;
  requiresVerification: boolean;
  completion: ReturnType<typeof resolveProblemCompletionState>;
  isRevision: boolean;
  hasNote: boolean;
  authenticated: boolean;
  onToggle: (id: number) => void;
  onVerify: (problem: Problem) => void;
  onToggleRevision: (id: number) => void;
  onEditNote: () => void;
}) => {
  const complete = completion.state === 'VERIFIED' || completion.state === 'SELF_REPORTED';
  const isVerified = completion.state === 'VERIFIED';
  const isPending = completion.state === 'PENDING';
  const isUnavailable = completion.state === 'UNAVAILABLE';
  const platformInfo = resolveProblemPlatformInfo(problem.link, problem.externalReferences);

  const handleAction = () => {
    if (requiresVerification) {
      if (isVerified || complete) {
        onToggle(problem.id);
      } else {
        onVerify(problem);
      }
      return;
    }
    onToggle(problem.id);
  };

  return (
    <tr className={`transition-colors ${complete ? 'bg-[var(--bg-surface-muted)]/50 opacity-90' : 'hover:bg-[var(--bg-surface-hover)]'}`}>
      <td className="px-5 py-4 font-mono text-xs text-[var(--text-muted)]">{index + 1}</td>
      <td className="px-5 py-4">
        <button
          onClick={handleAction}
          disabled={!authenticated || isPending}
          title={completion.tooltip}
          aria-label={
            requiresVerification && !isVerified && !complete
              ? `Verify ${problem.title} solution`
              : `Mark ${problem.title} as solved`
          }
          className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
            isPending
              ? 'border-amber-500/60 bg-amber-500/10 text-amber-500'
              : isVerified
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : isUnavailable
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600'
                  : complete
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                    : requiresVerification
                      ? 'border-amber-500/50 text-amber-500/70 hover:border-emerald-500 hover:text-emerald-600'
                      : 'border-[var(--border-strong)] text-transparent hover:border-[var(--text-secondary)]'
          } ${!authenticated ? 'cursor-not-allowed opacity-50' : ''}`}
        >
          {isPending ? (
            <Loader2 size={11} className="animate-spin" />
          ) : isVerified ? (
            <ShieldCheck size={12} strokeWidth={2.5} />
          ) : isUnavailable ? (
            <ShieldAlert size={12} />
          ) : complete ? (
            <Check size={12} strokeWidth={3} />
          ) : requiresVerification ? (
            <ShieldCheck size={11} />
          ) : (
            <Check size={12} strokeWidth={3} />
          )}
        </button>
      </td>
      <td className="px-5 py-4">
        <a
          href={problem.link}
          target="_blank"
          rel="noreferrer"
          className={`block truncate font-medium transition-colors ${
            complete ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)] hover:text-[var(--text-secondary)]'
          }`}
        >
          {problem.title}
        </a>
      </td>
      <td className="px-5 py-4 text-center">
        <button onClick={onEditNote} disabled={!authenticated} aria-label="Edit Note" className={`text-[var(--text-muted)] hover:text-blue-500 transition-colors ${!authenticated ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <FileText size={18} className={hasNote ? 'text-blue-500 fill-blue-500/20' : ''} />
        </button>
      </td>
      <td className="px-5 py-4 text-center">
        <button onClick={() => onToggleRevision(problem.id)} disabled={!authenticated} aria-label="Mark for Revision" className={`text-[var(--text-muted)] hover:text-yellow-500 transition-colors ${!authenticated ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <Star size={18} className={isRevision ? 'text-yellow-500 fill-yellow-500' : ''} />
        </button>
      </td>
      <td className="px-3 py-4 text-center">
        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${platformInfo.badgeClass}`}>
          <Globe size={11} />
          {platformInfo.name}
        </span>
      </td>
      <td className="px-5 py-4 text-center">
        <span className={`inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium ${difficultyStyle[problem.difficulty]}`}>
          {problem.difficulty}
        </span>
      </td>
      <td className="px-5 py-4 text-center">
        <div className="inline-flex w-full justify-center gap-1">
          {authenticated && requiresVerification && !isVerified && (
            <button
              type="button"
              onClick={() => onVerify(problem)}
              disabled={isPending}
              title="Verify accepted submission"
              aria-label={`Verify ${problem.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-emerald-500/10 hover:text-emerald-600 transition-colors disabled:opacity-50"
            >
              {isPending ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            </button>
          )}
          <Resource href={problem.videoSolutionUrl || problem.tutorialLink || `https://www.google.com/search?q=${encodeURIComponent(`${problem.title} tutorial`)}`} label="Tutorial" Icon={Youtube} />
          <Resource href={`/problem/${problem.id}/solution`} label="Code" Icon={Code2} />
        </div>
      </td>
    </tr>
  );
};

const Resource = ({ href, label, Icon, highlight }: { href: string; label: string; Icon: typeof Youtube; highlight?: boolean }) => (
  <a 
    href={href} 
    target={href.startsWith('http') ? '_blank' : undefined} 
    rel={href.startsWith('http') ? 'noreferrer' : undefined} 
    title={label} 
    className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
      highlight
        ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 hover:text-amber-700 dark:hover:text-amber-300'
        : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]'
    }`}
  >
    <Icon size={14} />
  </a>
);

interface StatCardProps {
  label: string;
  solved: number;
  verified?: number;
  total: number;
  variant: 'total' | 'easy' | 'medium' | 'hard';
}

const variantConfig: Record<
  StatCardProps['variant'],
  { pillClass: string; barClass: string }
> = {
  total: {
    pillClass:
      'text-amber-600 bg-amber-500/10 border-amber-500/30 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/30',
    barClass: 'bg-amber-500',
  },
  easy: {
    pillClass:
      'text-emerald-600 bg-emerald-500/10 border-emerald-500/30 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/30',
    barClass: 'bg-emerald-500',
  },
  medium: {
    pillClass:
      'text-amber-600 bg-amber-500/10 border-amber-500/30 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/30',
    barClass: 'bg-amber-500',
  },
  hard: {
    pillClass:
      'text-rose-600 bg-rose-500/10 border-rose-500/30 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/30',
    barClass: 'bg-rose-500',
  },
};

const StatCard: React.FC<StatCardProps> = ({ label, solved, verified, total, variant }) => {
  const percentage = total > 0 ? Math.round((solved / total) * 100) : 0;
  const config = variantConfig[variant];

  return (
    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 sm:px-3 sm:py-2.5 shadow-[var(--shadow-xs)] transition-all hover:border-[var(--border-default)]">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Label and Count (TOTAL 0 / 31) */}
        <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
            {label}
          </span>
          <div className="flex items-baseline gap-0.5 sm:gap-1 text-[var(--text-primary)] leading-none shrink-0">
            <span className="text-base sm:text-lg font-black tracking-tight">
              {solved}
            </span>
            <span className="text-[10px] sm:text-xs font-semibold text-[var(--text-muted)]">
              / {total}
            </span>
          </div>
        </div>

        {/* Right: Rounded Pill Badge with Percentage (0%) */}
        <div className={`rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold border shrink-0 ${config.pillClass}`}>
          {percentage}%
        </div>
      </div>

      {/* Full-width horizontal progress bar */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800/90">
        <div
          className={`h-full rounded-full ${config.barClass} transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {typeof verified === 'number' && (
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{verified} verified</span>
          <span>{Math.max(0, solved - verified)} manual</span>
        </div>
      )}
    </div>
  );
};

export default TopicPage;
