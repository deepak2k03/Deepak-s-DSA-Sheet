import React from 'react';
import type { ProfileActivityCalendarData } from '../../../utils/activityCalendarUtils';
import type { EnrichedSolvedProblem, ProfileSheetProgressStats } from '../../../utils/solvedProblemsUtils';
import { ActivityPanel } from './ActivityPanel';
import { RecentlySolved } from './RecentlySolved';
import { SheetProgressPanel } from './SheetProgressPanel';

interface OverviewTabProps {
  stats: ProfileSheetProgressStats;
  calendar: ProfileActivityCalendarData;
  selectedYear: number | 'rolling';
  onYearChange: (year: number | 'rolling') => void;
  recentProblems: EnrichedSolvedProblem[];
  isOwnProfile: boolean;
  onFilterSolvedTab: (filters: {
    difficulty?: 'All' | 'Easy' | 'Medium' | 'Hard';
    completionMethod?: 'all' | 'verified' | 'manual';
  }) => void;
  onViewAllSolved: () => void;
  onViewDateHistory: (dateKey: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  stats,
  calendar,
  selectedYear,
  onYearChange,
  recentProblems,
  isOwnProfile,
  onFilterSolvedTab,
  onViewAllSolved,
  onViewDateHistory,
}) => {
  return (
    <div className="profile-tab-panel">
      <div className="grid grid-cols-1 min-[1100px]:grid-cols-[minmax(290px,0.82fr)_minmax(0,2.18fr)] gap-5 items-stretch">
        <SheetProgressPanel stats={stats} onFilterSolvedTab={onFilterSolvedTab} />
        <ActivityPanel
          calendar={calendar}
          selectedYear={selectedYear}
          onYearChange={onYearChange}
          onViewDateHistory={onViewDateHistory}
        />
      </div>

      <RecentlySolved
        problems={recentProblems}
        totalSolvedCount={stats.totalSolved}
        isOwnProfile={isOwnProfile}
        onViewAll={onViewAllSolved}
      />
    </div>
  );
};
