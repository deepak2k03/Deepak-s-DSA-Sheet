import React from 'react';

export const ProfilePageSkeleton: React.FC = () => {
  return (
    <div
      className="profile-page-shell min-h-screen"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-16 animate-pulse">
        {/* Identity header skeleton */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-7">
          <div className="flex items-center gap-5">
            <div className="w-[84px] h-[84px] rounded-full bg-[var(--prof-track)] shrink-0" />
            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="h-7 w-40 rounded-lg bg-[var(--prof-track)]" />
                <div className="h-5 w-14 rounded-md bg-[var(--prof-track)]" />
              </div>
              <div className="h-4 w-36 rounded bg-[var(--prof-track)]" />
            </div>
          </div>
          <div className="h-[40px] w-[124px] rounded-[10px] bg-[var(--prof-track)]" />
        </div>

        {/* Tab bar skeleton */}
        <div className="flex items-center gap-8 border-b border-[var(--prof-divider)] pb-3 mb-7">
          <div className="h-5 w-20 rounded bg-[var(--prof-track)]" />
          <div className="h-5 w-32 rounded bg-[var(--prof-track)]" />
          <div className="h-5 w-32 rounded bg-[var(--prof-track)]" />
          <div className="h-5 w-24 rounded bg-[var(--prof-track)]" />
        </div>

        {/* Overview top grid skeleton */}
        <div className="grid grid-cols-1 min-[1100px]:grid-cols-[minmax(290px,0.82fr)_minmax(0,2.18fr)] gap-5 mb-5">
          <div className="h-[248px] rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-5 space-y-3.5">
            <div className="flex justify-between">
              <div className="h-5 w-28 rounded bg-[var(--prof-track)]" />
              <div className="h-5 w-10 rounded bg-[var(--prof-track)]" />
            </div>
            <div className="h-7 w-24 rounded bg-[var(--prof-track)]" />
            <div className="space-y-3 pt-1">
              <div className="h-5 w-full rounded bg-[var(--prof-track)]" />
              <div className="h-5 w-full rounded bg-[var(--prof-track)]" />
              <div className="h-5 w-full rounded bg-[var(--prof-track)]" />
            </div>
          </div>

          <div className="h-[248px] rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-5 space-y-4">
            <div className="flex justify-between">
              <div className="space-y-2">
                <div className="h-5 w-24 rounded bg-[var(--prof-track)]" />
                <div className="h-4 w-56 rounded bg-[var(--prof-track)]" />
              </div>
              <div className="h-8 w-20 rounded-[8px] bg-[var(--prof-track)]" />
            </div>
            <div className="h-[118px] w-full rounded-lg bg-[var(--prof-track)] opacity-70" />
          </div>
        </div>

        {/* Recently solved skeleton */}
        <div className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--prof-divider)]">
            <div className="h-5 w-36 rounded bg-[var(--prof-track)]" />
          </div>
          <div className="divide-y divide-[var(--prof-divider)]">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 px-5 flex items-center justify-between gap-4"
              >
                <div className="h-4 w-52 rounded bg-[var(--prof-track)]" />
                <div className="h-4 w-24 rounded bg-[var(--prof-track)]" />
                <div className="h-4 w-16 rounded bg-[var(--prof-track)]" />
                <div className="h-4 w-24 rounded bg-[var(--prof-track)]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfileTableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div
    className="rounded-[15px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] overflow-hidden animate-pulse"
    aria-busy="true"
  >
    <div className="border-b border-[var(--prof-divider)] bg-[var(--prof-row-hover)] px-5 py-3 flex justify-between gap-4">
      <div className="h-3.5 w-24 rounded bg-[var(--prof-track)]" />
      <div className="h-3.5 w-20 rounded bg-[var(--prof-track)]" />
      <div className="h-3.5 w-16 rounded bg-[var(--prof-track)]" />
      <div className="h-3.5 w-20 rounded bg-[var(--prof-track)]" />
    </div>
    <div className="divide-y divide-[var(--prof-divider)]">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-[52px] px-5 flex items-center justify-between gap-4"
        >
          <div className="h-4 w-56 rounded bg-[var(--prof-track)]" />
          <div className="h-4 w-24 rounded bg-[var(--prof-track)]" />
          <div className="h-4 w-16 rounded bg-[var(--prof-track)]" />
          <div className="h-4 w-24 rounded bg-[var(--prof-track)]" />
        </div>
      ))}
    </div>
  </div>
);
