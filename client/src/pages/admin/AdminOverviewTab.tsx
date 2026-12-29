import React, { useMemo, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCode,
  Flame,
  FolderTree,
  Layers,
  Plus,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  buildSparklinePaths,
  computeNiceAxisTicks,
  formatActivityTimestamp,
  formatChartDayLabel,
  type TrendPoint,
} from '../../utils/adminOverview';

export type OverviewQuickNavTarget =
  | 'overview'
  | 'topics'
  | 'problems'
  | 'visualizers'
  | 'users'
  | 'potd'
  | 'leaderboard'
  | 'verification'
  | 'audit';

export interface RecentActivityEvent {
  id: string;
  title: string;
  type: 'Problem' | 'User' | 'Verification' | 'POTD' | 'Topic' | 'Visualizer' | 'Leaderboard' | 'Security' | string;
  timestamp: string | null;
}

export interface OverviewData {
  days?: number;
  stats: {
    users: number;
    activeUsers: number;
    admins: number;
    problems: number;
    topics: number;
    visualizers?: number;
    totalSolved: number;
    pendingVerifications?: number;
  };
  potd: {
    problemId?: string;
    problemNumber: number;
    title: string;
    difficulty?: 'Easy' | 'Medium' | 'Hard';
    topic?: string;
    link?: string;
    tutorialLink?: string;
    customDescription?: string;
    customEstimatedTime?: string;
    customFocusArea?: string;
    date: string;
  } | null;
  trends?: {
    newUsersByDay?: TrendPoint[];
    solvesByDay?: TrendPoint[];
    activeUsersByDay?: TrendPoint[];
    totalUsersSparkline?: TrendPoint[];
    totalProblemsSparkline?: TrendPoint[];
    topTopics?: Array<{ slug: string; name: string; solves: number }>;
  } | null;
  recentActivity?: RecentActivityEvent[];
}

interface AdminOverviewTabProps {
  overview: OverviewData | null;
  days: 7 | 14 | 30;
  onNavigateTab: (
    tab: OverviewQuickNavTarget,
    options?: {
      resetProblemForm?: boolean;
      resetTopicForm?: boolean;
      topicFilter?: string;
      userRoleFilter?: string;
    }
  ) => void;
}

const MiniSparkline: React.FC<{
  id: string;
  points: TrendPoint[];
  strokeColor: string;
  gradientColor: string;
}> = ({ id, points, strokeColor, gradientColor }) => {
  const { linePath, areaPath } = useMemo(() => buildSparklinePaths(points, 96, 36), [points]);

  return (
    <svg
      viewBox="0 0 96 36"
      className="h-9 w-24 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={gradientColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={gradientColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const ACTIVITY_TYPE_BADGE: Record<string, string> = {
  Problem:
    'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  User:
    'border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  Verification:
    'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  POTD:
    'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  Topic:
    'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  Visualizer:
    'border-purple-500/25 bg-purple-500/10 text-purple-700 dark:text-purple-300',
  Leaderboard:
    'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Security:
    'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
};

const renderActivityIcon = (type: string) => {
  switch (type) {
    case 'Problem':
      return <FileCode size={14} className="text-emerald-500 shrink-0" />;
    case 'User':
      return <Users size={14} className="text-teal-500 shrink-0" />;
    case 'Verification':
      return <ShieldCheck size={14} className="text-sky-500 shrink-0" />;
    case 'POTD':
      return <Flame size={14} className="text-amber-500 shrink-0" />;
    case 'Topic':
      return <FolderTree size={14} className="text-indigo-500 shrink-0" />;
    case 'Visualizer':
      return <Boxes size={14} className="text-purple-500 shrink-0" />;
    default:
      return <Shield size={14} className="text-[var(--text-muted)] shrink-0" />;
  }
};

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  overview,
  days,
  onNavigateTab,
}) => {
  const [showSolves, setShowSolves] = useState(true);
  const [showNewUsers, setShowNewUsers] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const newUsersSeries = useMemo(
    () => overview?.trends?.newUsersByDay || [],
    [overview?.trends?.newUsersByDay]
  );
  const solvesSeries = useMemo(
    () => overview?.trends?.solvesByDay || [],
    [overview?.trends?.solvesByDay]
  );
  const activeSeries = overview?.trends?.activeUsersByDay || newUsersSeries;
  const usersSparkSeries = overview?.trends?.totalUsersSparkline || newUsersSeries;
  const problemsSparkSeries = overview?.trends?.totalProblemsSparkline || [];

  const combinedRows = useMemo(() => {
    const len = Math.max(solvesSeries.length, newUsersSeries.length);
    const rows: Array<{ date: string; label: string; solves: number; newUsers: number }> = [];
    for (let i = 0; i < len; i += 1) {
      const date = solvesSeries[i]?.date || newUsersSeries[i]?.date || '';
      rows.push({
        date,
        label: formatChartDayLabel(date),
        solves: solvesSeries[i]?.value || 0,
        newUsers: newUsersSeries[i]?.value || 0,
      });
    }
    return rows;
  }, [solvesSeries, newUsersSeries]);

  const maxChartVal = useMemo(() => {
    let max = 0;
    for (const row of combinedRows) {
      if (showSolves && row.solves > max) max = row.solves;
      if (showNewUsers && row.newUsers > max) max = row.newUsers;
    }
    return max;
  }, [combinedRows, showSolves, showNewUsers]);

  const { maxTick, ticks } = useMemo(
    () => computeNiceAxisTicks(maxChartVal, 6),
    [maxChartVal]
  );

  if (!overview || !overview.stats) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          Unable to load overview metrics.
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Please check your connection or click Refresh above.
        </p>
      </div>
    );
  }

  const topTopics = overview.trends?.topTopics || [];
  const maxTopicSolves = Math.max(...topTopics.map((t) => t.solves), 1);
  const recentActivity = overview.recentActivity || [];

  const labelInterval = days === 30 ? 5 : days === 14 ? 2 : 1;

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Primary KPI Sparkline Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('users', { userRoleFilter: 'all' })}
          className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Users size={14} className="text-[var(--text-muted)]" />
            <span>Total users</span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {overview.stats.users.toLocaleString()}
            </span>
            <MiniSparkline
              id="spark-total-users"
              points={usersSparkSeries}
              strokeColor="#f59e0b"
              gradientColor="#f59e0b"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('users', { userRoleFilter: 'all' })}
          className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <UserCheck size={14} className="text-[var(--text-muted)]" />
            <span>Active users</span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {overview.stats.activeUsers.toLocaleString()}
            </span>
            <MiniSparkline
              id="spark-active-users"
              points={activeSeries}
              strokeColor="#f59e0b"
              gradientColor="#f59e0b"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('problems')}
          className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <FileCode size={14} className="text-[var(--text-muted)]" />
            <span>Total problems</span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {overview.stats.problems.toLocaleString()}
            </span>
            <MiniSparkline
              id="spark-total-problems"
              points={problemsSparkSeries}
              strokeColor="#f59e0b"
              gradientColor="#f59e0b"
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('leaderboard')}
          className="text-left rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <CheckCircle2 size={14} className="text-[var(--text-muted)]" />
            <span>Total solves</span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {overview.stats.totalSolved.toLocaleString()}
            </span>
            <MiniSparkline
              id="spark-total-solves"
              points={solvesSeries}
              strokeColor="#10b981"
              gradientColor="#10b981"
            />
          </div>
        </button>
      </section>

      {/* Row 2: 3 Horizontal Strip Cards (Topics, Visualizers, Admins) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('topics')}
          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
            <Layers size={15} className="text-[var(--text-muted)]" />
            <span>Topics</span>
          </div>
          <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {overview.stats.topics.toLocaleString()}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('visualizers')}
          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
            <Boxes size={15} className="text-[var(--text-muted)]" />
            <span>Visualizers</span>
          </div>
          <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {(overview.stats.visualizers ?? 0).toLocaleString()}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('users', { userRoleFilter: 'admin' })}
          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 hover:border-[var(--border-strong)] transition shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
            <ShieldCheck size={15} className="text-[var(--text-muted)]" />
            <span>Admins</span>
          </div>
          <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
            {overview.stats.admins.toLocaleString()}
          </span>
        </button>
      </section>

      {/* Row 3: Platform Activity Grouped Chart (8 cols) + POTD & Top Topics (4 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: Platform Activity Card */}
        <div className="xl:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Platform activity
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Solves and new users over the last {days} days.
              </p>
            </div>

            {/* Interactive Series Toggle Pills */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSolves((v) => !v)}
                aria-pressed={showSolves}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  showSolves
                    ? 'border-[var(--border-default)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] opacity-60'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Solves</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNewUsers((v) => !v)}
                aria-pressed={showNewUsers}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  showNewUsers
                    ? 'border-[var(--border-default)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-muted)] opacity-60'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-teal-600/70 dark:bg-teal-400/60" />
                <span>New users</span>
              </button>
            </div>
          </div>

          {/* Grouped Vertical Bar Chart */}
          <div className="relative mt-2 pt-2">
            <div className="flex h-[220px] gap-3">
              {/* Y-Axis Labels */}
              <div className="flex flex-col-reverse justify-between pb-6 text-[11px] font-medium tabular-nums text-[var(--text-muted)] text-right w-8 shrink-0">
                {ticks.map((tick) => (
                  <span key={tick} className="leading-none">
                    {tick}
                  </span>
                ))}
              </div>

              {/* Plot Area + Gridlines + Bars */}
              <div className="relative flex-1 min-w-0 flex flex-col">
                <div className="relative flex-1">
                  {/* Horizontal Gridlines */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col-reverse justify-between">
                    {ticks.map((tick, idx) => (
                      <div
                        key={tick}
                        className={`w-full border-b ${
                          idx === 0
                            ? 'border-[var(--border-default)]'
                            : 'border-[var(--border-subtle)]/80'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Bar Columns */}
                  <div className="relative z-10 flex h-full items-end gap-1 sm:gap-2 px-1">
                    {combinedRows.map((row, idx) => {
                      const solvesPct =
                        showSolves && row.solves > 0
                          ? Math.max(4, Math.min(100, (row.solves / maxTick) * 100))
                          : 0;
                      const usersPct =
                        showNewUsers && row.newUsers > 0
                          ? Math.max(4, Math.min(100, (row.newUsers / maxTick) * 100))
                          : 0;
                      const isHovered = hoveredIdx === idx;

                      return (
                        <div
                          key={row.date || idx}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          className="relative flex-1 h-full flex items-end justify-center gap-0.5 sm:gap-1 group"
                        >
                          {/* Hover Tooltip */}
                          {isHovered && (
                            <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] shadow-[var(--shadow-md)]">
                              <p className="font-semibold text-[var(--text-primary)]">{row.label}</p>
                              <div className="flex items-center gap-2.5 text-[var(--text-secondary)] mt-0.5">
                                {showSolves && (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    {row.solves}
                                  </span>
                                )}
                                {showNewUsers && (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="h-1.5 w-1.5 rounded-full bg-teal-600/70 dark:bg-teal-400/60" />
                                    {row.newUsers}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          {showNewUsers && (
                            <div
                              className={`w-full max-w-[14px] rounded-t transition-all duration-300 ${
                                row.newUsers > 0
                                  ? 'bg-teal-600/55 dark:bg-teal-300/35'
                                  : 'bg-transparent'
                              } ${isHovered ? 'brightness-110' : ''}`}
                              style={{ height: `${usersPct}%` }}
                            />
                          )}

                          {showSolves && (
                            <div
                              className={`w-full max-w-[18px] rounded-t transition-all duration-300 ${
                                row.solves > 0
                                  ? 'bg-emerald-500 dark:bg-emerald-400'
                                  : 'bg-transparent'
                              } ${isHovered ? 'brightness-110' : ''}`}
                              style={{ height: `${solvesPct}%` }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* X-Axis Day Labels */}
                <div className="flex items-center h-6 px-1">
                  {combinedRows.map((row, idx) => (
                    <div
                      key={row.date || idx}
                      className="flex-1 text-center text-[10px] sm:text-[11px] font-medium text-[var(--text-muted)] truncate"
                    >
                      {idx % labelInterval === 0 || idx === combinedRows.length - 1
                        ? row.label
                        : ''}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Legend */}
            <div className="mt-2 flex items-center justify-center gap-5 text-[11px] font-medium text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500 dark:bg-emerald-400" />
                <span>Solves</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal-600/55 dark:bg-teal-300/35" />
                <span>New users</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Stack: Today's POTD + Top Solved Topics */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          {/* Today's POTD */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Today&apos;s POTD
              </h2>
              {overview.potd ? (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={11} />
                  Published
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <Clock size={11} />
                  Not published
                </span>
              )}
            </div>

            {overview.potd ? (
              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)] line-clamp-1">
                    #{overview.potd.problemNumber} {overview.potd.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {overview.potd.topic || 'General'} · {overview.potd.difficulty || 'Medium'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('potd')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
                >
                  <span>Change today&apos;s problem</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-[var(--text-muted)]">
                  No problem is published for today yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('potd')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
                >
                  <span>Set today&apos;s problem</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>

          {/* Top Solved Topics */}
          <div className="flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">
                Top solved topics
              </h2>

              {topTopics.length > 0 ? (
                <div className="space-y-3">
                  {topTopics.map((topic) => {
                    const widthPct = Math.max(
                      6,
                      Math.round((topic.solves / maxTopicSolves) * 100)
                    );
                    return (
                      <button
                        key={topic.slug}
                        type="button"
                        onClick={() => onNavigateTab('problems', { topicFilter: topic.slug })}
                        className="w-full flex items-center gap-3 text-left group"
                      >
                        <span className="w-24 sm:w-28 shrink-0 truncate text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                          {topic.name}
                        </span>
                        <div className="flex-1 h-2.5 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-500"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <span className="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                          {topic.solves}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No solve data recorded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Row 4: Recent Activity Table (8 cols) + Quick Actions (4 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Recent Activity */}
        <div className="xl:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-xs)]">
          <div className="flex items-start justify-between gap-3 p-5 pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Recent activity
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Latest platform events and administrative actions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('audit')}
              className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition shrink-0"
            >
              View audit log →
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-5 pb-6 pt-2 text-xs text-[var(--text-muted)]">
              No recent activity recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-y border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                    <th className="py-2.5 pl-5 pr-3">Event</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 pl-3 pr-5 text-right sm:text-left">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {recentActivity.map((event) => (
                    <tr
                      key={event.id}
                      className="hover:bg-[var(--bg-surface-hover)]/60 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderActivityIcon(event.type)}
                          <span className="font-medium text-[var(--text-primary)] truncate max-w-[360px]">
                            {event.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                            ACTIVITY_TYPE_BADGE[event.type] || ACTIVITY_TYPE_BADGE.Security
                          }`}
                        >
                          {event.type}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-[var(--text-muted)] whitespace-nowrap text-right sm:text-left">
                        {formatActivityTimestamp(event.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Quick Actions */}
        <div className="xl:col-span-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Quick actions
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Common administrative actions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateTab('problems', { resetProblemForm: true })}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Plus size={14} className="text-[var(--text-muted)] shrink-0" />
                <span className="truncate">Add problem</span>
              </span>
              <ChevronRight size={14} className="text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('topics', { resetTopicForm: true })}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Layers size={14} className="text-[var(--text-muted)] shrink-0" />
                <span className="truncate">Create topic</span>
              </span>
              <ChevronRight size={14} className="text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('users', { userRoleFilter: 'all' })}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Users size={14} className="text-[var(--text-muted)] shrink-0" />
                <span className="truncate">Manage users</span>
              </span>
              <ChevronRight size={14} className="text-[var(--text-muted)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('verification')}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] transition"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <ShieldCheck size={14} className="text-[var(--text-muted)] shrink-0" />
                <span className="truncate">Review verification</span>
              </span>
              <ChevronRight size={14} className="text-[var(--text-muted)] shrink-0" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
