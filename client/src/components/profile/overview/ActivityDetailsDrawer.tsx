import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Calendar, Check, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProfileCalendarDay } from '../../../utils/activityCalendarUtils';
import { formatCalendarFullDate, formatTimestampTooltip } from '../../../utils/profileDateFormatting';
import { DifficultyIndicator } from '../shared/DifficultyIndicator';

interface ActivityDetailsDrawerProps {
  day: ProfileCalendarDay | null;
  onClose: () => void;
  onViewFullHistory: (dateKey: string) => void;
}

const DRAWER_EXIT_MS = 220;

/**
 * Right-side drawer presenting completed problem details for a selected calendar day
 * with direct navigation to the filtered Submissions tab.
 */
export const ActivityDetailsDrawer: React.FC<ActivityDetailsDrawerProps> = ({
  day,
  onClose,
  onViewFullHistory,
}) => {
  const [mountedDay, setMountedDay] = useState<ProfileCalendarDay | null>(day);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (day) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setMountedDay(day);
      setIsClosing(false);
      return;
    }

    if (mountedDay && !isClosing) {
      setIsClosing(true);
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      timerRef.current = window.setTimeout(
        () => {
          setMountedDay(null);
          setIsClosing(false);
          timerRef.current = null;
        },
        reduced ? 0 : DRAWER_EXIT_MS
      );
    }
  }, [day, mountedDay, isClosing]);

  useEffect(() => {
    if (!day || isClosing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [day, isClosing, onClose]);

  if (!mountedDay || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-end ${isClosing ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal={!isClosing}
      aria-labelledby="activity-details-drawer-title"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 bg-black/55 backdrop-blur-[1px] ${
          isClosing ? 'detail-backdrop-exit' : 'detail-backdrop-enter'
        }`}
      />

      <aside
        className={`relative z-10 w-full sm:w-[440px] max-w-[100vw] h-full flex flex-col bg-[var(--prof-drawer-bg)] border-l border-[var(--prof-border)] shadow-2xl ${
          isClosing ? 'detail-drawer-exit' : 'detail-drawer-enter'
        }`}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--prof-divider)]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--prof-mint)]">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Daily Activity</span>
            </div>
            <h2
              id="activity-details-drawer-title"
              className="mt-1 text-[18px] font-bold text-[var(--prof-text-primary)]"
            >
              {formatCalendarFullDate(mountedDay.date)}
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--prof-text-muted)] tabular-nums">
              {mountedDay.count} {mountedDay.count === 1 ? 'submission' : 'submissions'}
              {mountedDay.hasMethodBreakdown
                ? ` · ${mountedDay.verifiedCount} verified · ${mountedDay.manualCount} manual`
                : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity details"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {mountedDay.problems.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-6 text-center">
              <p className="text-[14px] font-medium text-[var(--prof-text-primary)]">
                {mountedDay.count > 0
                  ? `${mountedDay.count} recorded completions`
                  : 'No activity recorded on this date.'}
              </p>
              <p className="mt-1 text-[13px] text-[var(--prof-text-muted)]">
                {mountedDay.count > 0
                  ? 'Detailed problem breakdown is available in your submission history.'
                  : 'Solve or verify a sheet problem to build daily activity.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--prof-divider)]">
              {mountedDay.problems.map((prob) => (
                <li key={prob.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={prob.link || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[14.5px] font-semibold text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors leading-snug inline-flex items-center gap-1.5"
                    >
                      <span>{prob.title}</span>
                      {prob.link && <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                    </a>
                    <span
                      className={`inline-flex items-center gap-1 text-[12px] font-medium shrink-0 ${
                        prob.verified
                          ? 'text-[var(--prof-mint)]'
                          : 'text-[var(--prof-text-secondary)]'
                      }`}
                    >
                      {prob.verified ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verified</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Manual</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/topic/${prob.topicSlug}`}
                        onClick={onClose}
                        className="text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] transition-colors"
                      >
                        {prob.topicName}
                      </Link>
                      <DifficultyIndicator difficulty={prob.difficulty} />
                    </div>
                    <span className="text-[11.5px] text-[var(--prof-text-muted)] tabular-nums">
                      {formatTimestampTooltip(prob.solvedAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-[var(--prof-divider)] bg-[var(--prof-panel-bg)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors"
          >
            Close
          </button>

          {mountedDay.count > 0 && (
            <button
              type="button"
              onClick={() => {
                const targetKey = mountedDay.key;
                onClose();
                onViewFullHistory(targetKey);
              }}
              className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] bg-[var(--prof-mint-bg)] border border-[var(--prof-mint-border)] text-[13.5px] font-semibold text-[var(--prof-mint)] hover:opacity-90 transition-opacity"
            >
              <span>View full history</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
};
