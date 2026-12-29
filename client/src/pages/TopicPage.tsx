import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ExternalLink, LogIn, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Footer from '../components/Footer';
import { CompletionLegend } from '../components/topic-detail/CompletionLegend';
import { ProblemEmptyState } from '../components/topic-detail/ProblemEmptyState';
import { ProblemMobileCard } from '../components/topic-detail/ProblemMobileCard';
import { ProblemNotesDrawer } from '../components/topic-detail/ProblemNotesDrawer';
import { ProblemTable, type TopicProblemRowItem } from '../components/topic-detail/ProblemTable';
import { ProblemTableSkeleton } from '../components/topic-detail/ProblemTableSkeleton';
import { ProblemToolbar, type TopicDifficultyFilter } from '../components/topic-detail/ProblemToolbar';
import { TopicDetailHeader } from '../components/topic-detail/TopicDetailHeader';
import { apiUrl } from '../config';
import { useToast } from '../contexts/ToastContext';
import { defaultTopics, type TopicDefinition } from '../data/topics';
import {
    AUTH_STATE_EVENT,
    getStoredUser,
    updateStoredUser,
    type UserProblemProgressItem,
} from '../utils/auth';
import { verifyProblemCompletion } from '../utils/codingProfilesApi';
import { resolveProblemPlatformInfo } from '../utils/platformProfiles';
import { getProblemDisplayStatus } from '../utils/problemStatus';
import { fetchPublicTopics } from '../utils/topicApi';
import {
    calculateTopicProgress,
    filterTopicProblems,
    findMostRecentSolvedInTopic,
    selectNextUnsolvedInTopic,
    type TopicCompletionFilter,
} from '../utils/topicDetailUtils';
import { getCanonicalTopicSlug } from '../utils/topics';
import {
    formatSyncErrorMessage,
    requiresExternalVerificationForProblem,
    resolveProblemCompletionState,
    type ProblemProgressSummary,
} from '../utils/verification';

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

interface FeedbackModalState {
    title: string;
    message: string;
    variant: 'success' | 'warning' | 'error';
    problemLink?: string;
    errorCode?: string;
}

const formatSlugFallbackName = (slugValue: string): string =>
    slugValue
        .split(/[-_]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');

const TopicPage: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const { success: toastSuccess, error: toastError } = useToast();

    const normalizedSlug = getCanonicalTopicSlug(slug || '');

    const [problems, setProblems] = useState<Problem[]>([]);
    const [catalog, setCatalog] = useState<TopicDefinition[]>(defaultTopics);
    const [solved, setSolved] = useState<string[]>([]);
    const [progressMap, setProgressMap] = useState<Map<number, ProblemProgressSummary>>(() => new Map());
    const [pendingVerifyIds, setPendingVerifyIds] = useState<Set<number>>(() => new Set());
    const [updatingIds, setUpdatingIds] = useState<Set<number>>(() => new Set());
    const [unavailableVerifyIds, setUnavailableVerifyIds] = useState<Set<number>>(() => new Set());
    const [pendingRevisionIds, setPendingRevisionIds] = useState<Set<number>>(() => new Set());
    const [revisions, setRevisions] = useState<string[]>([]);
    const [notes, setNotes] = useState<Record<string, string>>({});

    const [activeNoteProblemId, setActiveNoteProblemId] = useState<number | null>(null);
    const noteTriggerRef = useRef<HTMLElement | null>(null);

    const [loading, setLoading] = useState(true);
    const [progressLoading, setProgressLoading] = useState(Boolean(localStorage.getItem('token')));
    const [error, setError] = useState('');
    const [authNotice, setAuthNotice] = useState('');
    const [authenticated, setAuthenticated] = useState(Boolean(localStorage.getItem('token')));
    const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(null);

    const [difficultyFilter, setDifficultyFilter] = useState<TopicDifficultyFilter>('All');
    const [statusFilter, setStatusFilter] = useState<TopicCompletionFilter>('all');
    const [revisionOnly, setRevisionOnly] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const [pendingScrollProblemId, setPendingScrollProblemId] = useState<number | null>(null);
    const [highlightedProblemId, setHighlightedProblemId] = useState<number | null>(null);
    const highlightTimerRef = useRef<number | null>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const topic = useMemo(
        () => catalog.find((item) => item.slug === normalizedSlug),
        [catalog, normalizedSlug]
    );

    const topicDisplayName = topic?.name || formatSlugFallbackName(normalizedSlug || 'topic');

    const loadUserProgress = useCallback(async (token: string | null) => {
        if (!token) {
            setAuthenticated(false);
            setProgressLoading(false);
            setSolved([]);
            setProgressMap(new Map());
            setRevisions([]);
            setNotes({});
            return;
        }

        setAuthenticated(true);
        setProgressLoading(true);
        try {
            const userResponse = await fetch(apiUrl('/api/auth/me'), {
                headers: { 'x-auth-token': token },
            });
            if (userResponse.ok) {
                const userData = await userResponse.json();
                setSolved(userData.solvedProblems?.map(String) || []);
                if (Array.isArray(userData.problemProgress)) {
                    const pMap = new Map<number, ProblemProgressSummary>();
                    for (const item of userData.problemProgress as UserProblemProgressItem[]) {
                        pMap.set(Number(item.problemId), item);
                    }
                    setProgressMap(pMap);
                } else {
                    setProgressMap(new Map());
                }
                setRevisions(userData.revisionProblems?.map(String) || []);

                const notesMap: Record<string, string> = {};
                if (Array.isArray(userData.problemNotes)) {
                    userData.problemNotes.forEach((n: { problemId?: string | number; note?: string }) => {
                        if (n && n.problemId !== undefined && typeof n.note === 'string') {
                            notesMap[String(n.problemId)] = n.note;
                        }
                    });
                }
                setNotes(notesMap);
                setAuthNotice('');
            } else {
                setAuthenticated(false);
                setAuthNotice('Your session has expired. Please log in again to save progress.');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setProgressLoading(false);
        }
    }, []);

    // Load public topic metadata, topic problems, and user progress
    useEffect(() => {
        let active = true;
        const load = async () => {
            if (!slug) return;
            try {
                setLoading(true);
                setError('');
                const token = localStorage.getItem('token');
                const apiSlug = normalizedSlug || getCanonicalTopicSlug(slug);
                const [topics, response] = await Promise.all([
                    fetchPublicTopics().catch(() => defaultTopics),
                    fetch(apiUrl(`/api/problems/${apiSlug}`)),
                ]);
                if (!active) return;

                setCatalog(topics);
                const result = response.ok ? response : await fetch(apiUrl(`/api/problems/${slug}`));
                if (!result.ok) throw new Error('Failed to fetch problems');
                const loadedProblems: Problem[] = (await result.json()) || [];
                if (!active) return;

                setProblems(loadedProblems);
                await loadUserProgress(token);
            } catch (loadError) {
                if (!active) return;
                console.error(loadError);
                setError('Could not load problems for this track. Please refresh.');
                setProgressLoading(false);
            } finally {
                if (active) setLoading(false);
            }
        };

        void load();
        return () => {
            active = false;
        };
    }, [normalizedSlug, slug, loadUserProgress]);

    // Stay in sync when authentication state switches in navbar or another tab
    useEffect(() => {
        const handleAuthSync = () => {
            const token = localStorage.getItem('token');
            void loadUserProgress(token);
        };

        const handleStorage = (event: StorageEvent) => {
            if (event.key === 'token' || event.key === 'user') {
                handleAuthSync();
            }
        };

        window.addEventListener(AUTH_STATE_EVENT, handleAuthSync);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener(AUTH_STATE_EVENT, handleAuthSync);
            window.removeEventListener('storage', handleStorage);
        };
    }, [loadUserProgress]);

    useEffect(() => {
        return () => {
            if (highlightTimerRef.current) {
                clearTimeout(highlightTimerRef.current);
            }
        };
    }, []);

    // Keyboard shortcut '/' to focus search input when safe
    useEffect(() => {
        const handleGlobalKey = (event: KeyboardEvent) => {
            if (
                event.key !== '/' ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                activeNoteProblemId !== null ||
                feedbackModal !== null
            ) {
                return;
            }
            const target = event.target as HTMLElement | null;
            if (target) {
                const tag = target.tagName;
                if (
                    tag === 'INPUT' ||
                    tag === 'TEXTAREA' ||
                    tag === 'SELECT' ||
                    target.isContentEditable
                ) {
                    return;
                }
            }
            event.preventDefault();
            searchInputRef.current?.focus();
        };

        window.addEventListener('keydown', handleGlobalKey);
        return () => window.removeEventListener('keydown', handleGlobalKey);
    }, [activeNoteProblemId, feedbackModal]);

    // Close feedback modal on Escape
    useEffect(() => {
        if (!feedbackModal) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setFeedbackModal(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [feedbackModal]);

    // Handle URL query params (?resumeProblem= & ?status=revision)
    useEffect(() => {
        if (loading || problems.length === 0) return;

        const resumeRaw = searchParams.get('resumeProblem');
        const requestedStatus = searchParams.get('status');

        if (requestedStatus === 'revision') {
            setRevisionOnly(true);
        }

        if (!resumeRaw) {
            if (requestedStatus) {
                const nextParams = new URLSearchParams(searchParams);
                nextParams.delete('status');
                setSearchParams(nextParams, { replace: true });
            }
            return;
        }

        const targetId = Number(resumeRaw);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('resumeProblem');
        nextParams.delete('status');
        setSearchParams(nextParams, { replace: true });

        if (!Number.isInteger(targetId) || targetId <= 0) return;

        const targetProblem = problems.find((p) => Number(p.id) === targetId);
        if (!targetProblem) return;

        if (difficultyFilter !== 'All' && targetProblem.difficulty !== difficultyFilter) {
            setDifficultyFilter('All');
        }
        if (requestedStatus !== 'revision') {
            if (revisionOnly && !revisions.includes(String(targetId))) {
                setRevisionOnly(false);
            }
            if (statusFilter !== 'all') {
                setStatusFilter('all');
            }
        }
        if (
            searchQuery.trim() &&
            !targetProblem.title.toLowerCase().includes(searchQuery.trim().toLowerCase()) &&
            !String(targetProblem.id).includes(searchQuery.trim())
        ) {
            setSearchQuery('');
        }

        setPendingScrollProblemId(targetId);
    }, [
        loading,
        problems,
        searchParams,
        setSearchParams,
        difficultyFilter,
        statusFilter,
        revisionOnly,
        searchQuery,
        revisions,
    ]);

    // Scroll to and temporarily highlight target row once visible
    useEffect(() => {
        if (pendingScrollProblemId === null) return undefined;

        const targetId = pendingScrollProblemId;
        const rafId = requestAnimationFrame(() => {
            const candidates = Array.from(
                document.querySelectorAll<HTMLElement>(`[data-problem-id="${targetId}"]`)
            );
            const visibleTarget =
                candidates.find((el) => el.getClientRects().length > 0) || candidates[0];

            if (!visibleTarget) return;

            const prefersReduced =
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

            visibleTarget.scrollIntoView({
                behavior: prefersReduced ? 'auto' : 'smooth',
                block: 'center',
            });
            setHighlightedProblemId(targetId);
            setPendingScrollProblemId(null);

            if (highlightTimerRef.current) {
                clearTimeout(highlightTimerRef.current);
            }
            highlightTimerRef.current = window.setTimeout(() => {
                setHighlightedProblemId((curr) => (curr === targetId ? null : curr));
            }, 3000);
        });

        return () => cancelAnimationFrame(rafId);
    }, [pendingScrollProblemId, problems, difficultyFilter, statusFilter, revisionOnly, searchQuery]);

    const toggleProblem = useCallback(
        async (id: number) => {
            if (!authenticated) {
                toastError('Please sign in to save your problem progress.');
                return;
            }
            if (updatingIds.has(id) || pendingVerifyIds.has(id)) return;

            const value = String(id);
            const before = [...solved];
            const optimisticSolved = before.includes(value)
                ? before.filter((item) => item !== value)
                : [...before, value];

            setUpdatingIds((prev) => new Set(prev).add(id));
            setSolved(optimisticSolved);

            try {
                const response = await fetch(apiUrl('/api/problems/sync'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-auth-token': localStorage.getItem('token') || '',
                    },
                    body: JSON.stringify({ problemId: value }),
                });
                if (!response.ok) {
                    const data = await response.json().catch(() => null);
                    if (response.status === 401) {
                        setAuthenticated(false);
                        setAuthNotice(
                            data?.msg || 'Your session has expired. Please log in again to save progress.'
                        );
                    } else {
                        setFeedbackModal({
                            title: 'Verification Required',
                            message: data?.msg || 'Could not save this update. Please try again.',
                            variant: response.status === 403 ? 'warning' : 'error',
                            errorCode: data?.errorCode,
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

                updateStoredUser((user) => {
                    const prevHistory = Array.isArray(user.solvedHistory) ? user.solvedHistory : [];
                    const nextHistory = isNowSolved
                        ? [
                              ...prevHistory.filter((h) => String(h?.problemId) !== value),
                              { problemId: value, solvedAt: new Date().toISOString() },
                          ]
                        : prevHistory.filter((h) => String(h?.problemId) !== value);

                    return {
                        ...user,
                        solvedProblems: updated,
                        solvedHistory: nextHistory,
                        verifiedProblemIds: isNowSolved
                            ? user.verifiedProblemIds
                            : (user.verifiedProblemIds || []).filter((pid) => pid !== value),
                    };
                });

                toastSuccess(isNowSolved ? 'Problem marked as done' : 'Problem progress cleared');
            } catch (syncError) {
                console.error(syncError);
                setSolved(before);
            } finally {
                setUpdatingIds((prev) => {
                    const next = new Set(prev);
                    next.delete(id);
                    return next;
                });
            }
        },
        [authenticated, updatingIds, pendingVerifyIds, solved, toastSuccess, toastError]
    );

    const handleVerifyProblem = useCallback(
        async (problemId: number) => {
            const problem = problems.find((p) => Number(p.id) === Number(problemId));
            if (!problem) return;

            if (!authenticated) {
                toastError('Please sign in to verify submissions.');
                return;
            }
            if (pendingVerifyIds.has(problemId) || updatingIds.has(problemId)) return;

            setPendingVerifyIds((prev) => new Set(prev).add(problemId));
            setUnavailableVerifyIds((prev) => {
                const next = new Set(prev);
                next.delete(problemId);
                return next;
            });

            try {
                const result = await verifyProblemCompletion(problemId);
                if (result.verified) {
                    const verifiedEntry: ProblemProgressSummary = {
                        problemId,
                        personalCompletionStatus: 'VERIFIED',
                        verificationStatus: 'VERIFIED',
                        leaderboardEligible: true,
                        verifiedPlatforms: result.verifiedPlatforms || [],
                        verifiedAt: result.verifiedAt || new Date().toISOString(),
                    };

                    setProgressMap((prev) => {
                        const next = new Map(prev);
                        next.set(problemId, verifiedEntry);
                        return next;
                    });
                    setSolved((curr) =>
                        curr.includes(String(problemId)) ? curr : [...curr, String(problemId)]
                    );

                    updateStoredUser((user) => {
                        const verifiedIso = verifiedEntry.verifiedAt || new Date().toISOString();
                        const dayKey = verifiedIso.split('T')[0];
                        const prevHistory = Array.isArray(user.solvedHistory)
                            ? user.solvedHistory
                            : [];
                        const hasSameDay = prevHistory.some(
                            (h) =>
                                String(h?.problemId) === String(problemId) &&
                                typeof h?.solvedAt === 'string' &&
                                h.solvedAt.split('T')[0] === dayKey
                        );

                        return {
                            ...user,
                            solvedProblems: user.solvedProblems?.includes(String(problemId))
                                ? user.solvedProblems
                                : [...(user.solvedProblems || []), String(problemId)],
                            solvedHistory: hasSameDay
                                ? prevHistory
                                : [
                                      ...prevHistory,
                                      { problemId: String(problemId), solvedAt: verifiedIso },
                                  ],
                            verifiedProblemIds: user.verifiedProblemIds?.includes(String(problemId))
                                ? user.verifiedProblemIds
                                : [...(user.verifiedProblemIds || []), String(problemId)],
                        };
                    });

                    setFeedbackModal({
                        title: problem.title,
                        message: result.msg,
                        variant: 'success',
                    });
                    toastSuccess(`Verified: ${problem.title}`);
                } else {
                    if (
                        result.errorCode === 'PROVIDER_UNAVAILABLE' ||
                        result.errorCode === 'NETWORK_FAILURE'
                    ) {
                        setUnavailableVerifyIds((prev) => new Set(prev).add(problemId));
                    }
                    setFeedbackModal({
                        title: problem.title,
                        message: formatSyncErrorMessage(result.errorCode, result.msg),
                        variant:
                            result.errorCode === 'NETWORK_FAILURE' ||
                            result.errorCode === 'PROVIDER_UNAVAILABLE'
                                ? 'error'
                                : 'warning',
                        problemLink: problem.link,
                        errorCode: result.errorCode,
                    });
                }
            } catch {
                setUnavailableVerifyIds((prev) => new Set(prev).add(problemId));
                setFeedbackModal({
                    title: problem.title,
                    message: formatSyncErrorMessage('NETWORK_FAILURE'),
                    variant: 'error',
                    errorCode: 'NETWORK_FAILURE',
                });
            } finally {
                setPendingVerifyIds((prev) => {
                    const next = new Set(prev);
                    next.delete(problemId);
                    return next;
                });
            }
        },
        [problems, authenticated, pendingVerifyIds, updatingIds, toastSuccess, toastError]
    );

    const toggleRevision = useCallback(
        async (id: number) => {
            if (!authenticated) {
                toastError('Please sign in to manage your revision list.');
                return;
            }
            if (pendingRevisionIds.has(id)) return;

            const value = String(id);
            const before = [...revisions];
            const adding = !before.includes(value);

            setPendingRevisionIds((prev) => new Set(prev).add(id));
            setRevisions(
                adding ? [...before, value] : before.filter((item) => item !== value)
            );

            try {
                const response = await fetch(apiUrl('/api/problems/sync-revision'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-auth-token': localStorage.getItem('token') || '',
                    },
                    body: JSON.stringify({ problemId: value }),
                });
                if (!response.ok) throw new Error('Sync failed');

                const updated = (await response.json()).map(String);
                setRevisions(updated);
                toastSuccess(adding ? 'Added to revision queue' : 'Removed from revision queue');
            } catch (err) {
                console.error(err);
                setRevisions(before);
                toastError('Could not update revision status.');
            } finally {
                setPendingRevisionIds((prev) => {
                    const next = new Set(prev);
                    next.delete(id);
                    return next;
                });
            }
        },
        [authenticated, pendingRevisionIds, revisions, toastSuccess, toastError]
    );

    const handleSaveNote = useCallback(
        async (problemId: number, noteText: string): Promise<boolean> => {
            if (!authenticated) {
                toastError('Please sign in to save personal notes.');
                return false;
            }

            const value = String(problemId);
            const beforeNotes = { ...notes };

            setNotes((prev) => {
                const next = { ...prev };
                if (!noteText.trim()) delete next[value];
                else next[value] = noteText;
                return next;
            });

            try {
                const response = await fetch(apiUrl('/api/problems/sync-note'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-auth-token': localStorage.getItem('token') || '',
                    },
                    body: JSON.stringify({ problemId: value, note: noteText }),
                });
                if (!response.ok) throw new Error('Sync failed');

                const updatedNotes = await response.json();
                const notesMap: Record<string, string> = {};
                if (Array.isArray(updatedNotes)) {
                    updatedNotes.forEach((n: { problemId?: string | number; note?: string }) => {
                        if (n && n.problemId !== undefined && typeof n.note === 'string') {
                            notesMap[String(n.problemId)] = n.note;
                        }
                    });
                }
                setNotes(notesMap);
                toastSuccess(noteText.trim() ? 'Note saved' : 'Note cleared');
                return true;
            } catch (err) {
                console.error(err);
                setNotes(beforeNotes);
                toastError('Could not save note. Please try again.');
                return false;
            }
        },
        [authenticated, notes, toastSuccess, toastError]
    );

    const solvedSet = useMemo(() => new Set(solved.map(String)), [solved]);
    const revisionSet = useMemo(() => new Set(revisions.map(String)), [revisions]);

    const stats = useMemo(
        () => calculateTopicProgress(problems, solved, progressMap),
        [problems, solved, progressMap]
    );

    const canonicalNumberMap = useMemo(() => {
        const map = new Map<number, number>();
        problems.forEach((item, index) => {
            map.set(item.id, index + 1);
        });
        return map;
    }, [problems]);

    const topicRevisionCount = useMemo(
        () => problems.filter((p) => revisionSet.has(String(p.id))).length,
        [problems, revisionSet]
    );

    const lastSolvedProblemId = useMemo(
        () =>
            findMostRecentSolvedInTopic(
                problems,
                solved,
                getStoredUser()?.solvedHistory,
                progressMap
            ),
        [problems, solved, progressMap]
    );

    const hasUnsolvedProblems =
        stats.overall.total > 0 && stats.overall.solved < stats.overall.total;

    const filteredProblems = useMemo(
        () =>
            filterTopicProblems(problems, {
                searchQuery,
                difficulty: difficultyFilter,
                statusFilter,
                revisionOnly,
                solvedSet,
                progressMap,
                revisionSet,
                requiresVerification: requiresExternalVerificationForProblem,
            }),
        [problems, searchQuery, difficultyFilter, statusFilter, revisionOnly, solvedSet, progressMap, revisionSet]
    );

    const isFiltered =
        searchQuery.trim().length > 0 ||
        difficultyFilter !== 'All' ||
        statusFilter !== 'all' ||
        revisionOnly;

    const clearAllFilters = useCallback(() => {
        setSearchQuery('');
        setDifficultyFilter('All');
        setStatusFilter('all');
        setRevisionOnly(false);
    }, []);

    const handleNextUnsolved = useCallback(() => {
        if (stats.overall.total === 0) return;

        // Completed topic CTA -> either jump to revision or first problem
        if (stats.overall.solved >= stats.overall.total) {
            if (topicRevisionCount > 0) {
                setSearchQuery('');
                setDifficultyFilter('All');
                setStatusFilter('all');
                setRevisionOnly(true);
                const firstRev = problems.find((p) => revisionSet.has(String(p.id)));
                if (firstRev) setPendingScrollProblemId(firstRev.id);
                return;
            }
            if (problems[0]) {
                clearAllFilters();
                setPendingScrollProblemId(problems[0].id);
            }
            return;
        }

        const nextId = selectNextUnsolvedInTopic(
            problems,
            solved,
            progressMap,
            lastSolvedProblemId
        );
        if (nextId === null) return;

        const isVisible = filteredProblems.some((p) => p.id === nextId);
        if (!isVisible && isFiltered) {
            clearAllFilters();
            toastSuccess('Cleared active filters to jump to your next unsolved problem');
        }
        setPendingScrollProblemId(nextId);
    }, [
        stats.overall.total,
        stats.overall.solved,
        topicRevisionCount,
        problems,
        revisionSet,
        solved,
        progressMap,
        lastSolvedProblemId,
        filteredProblems,
        isFiltered,
        clearAllFilters,
        toastSuccess,
    ]);

    const handleToggleHeaderDifficulty = useCallback((diff: 'Easy' | 'Medium' | 'Hard') => {
        setDifficultyFilter((prev) => (prev === diff ? 'All' : diff));
    }, []);

    const handleOpenNotes = useCallback((problemId: number, triggerEl: HTMLButtonElement | null) => {
        noteTriggerRef.current = triggerEl;
        setActiveNoteProblemId(problemId);
    }, []);

    const rowItems: TopicProblemRowItem[] = useMemo(
        () =>
            filteredProblems.map((problem) => {
                const requiresVerification = requiresExternalVerificationForProblem(problem);
                const platformInfo = resolveProblemPlatformInfo(
                    problem.link,
                    problem.externalReferences
                );
                const displayStatus = getProblemDisplayStatus({
                    problemId: problem.id,
                    verificationRequired: requiresVerification,
                    solvedIds: solved,
                    progressMap,
                    pendingVerifyIds,
                    updatingIds,
                    progressLoading,
                });
                const resolvedCompletion = resolveProblemCompletionState(
                    problem.id,
                    solved,
                    progressMap,
                    pendingVerifyIds,
                    unavailableVerifyIds,
                    requiresVerification
                );
                const videoLink =
                    problem.videoSolutionUrl ||
                    problem.tutorialLink ||
                    `https://www.google.com/search?q=${encodeURIComponent(
                        `${problem.title} tutorial`
                    )}`;

                return {
                    id: problem.id,
                    title: problem.title,
                    difficulty: problem.difficulty,
                    link: problem.link,
                    yt_link: videoLink,
                    visualizerSlug: problem.visualizerSlug,
                    externalReferences: problem.externalReferences,
                    displayStatus,
                    platformLabel: platformInfo.name,
                    verifiedAt: resolvedCompletion.verifiedAt,
                    verifiedPlatforms: resolvedCompletion.verifiedPlatforms,
                    statusTooltip: resolvedCompletion.tooltip,
                    hasNote: Boolean(notes[String(problem.id)]?.trim()),
                    isRevised: revisionSet.has(String(problem.id)),
                    isRevisionPending: pendingRevisionIds.has(problem.id),
                    canonicalNumber: canonicalNumberMap.get(problem.id) || 0,
                };
            }),
        [
            filteredProblems,
            solved,
            progressMap,
            pendingVerifyIds,
            updatingIds,
            progressLoading,
            unavailableVerifyIds,
            notes,
            revisionSet,
            pendingRevisionIds,
            canonicalNumberMap,
        ]
    );

    const activeNoteProblem = useMemo(
        () =>
            activeNoteProblemId !== null
                ? problems.find((p) => Number(p.id) === Number(activeNoteProblemId)) || null
                : null,
        [activeNoteProblemId, problems]
    );

    const getEmptyVariant = () => {
        if (problems.length === 0) return 'empty-topic';
        if (revisionOnly && topicRevisionCount === 0) return 'no-revision';
        if (
            !isFiltered &&
            stats.overall.total > 0 &&
            stats.overall.solved >= stats.overall.total
        ) {
            return 'all-solved';
        }
        return 'no-matches';
    };

    return (
        <div className="topic-detail-shell min-h-screen flex flex-col">
            <main className="flex-1 w-full max-w-[1620px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-6 sm:pt-8 pb-16">
                {/* Topic Header + Unified Progress + CTA */}
                <TopicDetailHeader
                    topicSlug={normalizedSlug}
                    topicName={topicDisplayName}
                    topicDifficulty={topic?.difficulty}
                    topicIconKey={topic?.iconKey}
                    stats={stats}
                    loading={loading}
                    progressLoading={progressLoading}
                    activeDifficulty={difficultyFilter}
                    onToggleDifficulty={handleToggleHeaderDifficulty}
                    hasUnsolved={hasUnsolvedProblems}
                    revisionCount={topicRevisionCount}
                    onNextUnsolved={handleNextUnsolved}
                />

                {/* Subtle unauthenticated / expired session banner */}
                {!loading && (!authenticated || authNotice) && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--detail-border)] bg-[var(--detail-progress-bg)] px-4 py-3 text-[13.5px]">
                        <span className="text-[var(--detail-text-secondary)]">
                            {authNotice ||
                                'Sign in to verify coding submissions, save notes, track revision problems, and sync progress.'}
                        </span>
                        <Link
                            to="/login"
                            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--detail-mint-tint)] border border-[var(--detail-mint-border)] px-3 py-1.5 text-[13px] font-semibold text-[var(--detail-mint)] hover:opacity-90 transition-opacity shrink-0"
                        >
                            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Sign in</span>
                        </Link>
                    </div>
                )}

                {/* Search, Difficulty, Status & Revision Toolbar */}
                <section aria-label="Problem filters" className="mt-6">
                    <ProblemToolbar
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        searchInputRef={searchInputRef}
                        difficulty={difficultyFilter}
                        onDifficultyChange={setDifficultyFilter}
                        statusFilter={statusFilter}
                        onStatusFilterChange={setStatusFilter}
                        revisionOnly={revisionOnly}
                        onRevisionOnlyChange={setRevisionOnly}
                    />
                </section>

                {/* Count & Completion Method Legend */}
                <section aria-label="Problem count and completion legend" className="mt-4 mb-3">
                    <CompletionLegend
                        visibleCount={rowItems.length}
                        totalCount={problems.length}
                        isFiltered={isFiltered}
                    />
                </section>

                {/* Main Table / Responsive Cards / States */}
                {error ? (
                    <div className="rounded-[16px] border border-rose-500/30 bg-[var(--detail-progress-bg)] px-6 py-10 text-center">
                        <AlertCircle
                            className="w-6 h-6 text-[var(--detail-hard)] mx-auto mb-2.5"
                            aria-hidden="true"
                        />
                        <p className="text-[15px] font-medium text-[var(--detail-text-primary)] mb-4">
                            {error}
                        </p>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            className="inline-flex items-center justify-center h-[38px] px-4 rounded-[10px] border border-[var(--detail-input-border)] bg-[var(--detail-table-bg)] text-[13.5px] font-semibold text-[var(--detail-text-primary)] hover:border-[var(--detail-mint)] transition-colors"
                        >
                            Reload page
                        </button>
                    </div>
                ) : loading ? (
                    <ProblemTableSkeleton />
                ) : rowItems.length === 0 ? (
                    <ProblemEmptyState
                        variant={getEmptyVariant()}
                        revisionCount={topicRevisionCount}
                        onClearFilters={clearAllFilters}
                        onShowRevision={() => {
                            clearAllFilters();
                            setRevisionOnly(true);
                        }}
                    />
                ) : (
                    <>
                        <ProblemTable
                            problems={rowItems}
                            topicSlug={normalizedSlug}
                            highlightedProblemId={highlightedProblemId}
                            activeNoteProblemId={activeNoteProblemId}
                            onToggleManual={(pid) => void toggleProblem(pid)}
                            onVerify={(pid) => void handleVerifyProblem(pid)}
                            onToggleRevision={(pid) => void toggleRevision(pid)}
                            onOpenNotes={handleOpenNotes}
                        />

                        <div className="md:hidden space-y-3">
                            {rowItems.map((problem) => (
                                <ProblemMobileCard
                                    key={problem.id}
                                    problem={problem}
                                    topicSlug={normalizedSlug}
                                    isHighlighted={problem.id === highlightedProblemId}
                                    isNotesActive={problem.id === activeNoteProblemId}
                                    onToggleManual={(pid) => void toggleProblem(pid)}
                                    onVerify={(pid) => void handleVerifyProblem(pid)}
                                    onToggleRevision={(pid) => void toggleRevision(pid)}
                                    onOpenNotes={handleOpenNotes}
                                />
                            ))}
                        </div>
                    </>
                )}
            </main>

            <Footer />

            {/* Slide-Over Problem Notes Drawer */}
            <ProblemNotesDrawer
                problem={
                    activeNoteProblem
                        ? {
                              id: activeNoteProblem.id,
                              title: activeNoteProblem.title,
                              difficulty: activeNoteProblem.difficulty,
                              link: activeNoteProblem.link,
                              externalReferences: activeNoteProblem.externalReferences,
                          }
                        : null
                }
                initialText={
                    activeNoteProblem ? notes[String(activeNoteProblem.id)] || '' : ''
                }
                returnFocusTo={noteTriggerRef.current}
                onClose={() => setActiveNoteProblemId(null)}
                onSave={handleSaveNote}
            />

            {/* Verification Feedback Popup */}
            {feedbackModal &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
                        onClick={() => setFeedbackModal(null)}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="verification-feedback-title"
                    >
                        <div
                            className="detail-dropdown-enter w-full max-w-md rounded-[16px] border border-[var(--detail-border)] bg-[var(--detail-dropdown-bg)] p-6 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div
                                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] border ${
                                            feedbackModal.variant === 'success'
                                                ? 'border-[var(--detail-mint-border)] bg-[var(--detail-mint-tint)] text-[var(--detail-mint)]'
                                                : feedbackModal.variant === 'warning'
                                                  ? 'border-amber-500/35 bg-amber-500/10 text-[var(--detail-medium)]'
                                                  : 'border-rose-500/35 bg-rose-500/10 text-[var(--detail-hard)]'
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
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--detail-text-muted)]">
                                            {feedbackModal.variant === 'success'
                                                ? 'Verification Complete'
                                                : feedbackModal.variant === 'warning'
                                                  ? 'Verification Notice'
                                                  : 'Verification Failed'}
                                        </p>
                                        <h3
                                            id="verification-feedback-title"
                                            className="text-[15.5px] font-bold text-[var(--detail-text-primary)] truncate"
                                        >
                                            {feedbackModal.title}
                                        </h3>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFeedbackModal(null)}
                                    aria-label="Close popup"
                                    className="rounded-[8px] p-1.5 text-[var(--detail-text-muted)] hover:bg-[var(--detail-row-hover)] hover:text-[var(--detail-text-primary)] transition-colors shrink-0"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            <p className="mt-4 text-[14px] leading-relaxed text-[var(--detail-text-secondary)]">
                                {feedbackModal.message}
                            </p>

                            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
                                {feedbackModal.errorCode === 'ACCOUNT_NOT_CONNECTED' && (
                                    <Link
                                        to="/profile"
                                        onClick={() => setFeedbackModal(null)}
                                        className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--detail-mint-border)] bg-[var(--detail-mint-tint)] px-4 py-2 text-[13px] font-semibold text-[var(--detail-mint)] hover:opacity-90 transition-opacity"
                                    >
                                        <span>Connect Profile</span>
                                    </Link>
                                )}
                                {feedbackModal.problemLink && (
                                    <a
                                        href={feedbackModal.problemLink}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={() => setFeedbackModal(null)}
                                        className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--detail-input-border)] bg-[var(--detail-progress-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--detail-text-primary)] hover:border-[var(--detail-mint)] transition-colors"
                                    >
                                        <span>Solve Problem</span>
                                        <ExternalLink size={13} />
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setFeedbackModal(null)}
                                    className="rounded-[10px] bg-[var(--detail-btn-bg)] hover:bg-[var(--detail-btn-hover)] text-[var(--detail-btn-text)] px-5 py-2 text-[13px] font-semibold transition-colors"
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

export default TopicPage;
