import React from 'react';
import { ArrowUpRight, Check, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EnrichedSolvedProblem } from '../../../utils/solvedProblemsUtils';
import { formatSolvedDate, formatTimestampTooltip } from '../../../utils/profileDateFormatting';
import { DifficultyIndicator } from '../shared/DifficultyIndicator';

interface SolvedProblemsTableProps {
  problems: EnrichedSolvedProblem[];
}

/**
 * Borderless horizontal-divided table (and mobile row cards) showing canonical problem IDs,
 * completion method micro-indicators, topic navigation, difficulty, dates, and Solution links.
 */
export const SolvedProblemsTable: React.FC<SolvedProblemsTableProps> = ({ problems }) => {
  return (
    <>
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse table-fixed min-w-[680px]">
          <thead>
            <tr className="border-b border-[var(--prof-divider)] bg-[var(--prof-row-hover)] text-left text-[12.5px] font-semibold text-[var(--prof-text-secondary)]">
              <th scope="col" className="w-[46%] py-3 pl-5 pr-4">
                Problem
              </th>
              <th scope="col" className="w-[18%] py-3 px-3">
                Topic
              </th>
              <th scope="col" className="w-[13%] py-3 px-3">
                Level
              </th>
              <th scope="col" className="w-[13%] py-3 px-3">
                Solved on
              </th>
              <th scope="col" className="w-[10%] py-3 pl-3 pr-5 text-right">
                Solution
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--prof-divider)]">
            {problems.map((item) => {
              const hasLink = Boolean(item.link && item.link.trim() && item.link.trim() !== '#');
              return (
                <tr
                  key={item.id}
                  className="hover:bg-[var(--prof-row-hover)] transition-colors duration-150"
                >
                  {/* Problem ID + Title + subtle completion badge */}
                  <td className="py-3.5 pl-5 pr-4 align-middle">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="shrink-0 font-mono text-[13px] font-medium text-[var(--prof-text-muted)] tabular-nums w-[46px]">
                        #{item.id}
                      </span>
                      {hasLink ? (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors truncate"
                        >
                          {item.title}
                        </a>
                      ) : (
                        <span className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] truncate">
                          {item.title}
                        </span>
                      )}

                      <span
                        title={
                          item.verified
                            ? 'Verified completion (counts toward leaderboard)'
                            : 'Manually marked (personal progress)'
                        }
                        className="shrink-0 inline-flex items-center"
                      >
                        {item.verified ? (
                          <ShieldCheck
                            className="w-3.5 h-3.5 text-[var(--prof-mint)] opacity-85"
                            aria-label="Verified"
                          />
                        ) : (
                          <Check
                            className="w-3.5 h-3.5 text-[var(--prof-text-muted)] opacity-70"
                            aria-label="Manual"
                          />
                        )}
                      </span>
                    </div>
                  </td>

                  {/* Topic */}
                  <td className="py-3.5 px-3 align-middle">
                    <Link
                      to={`/topic/${item.topicSlug}`}
                      className="text-[14px] text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors truncate block"
                    >
                      {item.topicName}
                    </Link>
                  </td>

                  {/* Level */}
                  <td className="py-3.5 px-3 align-middle">
                    <DifficultyIndicator difficulty={item.difficulty} />
                  </td>

                  {/* Solved on */}
                  <td className="py-3.5 px-3 align-middle">
                    <span
                      className="text-[14px] text-[var(--prof-text-secondary)] tabular-nums whitespace-nowrap"
                      title={formatTimestampTooltip(item.solvedAt) || undefined}
                    >
                      {formatSolvedDate(item.solvedAt)}
                    </span>
                  </td>

                  {/* Solution link */}
                  <td className="py-3.5 pl-3 pr-5 align-middle text-right">
                    <Link
                      to={`/problem/${item.id}/solution`}
                      className="inline-flex items-center gap-1 text-[14px] font-medium text-[var(--prof-mint)] hover:text-[var(--prof-mint-hover)] transition-colors whitespace-nowrap"
                    >
                      <span>Solution</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact List */}
      <div className="md:hidden divide-y divide-[var(--prof-divider)]">
        {problems.map((item) => {
          const hasLink = Boolean(item.link && item.link.trim() && item.link.trim() !== '#');
          return (
            <div key={item.id} className="px-4 sm:px-5 py-3.5 space-y-2 hover:bg-[var(--prof-row-hover)] transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="font-mono text-[12px] text-[var(--prof-text-muted)] tabular-nums shrink-0">
                    #{item.id}
                  </span>
                  {hasLink ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors leading-snug"
                    >
                      {item.title}
                    </a>
                  ) : (
                    <span className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] leading-snug">
                      {item.title}
                    </span>
                  )}
                </div>

                {item.verified ? (
                  <ShieldCheck
                    className="w-4 h-4 text-[var(--prof-mint)] shrink-0 mt-0.5"
                    aria-label="Verified"
                  />
                ) : (
                  <Check
                    className="w-4 h-4 text-[var(--prof-text-muted)] shrink-0 mt-0.5"
                    aria-label="Manual"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to={`/topic/${item.topicSlug}`}
                    className="text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)]"
                  >
                    {item.topicName}
                  </Link>
                  <DifficultyIndicator difficulty={item.difficulty} />
                  <span className="text-[var(--prof-text-muted)] tabular-nums">
                    {formatSolvedDate(item.solvedAt)}
                  </span>
                </div>

                <Link
                  to={`/problem/${item.id}/solution`}
                  className="inline-flex items-center gap-1 font-medium text-[var(--prof-mint)]"
                >
                  <span>Solution</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
