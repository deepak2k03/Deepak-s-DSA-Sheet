import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Code2, ExternalLink, Filter, Globe, Lock, Youtube, Star, FileText, X, Search } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import AnimatedBackground from '../components/AnimatedBackground';
import Footer from '../components/Footer';
import { apiUrl } from '../config';
import { defaultTopics, getTopicIcon, type TopicDefinition } from '../data/topics';
import { updateStoredUser } from '../utils/auth';
import { fetchPublicTopics } from '../utils/topicApi';
import { getCanonicalTopicSlug } from '../utils/topics';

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
  const [revisions, setRevisions] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [editingNote, setEditingNote] = useState<{ id: string, text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncMessage, setSyncMessage] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [filter, setFilter] = useState<'All' | 'Easy' | 'Medium' | 'Hard'>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'revision'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const topic = catalog.find(item => item.slug === normalizedSlug);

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
            setRevisions(userData.revisionProblems?.map(String) || []);
            
            const notesMap: Record<string, string> = {};
            userData.problemNotes?.forEach((n: any) => {
              notesMap[String(n.problemId)] = n.note;
            });
            setNotes(notesMap);
          } else {
            setAuthenticated(false);
            setSyncMessage('Your session has expired. Please log in again to save progress.');
          }
        }
      } catch (loadError) { console.error(loadError); setError('Could not load data. Please refresh.'); }
      finally { setLoading(false); }
    };
    load();
  }, [normalizedSlug, slug]);

  const toggleProblem = async (id: number) => {
    if (!authenticated) return;
    setSyncMessage('');
    const value = String(id); const before = [...solved];
    setSolved(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
    try {
      const response = await fetch(apiUrl('/api/problems/sync'), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-auth-token': localStorage.getItem('token') || '' }, body: JSON.stringify({ problemId: value }) });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        if (response.status === 401 || response.status === 403) {
          setAuthenticated(false);
          setSyncMessage(data?.msg || 'Your session has expired. Please log in again to save progress.');
        } else {
          setSyncMessage(data?.msg || 'Could not save this update. Please try again.');
        }
        throw new Error('Sync failed');
      }
      const updated = (await response.json()).map(String);
      setSolved(updated); updateStoredUser(user => ({ ...user, solvedProblems: updated }));
    } catch (syncError) { console.error(syncError); setSolved(before); }
  };

  const toggleRevision = async (id: number) => {
    if (!authenticated) return;
    setSyncMessage('');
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
      setSyncMessage('Could not sync revision status.');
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
      setSyncMessage('Could not save note.');
    }
  };

  const stats = useMemo(() => {
    const count = (level?: string) => { const list = level ? problems.filter(item => item.difficulty === level) : problems; return { total: list.length, solved: list.filter(item => solved.includes(String(item.id))).length }; };
    return { Total: count(), Easy: count('Easy'), Medium: count('Medium'), Hard: count('Hard') };
  }, [problems, solved]);
  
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
              <StatCard label="TOTAL" solved={stats.Total.solved} total={stats.Total.total} variant="total" />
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
              <p><strong>Track your progress.</strong> {syncMessage || 'Log in to save completed problems permanently.'}</p>
            </div>
            <Link to="/login" className="button-primary !py-1.5 !px-3.5 text-xs font-semibold shrink-0">
              Log in
            </Link>
          </div>
        )}
        
        {!loading && authenticated && syncMessage && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-900/30 dark:bg-rose-950/30 dark:text-rose-200">
            {syncMessage}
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
                const complete = solved.includes(String(problem.id));
                const isRevision = revisions.includes(String(problem.id));
                const hasNote = !!notes[String(problem.id)];
                return (
                  <div key={problem.id} className={`p-4 space-y-3 ${complete ? 'bg-[var(--bg-surface-muted)]/40 opacity-80' : ''}`}>
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleProblem(problem.id)}
                        disabled={!authenticated}
                        aria-label={`Mark ${problem.title} as solved`}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                          complete
                            ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--text-inverted)]'
                            : 'border-[var(--border-strong)] text-transparent'
                        } ${!authenticated ? 'cursor-not-allowed opacity-50' : ''}`}
                      >
                        <CheckCircle2 size={12} strokeWidth={3} />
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
                          <div className="flex items-center gap-1.5 ml-auto">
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
                  <col className="w-[40%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
                  <col className="w-[10%]" />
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
                  {visible.length ? visible.map((problem, index) => (
                    <ProblemRow 
                      key={problem.id} 
                      problem={problem} 
                      index={index} 
                      complete={solved.includes(String(problem.id))} 
                      isRevision={revisions.includes(String(problem.id))}
                      hasNote={!!notes[String(problem.id)]}
                      authenticated={authenticated} 
                      onToggle={toggleProblem} 
                      onToggleRevision={toggleRevision}
                      onEditNote={() => setEditingNote({ id: String(problem.id), text: notes[String(problem.id)] || '' })}
                    />
                  )) : (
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
    </div>
  );
};

const ProblemRow = ({ problem, index, complete, isRevision, hasNote, authenticated, onToggle, onToggleRevision, onEditNote }: { problem: Problem; index: number; complete: boolean; isRevision: boolean; hasNote: boolean; authenticated: boolean; onToggle: (id: number) => void; onToggleRevision: (id: number) => void; onEditNote: () => void }) => {
  const platform = problem.link.includes('leetcode.com') 
    ? ['LeetCode', 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400'] 
    : problem.link.includes('geeksforgeeks.org') 
      ? ['GFG', 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400'] 
      : ['Link', 'text-blue-600 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400'];

  return (
    <tr className={`transition-colors ${complete ? 'bg-[var(--bg-surface-muted)]/50 opacity-70' : 'hover:bg-[var(--bg-surface-hover)]'}`}>
      <td className="px-5 py-4 font-mono text-xs text-[var(--text-muted)]">{index + 1}</td>
      <td className="px-5 py-4">
        <button 
          onClick={() => onToggle(problem.id)} 
          disabled={!authenticated} 
          aria-label={`Mark ${problem.title} as solved`} 
          className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
            complete 
              ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--text-inverted)]' 
              : 'border-[var(--border-strong)] text-transparent hover:border-[var(--text-secondary)]'
          } ${!authenticated ? 'cursor-not-allowed opacity-50' : ''}`}
        >
          <CheckCircle2 size={12} strokeWidth={3} />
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
      <td className="px-5 py-4 text-center">
        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${platform[1]}`}>
          <Globe size={11} />
          {platform[0]}
        </span>
      </td>
      <td className="px-5 py-4 text-center">
        <span className={`inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium ${difficultyStyle[problem.difficulty]}`}>
          {problem.difficulty}
        </span>
      </td>
      <td className="px-5 py-4 text-center">
        <div className="inline-flex w-full justify-center gap-1">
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

const StatCard: React.FC<StatCardProps> = ({ label, solved, total, variant }) => {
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
    </div>
  );
};

export default TopicPage;
