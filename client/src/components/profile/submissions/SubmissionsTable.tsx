import React from 'react';
import { Check, ChevronRight, ExternalLink, ShieldCheck } from 'lucide-react';
import {
  formatSubmissionPlatformName,
  type SubmissionHistoryItem,
} from '../../../utils/submissionHistory';
import { formatSolvedDate, formatTimestampTooltip } from '../../../utils/profileDateFormatting';
import { DifficultyIndicator } from '../shared/DifficultyIndicator';
import { PlatformLogo } from '../shared/PlatformLogo';

interface SubmissionsTableProps {
  items: SubmissionHistoryItem[];
  onSelectDetails: (item: SubmissionHistoryItem, triggerEl: HTMLButtonElement | null) => void;
}

const mapSourceToPlatformKey = (source: string): string => {
  const upper = String(source || '').toUpperCase();
  if (upper === 'LEETCODE') return 'leetcode';
  if (upper === 'GFG') return 'geeksforgeeks';
  if (upper === 'CODEFORCES') return 'codeforces';
  return 'manual';
};

export const SubmissionsTable: React.FC<SubmissionsTableProps> = ({
  items,
  onSelectDetails,
}) => {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse table-fixed min-w-[720px]">
          <thead>
            <tr className="border-b border-[var(--prof-divider)] bg-[var(--prof-row-hover)] text-left text-[12.5px] font-semibold text-[var(--prof-text-secondary)]">
              <th scope="col" className="w-[34%] py-3 pl-5 pr-4">
                Problem
              </th>
              <th scope="col" className="w-[17%] py-3 px-3">
                Platform
              </th>
              <th scope="col" className="w-[13%] py-3 px-3">
                Status
              </th>
              <th scope="col" className="w-[12%] py-3 px-3">
                Difficulty
              </th>
              <th scope="col" className="w-[16%] py-3 px-3">
                Recorded at
              </th>
              <th scope="col" className="w-[8%] py-3 pl-3 pr-5 text-right">
                Details
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--prof-divider)]">
            {items.map((item) => {
              const sourceKey =
                item.verified && item.verifiedPlatforms.length > 0
                  ? item.verifiedPlatforms[0]
                  : item.source;
              const platformLabel = formatSubmissionPlatformName(sourceKey);
              const logoKey = mapSourceToPlatformKey(sourceKey);
              const hasLink = Boolean(item.link && item.link.trim() && item.link.trim() !== '#');
              const exactTime = formatTimestampTooltip(item.submittedAt);

              return (
                <tr
                  key={`${item.problemId}-${item.submittedAt || 'legacy'}`}
                  className="hover:bg-[var(--prof-row-hover)] transition-colors duration-150"
                >
                  {/* Problem */}
                  <td className="py-3.5 pl-5 pr-4 align-middle">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0 font-mono text-[12.5px] font-medium text-[var(--prof-text-muted)] tabular-nums w-[44px]">
                        #{item.problemId}
                      </span>
                      {hasLink ? (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group/link inline-flex items-center gap-1.5 min-w-0 text-[14.5px] font-semibold text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors"
                        >
                          <span className="truncate">{item.title}</span>
                          <ExternalLink className="w-3 h-3 opacity-0 group-hover/link:opacity-70 shrink-0 transition-opacity" />
                        </a>
                      ) : (
                        <span className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] truncate">
                          {item.title}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Platform */}
                  <td className="py-3.5 px-3 align-middle">
                    <div className="inline-flex items-center gap-2 text-[14px] text-[var(--prof-text-primary)]">
                      {logoKey === 'manual' ? (
                        <Check className="w-4 h-4 text-[var(--prof-text-muted)] shrink-0" />
                      ) : (
                        <PlatformLogo platformKey={logoKey} size={20} />
                      )}
                      <span className="truncate">{platformLabel}</span>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="py-3.5 px-3 align-middle">
                    {item.verified ? (
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--prof-mint)] whitespace-nowrap">
                        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--prof-text-secondary)] whitespace-nowrap">
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Manual</span>
                      </span>
                    )}
                  </td>

                  {/* Difficulty */}
                  <td className="py-3.5 px-3 align-middle">
                    <DifficultyIndicator difficulty={item.difficulty} />
                  </td>

                  {/* Recorded timestamp */}
                  <td className="py-3.5 px-3 align-middle">
                    <span
                      className="text-[13.5px] text-[var(--prof-text-secondary)] tabular-nums whitespace-nowrap"
                      title={exactTime || undefined}
                    >
                      {exactTime || formatSolvedDate(item.submittedAt)}
                    </span>
                  </td>

                  {/* Details Drawer Trigger */}
                  <td className="py-3.5 pl-3 pr-5 align-middle text-right">
                    <button
                      type="button"
                      onClick={(e) => onSelectDetails(item, e.currentTarget)}
                      aria-label={`View details for ${item.title}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] border border-transparent text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] hover:border-[var(--prof-border)] transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Rows */}
      <div className="md:hidden divide-y divide-[var(--prof-divider)]">
        {items.map((item) => {
          const sourceKey =
            item.verified && item.verifiedPlatforms.length > 0
              ? item.verifiedPlatforms[0]
              : item.source;
          const platformLabel = formatSubmissionPlatformName(sourceKey);
          const logoKey = mapSourceToPlatformKey(sourceKey);

          return (
            <div
              key={`${item.problemId}-${item.submittedAt || 'legacy'}`}
              className="px-4 sm:px-5 py-3.5 space-y-2 hover:bg-[var(--prof-row-hover)] transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="font-mono text-[12px] text-[var(--prof-text-muted)] tabular-nums shrink-0">
                    #{item.problemId}
                  </span>
                  <span className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] leading-snug">
                    {item.title}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => onSelectDetails(item, e.currentTarget)}
                  aria-label={`View details for ${item.title}`}
                  className="shrink-0 inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--prof-mint)]"
                >
                  <span>Details</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                <span className="inline-flex items-center gap-1.5 text-[var(--prof-text-secondary)]">
                  {logoKey !== 'manual' && <PlatformLogo platformKey={logoKey} size={16} />}
                  <span>{platformLabel}</span>
                </span>
                {item.verified ? (
                  <span className="inline-flex items-center gap-1 text-[var(--prof-mint)] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--prof-text-secondary)]">
                    <Check className="w-3.5 h-3.5" />
                    <span>Manual</span>
                  </span>
                )}
                <DifficultyIndicator difficulty={item.difficulty} />
                <span className="text-[var(--prof-text-muted)] tabular-nums">
                  {formatSolvedDate(item.submittedAt)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
