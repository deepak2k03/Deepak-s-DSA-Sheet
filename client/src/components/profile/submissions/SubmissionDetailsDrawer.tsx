import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Code2,
  ExternalLink,
  History,
  PlayCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatSubmissionPlatformName,
  type SubmissionHistoryItem,
} from '../../../utils/submissionHistory';
import { formatTimestampTooltip } from '../../../utils/profileDateFormatting';
import { DifficultyIndicator } from '../shared/DifficultyIndicator';
import { PlatformLogo } from '../shared/PlatformLogo';

interface SubmissionDetailsDrawerProps {
  item: SubmissionHistoryItem | null;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
}

const DRAWER_EXIT_MS = 220;

const mapSourceToKey = (source: string): string => {
  const upper = String(source || '').toUpperCase();
  if (upper === 'LEETCODE') return 'leetcode';
  if (upper === 'GFG') return 'geeksforgeeks';
  if (upper === 'CODEFORCES') return 'codeforces';
  return 'manual';
};

/**
 * Right-side drawer displaying authoritative stored submission/completion timestamps
 * and authorized problem/solution links without inventing unsupported fields.
 */
export const SubmissionDetailsDrawer: React.FC<SubmissionDetailsDrawerProps> = ({
  item,
  returnFocusTo,
  onClose,
}) => {
  const [mountedItem, setMountedItem] = useState<SubmissionHistoryItem | null>(item);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef<number | null>(null);
  const focusReturnRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (returnFocusTo) focusReturnRef.current = returnFocusTo;
  }, [returnFocusTo]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (item) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setMountedItem(item);
      setIsClosing(false);
      return;
    }

    if (mountedItem && !isClosing) {
      setIsClosing(true);
      const target = focusReturnRef.current;
      if (target && typeof target.focus === 'function') {
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }

      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      timerRef.current = window.setTimeout(
        () => {
          setMountedItem(null);
          setIsClosing(false);
          timerRef.current = null;
        },
        reduced ? 0 : DRAWER_EXIT_MS
      );
    }
  }, [item, mountedItem, isClosing]);

  useEffect(() => {
    if (!item || isClosing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [item, isClosing, onClose]);

  if (!mountedItem || typeof document === 'undefined') {
    return null;
  }

  const sourceKey =
    mountedItem.verified && mountedItem.verifiedPlatforms.length > 0
      ? mountedItem.verifiedPlatforms[0]
      : mountedItem.source;
  const platformName = formatSubmissionPlatformName(sourceKey);
  const logoKey = mapSourceToKey(sourceKey);
  const hasProblemUrl = Boolean(
    mountedItem.link && mountedItem.link.trim() && mountedItem.link.trim() !== '#'
  );

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-end ${isClosing ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal={!isClosing}
      aria-labelledby="submission-details-drawer-title"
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
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[var(--prof-mint)]">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Submission Record</span>
            </div>
            <h2
              id="submission-details-drawer-title"
              className="mt-1 text-[18px] font-bold text-[var(--prof-text-primary)] leading-snug break-words"
            >
              {mountedItem.title}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--prof-text-muted)] font-mono">
              Problem #{mountedItem.problemId} · {mountedItem.topic}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission details"
            className="shrink-0 w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <dl className="divide-y divide-[var(--prof-divider)] rounded-[12px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] px-4">
            <div className="py-3.5 flex items-center justify-between gap-3">
              <dt className="text-[13px] text-[var(--prof-text-muted)]">Verification status</dt>
              <dd>
                {mountedItem.verified ? (
                  <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--prof-mint)]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--prof-text-secondary)]">
                    <Check className="w-4 h-4" />
                    <span>Manually completed</span>
                  </span>
                )}
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <dt className="text-[13px] text-[var(--prof-text-muted)]">Platform</dt>
              <dd className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--prof-text-primary)]">
                {logoKey !== 'manual' && <PlatformLogo platformKey={logoKey} size={18} />}
                <span>{platformName}</span>
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <dt className="text-[13px] text-[var(--prof-text-muted)]">Difficulty</dt>
              <dd>
                <DifficultyIndicator difficulty={mountedItem.difficulty} />
              </dd>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-3">
              <dt className="text-[13px] text-[var(--prof-text-muted)]">Topic track</dt>
              <dd>
                <Link
                  to={`/topic/${mountedItem.topicSlug}`}
                  onClick={onClose}
                  className="text-[13.5px] font-medium text-[var(--prof-text-primary)] hover:text-[var(--prof-mint)] transition-colors"
                >
                  {mountedItem.topic}
                </Link>
              </dd>
            </div>

            {mountedItem.submittedAt && (
              <div className="py-3.5 flex items-center justify-between gap-3">
                <dt className="text-[13px] text-[var(--prof-text-muted)]">
                  CareerQuant recorded at
                </dt>
                <dd className="text-[13.5px] text-[var(--prof-text-primary)] tabular-nums text-right">
                  {formatTimestampTooltip(mountedItem.submittedAt)}
                </dd>
              </div>
            )}

            {mountedItem.verified && mountedItem.verifiedAt && (
              <div className="py-3.5 flex items-center justify-between gap-3">
                <dt className="text-[13px] text-[var(--prof-text-muted)]">Verified at</dt>
                <dd className="text-[13.5px] text-[var(--prof-text-primary)] tabular-nums text-right">
                  {formatTimestampTooltip(mountedItem.verifiedAt)}
                </dd>
              </div>
            )}

            {mountedItem.verified && mountedItem.externalSolvedAt && (
              <div className="py-3.5 flex items-center justify-between gap-3">
                <dt className="text-[13px] text-[var(--prof-text-muted)]">Platform accepted at</dt>
                <dd className="text-[13.5px] text-[var(--prof-mint)] tabular-nums text-right">
                  {formatTimestampTooltip(mountedItem.externalSolvedAt)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-[var(--prof-divider)] bg-[var(--prof-panel-bg)] flex flex-wrap items-center justify-end gap-2.5">
          {hasProblemUrl && (
            <a
              href={mountedItem.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors"
            >
              <span>Open problem</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {mountedItem.visualizerSlug && (
            <Link
              to={`/visualizers/${encodeURIComponent(mountedItem.visualizerSlug)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] text-[13.5px] font-semibold text-[var(--prof-mint)] hover:opacity-90 transition-opacity"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Visualizer</span>
            </Link>
          )}

          <Link
            to={`/problem/${mountedItem.problemId}/solution`}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity"
          >
            <Code2 className="w-4 h-4" />
            <span>View solution</span>
          </Link>
        </div>
      </aside>
    </div>,
    document.body
  );
};
