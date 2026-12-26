import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { apiUrl } from '../../config';
import { getStoredToken } from '../../utils/auth';
import { SearchBox, FilterChip, PaginationBar } from './AdminUIPrimitives';
import type { AdminProblem } from './AdminProblemsTab';

interface VerificationOverview {
  providers: { LEETCODE: boolean; GFG: boolean; CODEFORCES: boolean };
  syncCooldownSeconds: number;
  pendingManualCount: number;
  failedSyncs24h: number;
  unmappedProblemsCount: number;
}

interface AdminConnectionItem {
  id: string;
  platform: 'LEETCODE' | 'GFG' | 'CODEFORCES';
  username: string;
  ownershipStatus: string;
  ownershipVerifiedAt?: string | null;
  ownershipReviewedBy?: string;
  connectionStatus: string;
  lastSyncedAt?: string | null;
  lastSyncStatus: string;
  lastSyncError?: string;
  user?: { id: string; username: string; email: string } | null;
}

interface AdminSyncLogItem {
  id: string;
  platform: 'LEETCODE' | 'GFG' | 'CODEFORCES';
  syncStatus: string;
  fetchedCount: number;
  matchedCount: number;
  newlyVerifiedCount: number;
  alreadyVerifiedCount: number;
  startedAt: string;
  errorCode?: string;
  errorMessage?: string;
  user?: { id: string; username: string; email: string } | null;
}

interface AdminEvidenceItem {
  id: string;
  problemId: number;
  platform: 'LEETCODE' | 'GFG' | 'CODEFORCES';
  platformUsername: string;
  externalProblemSlug: string;
  externalSubmissionId?: string;
  verifiedAt: string;
  eligibilityStatus: string;
  revokedReason?: string;
  user?: { id: string; username: string; email: string } | null;
}

interface AdminVerificationTabProps {
  problems: AdminProblem[];
  onProblemsRefresh?: () => void;
  setNotice: (msg: string) => void;
  setError: (msg: string | null) => void;
}

export const AdminVerificationTab: React.FC<AdminVerificationTabProps> = ({
  problems,
  onProblemsRefresh,
  setNotice,
  setError,
}) => {
  const [subTab, setSubTab] = useState<'connections' | 'evidence' | 'logs' | 'mappings'>('connections');
  const [overview, setOverview] = useState<VerificationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProviders, setSavingProviders] = useState(false);

  // Connections
  const [connections, setConnections] = useState<AdminConnectionItem[]>([]);
  const [connFilterStatus, setConnFilterStatus] = useState('all');
  const [connSearch, setConnSearch] = useState('');
  const [connPage, setConnPage] = useState(1);
  const [connPages, setConnPages] = useState(1);

  // Evidence
  const [evidence, setEvidence] = useState<AdminEvidenceItem[]>([]);
  const [evSearch, setEvSearch] = useState('');
  const [evStatus, setEvStatus] = useState('all');
  const [evPage, setEvPage] = useState(1);
  const [evPages, setEvPages] = useState(1);

  // Logs
  const [logs, setLogs] = useState<AdminSyncLogItem[]>([]);
  const [logStatus, setLogStatus] = useState('all');
  const [logPage, setLogPage] = useState(1);
  const [logPages, setLogPages] = useState(1);

  // Mapping Editor
  const [mappingSearch, setMappingSearch] = useState('');
  const [editingProblemId, setEditingProblemId] = useState<string | null>(null);
  const [lcSlugInput, setLcSlugInput] = useState('');
  const [gfgSlugInput, setGfgSlugInput] = useState('');
  const [cfSlugInput, setCfSlugInput] = useState('');
  const [savingMapping, setSavingMapping] = useState(false);

  const authHeaders = () => {
    const token = getStoredToken() || '';
    return {
      'Content-Type': 'application/json',
      'x-auth-token': token,
      Authorization: `Bearer ${token}`,
    };
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, connRes, evRes, logRes] = await Promise.all([
        fetch(apiUrl('/api/admin/verification/overview'), { headers: authHeaders() }),
        fetch(
          apiUrl(
            `/api/admin/verification/connections?page=${connPage}&limit=15&ownershipStatus=${connFilterStatus}&q=${encodeURIComponent(connSearch)}`
          ),
          { headers: authHeaders() }
        ),
        fetch(
          apiUrl(
            `/api/admin/verification/evidence?page=${evPage}&limit=15&eligibilityStatus=${evStatus}&q=${encodeURIComponent(evSearch)}`
          ),
          { headers: authHeaders() }
        ),
        fetch(
          apiUrl(`/api/admin/verification/sync-logs?page=${logPage}&limit=15&syncStatus=${logStatus}`),
          { headers: authHeaders() }
        ),
      ]);

      if (ovRes.ok) setOverview(await ovRes.json());
      if (connRes.ok) {
        const d = await connRes.json();
        setConnections(d.items || []);
        setConnPages(d.totalPages || 1);
      }
      if (evRes.ok) {
        const d = await evRes.json();
        setEvidence(d.items || []);
        setEvPages(d.totalPages || 1);
      }
      if (logRes.ok) {
        const d = await logRes.json();
        setLogs(d.items || []);
        setLogPages(d.totalPages || 1);
      }
    } catch {
      setError('Failed to load verification admin data.');
    } finally {
      setLoading(false);
    }
  }, [connPage, connFilterStatus, connSearch, evPage, evStatus, evSearch, logPage, logStatus, setError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleProvider = async (platform: 'LEETCODE' | 'GFG' | 'CODEFORCES') => {
    if (!overview) return;
    setSavingProviders(true);
    try {
      const res = await fetch(apiUrl('/api/admin/verification/providers'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ [platform]: !overview.providers[platform] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Update failed');
      setOverview((prev) => (prev ? { ...prev, providers: data.providers } : prev));
      setNotice(`${platform} automated verification ${data.providers[platform] ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to toggle verification provider.');
    } finally {
      setSavingProviders(false);
    }
  };

  const handleReviewConnection = async (connectionId: string, decision: 'APPROVE' | 'REVOKE') => {
    try {
      const res = await fetch(apiUrl(`/api/admin/verification/connections/${connectionId}/review`), {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Action failed');
      setNotice(data.msg);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to review connection.');
    }
  };

  const handleRevokeEvidence = async (evidenceId: string) => {
    try {
      const res = await fetch(apiUrl(`/api/admin/verification/evidence/${evidenceId}/revoke`), {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ reason: 'Revoked via Admin Verification Console' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to revoke');
      setNotice(data.msg);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke verification evidence.');
    }
  };

  const handleSaveProblemMapping = async (problemMongoId: string) => {
    setSavingMapping(true);
    try {
      const externalReferences: Array<{ platform: 'LEETCODE' | 'GFG' | 'CODEFORCES'; slug: string }> = [];
      if (lcSlugInput.trim()) externalReferences.push({ platform: 'LEETCODE', slug: lcSlugInput.trim() });
      if (gfgSlugInput.trim()) externalReferences.push({ platform: 'GFG', slug: gfgSlugInput.trim() });
      if (cfSlugInput.trim()) externalReferences.push({ platform: 'CODEFORCES', slug: cfSlugInput.trim() });

      const res = await fetch(apiUrl(`/api/admin/verification/problems/${problemMongoId}/mappings`), {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ externalReferences }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to update mapping');
      setNotice('Problem external mappings saved.');
      setEditingProblemId(null);
      onProblemsRefresh?.();
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to update problem mapping.');
    } finally {
      setSavingMapping(false);
    }
  };

  const filteredMappingProblems = problems
    .filter((p) => !p.isDeleted)
    .filter((p) => {
      const q = mappingSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        String(p.problemNumber).includes(q) ||
        (p.link || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 60);

  return (
    <div className="space-y-6">
      {/* Provider Switches & Metrics */}
      <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Sliders size={18} className="text-emerald-500" />
              External Submission Verification Controls
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Manage LeetCode, GeeksforGeeks, and Codeforces verification feature flags, ownership reviews, evidence audits, and problem slug mappings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {(['LEETCODE', 'GFG', 'CODEFORCES'] as const).map((plat) => {
              const enabled = Boolean(overview?.providers?.[plat]);
              return (
                <button
                  key={plat}
                  type="button"
                  disabled={savingProviders || !overview}
                  onClick={() => toggleProvider(plat)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    enabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-[var(--border-default)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span>{plat}: {enabled ? 'Enabled' : 'Disabled'}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={loadData}
              className="button-secondary !py-2 !px-3 text-xs"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Reload</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Manual Ownership Reviews</p>
            <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
              {overview?.pendingManualCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Sync Failures / Limits (24h)</p>
            <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
              {overview?.failedSyncs24h ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Unmapped Sheet Problems</p>
            <p className="text-2xl font-extrabold text-[var(--text-primary)] mt-1">
              {overview?.unmappedProblemsCount ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <FilterChip label="Connections & Reviews" active={subTab === 'connections'} onClick={() => setSubTab('connections')} />
        <FilterChip label="Verified Evidence" active={subTab === 'evidence'} onClick={() => setSubTab('evidence')} />
        <FilterChip label="Sync Logs" active={subTab === 'logs'} onClick={() => setSubTab('logs')} />
        <FilterChip label="Problem Mappings" active={subTab === 'mappings'} onClick={() => setSubTab('mappings')} />
      </div>

      {/* 1. Connections */}
      {subTab === 'connections' && (
        <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['all', 'MANUAL_REVIEW', 'VERIFIED', 'PENDING', 'UNVERIFIED', 'REVOKED'].map((st) => (
                <FilterChip
                  key={st}
                  label={st === 'all' ? 'All Statuses' : st}
                  active={connFilterStatus === st}
                  onClick={() => {
                    setConnFilterStatus(st);
                    setConnPage(1);
                  }}
                />
              ))}
            </div>
            <SearchBox
              value={connSearch}
              onChange={(val) => {
                setConnSearch(val);
                setConnPage(1);
              }}
              placeholder="Filter handle..."
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] uppercase">
                <tr>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 px-3">Platform</th>
                  <th className="py-2.5 px-3">Handle</th>
                  <th className="py-2.5 px-3">Ownership</th>
                  <th className="py-2.5 px-3">Last Sync</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {connections.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                      No matching coding platform connections.
                    </td>
                  </tr>
                ) : (
                  connections.map((conn) => (
                    <tr key={conn.id}>
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[var(--text-primary)]">{conn.user?.username || 'Unknown'}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">{conn.user?.email}</div>
                      </td>
                      <td className="py-3 px-3 font-semibold">{conn.platform}</td>
                      <td className="py-3 px-3 font-mono">{conn.username}</td>
                      <td className="py-3 px-3">
                        <span className="rounded-md border border-[var(--border-default)] px-2 py-0.5 text-[11px] font-semibold">
                          {conn.ownershipStatus}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[var(--text-muted)]">
                        {conn.lastSyncStatus} {conn.lastSyncedAt ? `(${new Date(conn.lastSyncedAt).toLocaleDateString()})` : ''}
                      </td>
                      <td className="py-3 pl-3 text-right space-x-2">
                        {conn.ownershipStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => handleReviewConnection(conn.id, 'APPROVE')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <ShieldCheck size={12} /> Approve
                          </button>
                        )}
                        {conn.connectionStatus === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleReviewConnection(conn.id, 'REVOKE')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                          >
                            <ShieldAlert size={12} /> Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={connPage} pages={connPages} onPageChange={setConnPage} />
        </section>
      )}

      {/* 2. Evidence */}
      {subTab === 'evidence' && (
        <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {['all', 'ELIGIBLE', 'SUSPENDED_DISCONNECTED', 'REVOKED'].map((st) => (
                <FilterChip
                  key={st}
                  label={st === 'all' ? 'All Evidence' : st}
                  active={evStatus === st}
                  onClick={() => {
                    setEvStatus(st);
                    setEvPage(1);
                  }}
                />
              ))}
            </div>
            <SearchBox
              value={evSearch}
              onChange={(val) => {
                setEvSearch(val);
                setEvPage(1);
              }}
              placeholder="Handle or slug..."
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] uppercase">
                <tr>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 px-3">Problem #</th>
                  <th className="py-2.5 px-3">Platform / Slug</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Verified At</th>
                  <th className="py-2.5 pl-3 text-right">Audit Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {evidence.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                      No verification evidence records found.
                    </td>
                  </tr>
                ) : (
                  evidence.map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-3 pr-3 font-semibold">{ev.user?.username || ev.platformUsername}</td>
                      <td className="py-3 px-3 font-mono">#{ev.problemId}</td>
                      <td className="py-3 px-3">
                        <span className="font-semibold">{ev.platform}</span>: <span className="font-mono">{ev.externalProblemSlug}</span>
                      </td>
                      <td className="py-3 px-3">{ev.eligibilityStatus}</td>
                      <td className="py-3 px-3 text-[var(--text-muted)]">
                        {new Date(ev.verifiedAt).toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {ev.eligibilityStatus === 'ELIGIBLE' && (
                          <button
                            type="button"
                            onClick={() => handleRevokeEvidence(ev.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300"
                          >
                            <Trash2 size={12} /> Revoke Credit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={evPage} pages={evPages} onPageChange={setEvPage} />
        </section>
      )}

      {/* 3. Logs */}
      {subTab === 'logs' && (
        <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {['all', 'SUCCESS', 'PARTIAL', 'FAILED', 'RATE_LIMITED', 'UNAVAILABLE'].map((st) => (
              <FilterChip
                key={st}
                label={st === 'all' ? 'All Logs' : st}
                active={logStatus === st}
                onClick={() => {
                  setLogStatus(st);
                  setLogPage(1);
                }}
              />
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] uppercase">
                <tr>
                  <th className="py-2.5 pr-3">User</th>
                  <th className="py-2.5 px-3">Platform</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Fetched / Matched / New</th>
                  <th className="py-2.5 px-3">Time</th>
                  <th className="py-2.5 pl-3">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                      No sync logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 pr-3 font-semibold">{log.user?.username || 'User'}</td>
                      <td className="py-3 px-3">{log.platform}</td>
                      <td className="py-3 px-3 font-semibold">{log.syncStatus}</td>
                      <td className="py-3 px-3 font-mono">
                        {log.fetchedCount} / {log.matchedCount} / +{log.newlyVerifiedCount}
                      </td>
                      <td className="py-3 px-3 text-[var(--text-muted)]">
                        {new Date(log.startedAt).toLocaleString()}
                      </td>
                      <td className="py-3 pl-3 text-rose-500">{log.errorMessage || log.errorCode || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar page={logPage} pages={logPages} onPageChange={setLogPage} />
        </section>
      )}

      {/* 4. Problem External Mappings */}
      {subTab === 'mappings' && (
        <section className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-muted)]">
              Inspect or correct canonical LeetCode, GeeksforGeeks, and Codeforces slugs for sheet problems.
            </p>
            <SearchBox
              value={mappingSearch}
              onChange={setMappingSearch}
              placeholder="Search problem title, #id, or URL..."
            />
          </div>

          <div className="space-y-2.5">
            {filteredMappingProblems.map((prob) => {
              const refs = prob.externalReferences || [];
              const lcRef = refs.find((r) => r.platform === 'LEETCODE')?.slug || '';
              const gfgRef = refs.find((r) => r.platform === 'GFG')?.slug || '';
              const cfRef = refs.find((r) => r.platform === 'CODEFORCES')?.slug || '';
              const isEditing = editingProblemId === prob.id;

              return (
                <div
                  key={prob.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[var(--text-muted)]">#{prob.problemNumber}</span>
                      <span className="font-semibold text-[var(--text-primary)] truncate">{prob.title}</span>
                      <a
                        href={prob.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <ExternalLink size={12} />
                      </a>
                    </div>
                    <div className="flex items-center gap-2">
                      {lcRef && <span className="rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 font-mono">LC: {lcRef}</span>}
                      {gfgRef && <span className="rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 font-mono">GFG: {gfgRef}</span>}
                      {cfRef && <span className="rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2 py-0.5 font-mono">CF: {cfRef}</span>}
                      {!lcRef && !gfgRef && !cfRef && (
                        <span className="inline-flex items-center gap-1 text-rose-500">
                          <AlertCircle size={12} /> Unmapped
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingProblemId(null);
                          } else {
                            setEditingProblemId(prob.id);
                            setLcSlugInput(lcRef);
                            setGfgSlugInput(gfgRef);
                            setCfSlugInput(cfRef);
                          }
                        }}
                        className="rounded-lg border border-[var(--border-default)] px-2.5 py-1 font-semibold hover:bg-[var(--bg-surface-hover)]"
                      >
                        {isEditing ? 'Cancel' : 'Edit Slugs'}
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={lcSlugInput}
                        onChange={(e) => setLcSlugInput(e.target.value)}
                        placeholder="LeetCode slug (e.g. two-sum)"
                        className="flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={gfgSlugInput}
                        onChange={(e) => setGfgSlugInput(e.target.value)}
                        placeholder="GFG slug (e.g. key-pair5616)"
                        className="flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={cfSlugInput}
                        onChange={(e) => setCfSlugInput(e.target.value)}
                        placeholder="Codeforces slug (e.g. 4-a or 1900-b1)"
                        className="flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                      <button
                        type="button"
                        disabled={savingMapping}
                        onClick={() => handleSaveProblemMapping(prob.id)}
                        className="button-primary !px-3 !py-1.5 text-xs inline-flex items-center gap-1"
                      >
                        {savingMapping ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                        <span>Save Mapping</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
