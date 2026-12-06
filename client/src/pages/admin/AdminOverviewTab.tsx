import React from 'react';

export interface OverviewData {
  stats: {
    users: number;
    activeUsers: number;
    admins: number;
    problems: number;
    topics: number;
    visualizers?: number;
    totalSolved: number;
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
    newUsersByDay?: Array<{ date: string; value: number }>;
    solvesByDay?: Array<{ date: string; value: number }>;
    topTopics?: Array<{ slug: string; name: string; solves: number }>;
  } | null;
}

interface AdminOverviewTabProps {
  overview: OverviewData | null;
  onNavigateToPOTD: () => void;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  overview,
  onNavigateToPOTD,
}) => {
  if (!overview) {
    return (
      <div className="surface rounded-3xl p-8 text-center text-slate-500">
        <p className="text-base font-medium">Unable to load overview metrics.</p>
        <p className="mt-1 text-xs text-slate-400">
          Please check your connection or click &ldquo;Refresh data&rdquo; above.
        </p>
      </div>
    );
  }

  const newUsersSeries = overview.trends?.newUsersByDay || [];
  const solvesSeries = overview.trends?.solvesByDay || [];
  const maxNewUsers = Math.max(...newUsersSeries.map((d) => d.value), 1);
  const maxSolves = Math.max(...solvesSeries.map((d) => d.value), 1);

  const formatDateOnly = (dateStr: string) => {
    const parts = (dateStr || '').split('-');
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toLocaleDateString();
    }
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <section className="grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
      {[
        ['Users', overview.stats.users],
        ['Active Users', overview.stats.activeUsers],
        ['Admins', overview.stats.admins],
        ['Problems', overview.stats.problems],
        ['Topics', overview.stats.topics],
        ['Visualizers', overview.stats.visualizers ?? 0],
        ['Total Solves', overview.stats.totalSolved],
      ].map(([label, value]) => (
        <div key={label} className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">{label}</p>
          <p className="mt-2.5 text-3xl font-bold text-[var(--text-primary)]">{value}</p>
        </div>
      ))}

      <div className="rounded-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-xs)] sm:col-span-2 md:col-span-3 lg:col-span-4 2xl:col-span-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">Today&apos;s POTD</p>
        {overview.potd ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                #{overview.potd.problemNumber} {overview.potd.title}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Scheduled for {formatDateOnly(overview.potd.date)}
              </p>
            </div>
            <button
              onClick={onNavigateToPOTD}
              className="button-primary text-sm font-semibold"
            >
              Change POTD
            </button>
          </div>
        ) : (
          <p className="mt-4 text-sm text-[var(--text-muted)]">No problem is pinned for today yet.</p>
        )}
      </div>

      {overview.trends && (
        <div className="surface rounded-3xl p-6 sm:col-span-2 md:col-span-3 lg:col-span-4 2xl:col-span-7">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">New Users (7d)</p>
              <div className="mt-3 flex h-24 items-end gap-1.5">
                {newUsersSeries.map((item) => {
                  const pct = Math.max(Math.round((item.value / maxNewUsers) * 100), item.value > 0 ? 12 : 6);
                  return (
                    <div
                      key={item.date}
                      className="flex-1 rounded-t bg-teal-500/80 transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${item.date}: ${item.value}`}
                    />
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Solves (7d)</p>
              <div className="mt-3 flex h-24 items-end gap-1.5">
                {solvesSeries.map((item) => {
                  const pct = Math.max(Math.round((item.value / maxSolves) * 100), item.value > 0 ? 12 : 6);
                  return (
                    <div
                      key={item.date}
                      className="flex-1 rounded-t bg-emerald-500/80 transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${item.date}: ${item.value}`}
                    />
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">Top Solved Topics</p>
              <div className="mt-3 space-y-2 text-sm">
                {(overview.trends.topTopics || []).length > 0 ? (
                  (overview.trends.topTopics || []).map((topic) => (
                    <div
                      key={topic.slug}
                      className="flex items-center justify-between rounded-lg bg-[#dceee9]/50 px-3 py-1.5 dark:bg-teal-400/5"
                    >
                      <span className="text-slate-700 dark:text-slate-200">{topic.name}</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{topic.solves}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 dark:text-slate-400">No solve trend data yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
