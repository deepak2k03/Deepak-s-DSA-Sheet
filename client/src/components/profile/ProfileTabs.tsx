import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { PROFILE_TAB_ORDER, type ProfileTabKey } from '../../hooks/useProfileTabs';

interface ProfileTabsProps {
  activeTab: ProfileTabKey;
  onSelectTab: (tab: ProfileTabKey) => void;
  solvedCount: number;
  linkedProfilesCount: number;
  totalPlatformsCount: number;
}

/**
 * Horizontal text tab strip with capsule counts, animated 3px mint underline,
 * and WAI-ARIA arrow-key navigation.
 */
export const ProfileTabs: React.FC<ProfileTabsProps> = ({
  activeTab,
  onSelectTab,
  solvedCount,
  linkedProfilesCount,
  totalPlatformsCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<ProfileTabKey, HTMLButtonElement | null>>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const updateIndicator = useCallback(() => {
    const activeEl = tabRefs.current[activeTab];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
    });
  }, [activeTab]);

  useLayoutEffect(() => {
    updateIndicator();
    if (typeof ResizeObserver === 'undefined' || !containerRef.current) return undefined;
    const ro = new ResizeObserver(() => updateIndicator());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [updateIndicator, solvedCount, linkedProfilesCount, totalPlatformsCount]);

  const tabs: Array<{
    key: ProfileTabKey;
    label: string;
    badge?: string;
  }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'solved', label: 'Solved problems', badge: String(solvedCount) },
    {
      key: 'coding-profiles',
      label: 'Coding profiles',
      badge: `${linkedProfilesCount}/${totalPlatformsCount}`,
    },
    { key: 'submissions', label: 'Submissions' },
  ];

  const handleKeyDown = (event: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIdx = (idx + 1) % PROFILE_TAB_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + PROFILE_TAB_ORDER.length) % PROFILE_TAB_ORDER.length;
    } else if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = PROFILE_TAB_ORDER.length - 1;
    }

    if (nextIdx !== null) {
      event.preventDefault();
      const targetKey = PROFILE_TAB_ORDER[nextIdx];
      onSelectTab(targetKey);
      tabRefs.current[targetKey]?.focus();
    }
  };

  return (
    <div className="border-b border-[var(--prof-divider)] mb-7">
      <div
        ref={containerRef}
        role="tablist"
        aria-label="Profile sections"
        className="relative flex items-center gap-7 sm:gap-9 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab, idx) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[tab.key] = el;
              }}
              type="button"
              role="tab"
              id={`profile-tab-${tab.key}`}
              aria-selected={isSelected}
              aria-controls={`profile-tabpanel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelectTab(tab.key)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative shrink-0 inline-flex items-center gap-2 h-[50px] text-[15px] sm:text-[15.5px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:text-[var(--prof-mint)] ${
                isSelected
                  ? 'font-semibold text-[var(--prof-text-primary)]'
                  : 'font-medium text-[var(--prof-text-muted)] hover:text-[var(--prof-text-secondary)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="inline-flex items-center justify-center rounded-full bg-[var(--prof-badge-bg)] px-2 py-[2px] text-[12px] font-medium tabular-nums text-[var(--prof-badge-text)] leading-tight">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Animated active underline indicator */}
        {indicator.width > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 h-[3px] rounded-t-full transition-[transform,width] duration-200 ease-out"
            style={{
              backgroundColor: 'var(--prof-mint)',
              width: indicator.width,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        )}
      </div>
    </div>
  );
};
