import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, PlayCircle, X } from 'lucide-react';
import VisualizerFrame from '../../../components/VisualizerFrame';
import { apiUrl } from '../../../config';
import { getAdminVisualizerPreviewToken } from '../../../utils/visualizerApi';
import type { VisualizerAlgorithm } from '../../../data/visualizers';

export interface VisualizerPreviewModalProps {
  isOpen: boolean;
  visualizer: VisualizerAlgorithm | null;
  onClose: () => void;
}

export const VisualizerPreviewModal: React.FC<VisualizerPreviewModalProps> = ({
  isOpen,
  visualizer,
  onClose,
}) => {
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [fetchingToken, setFetchingToken] = useState(false);

  const isDraft = Boolean(isOpen && visualizer && visualizer.status !== 'available');
  const targetIdOrSlug = visualizer?.id || visualizer?.slug || '';

  useEffect(() => {
    if (!isDraft || !targetIdOrSlug) {
      setPreviewToken(null);
      setTokenError(null);
      setFetchingToken(false);
      return;
    }

    let isMounted = true;
    setFetchingToken(true);
    setTokenError(null);
    setPreviewToken(null);

    getAdminVisualizerPreviewToken(targetIdOrSlug)
      .then((tok) => {
        if (isMounted) setPreviewToken(tok);
      })
      .catch((err: any) => {
        if (isMounted) setTokenError(err?.message || 'Unable to authorize preview.');
      })
      .finally(() => {
        if (isMounted) setFetchingToken(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isDraft, targetIdOrSlug]);

  if (!isOpen || !visualizer) return null;

  const rawRenderUrl = visualizer.renderUrl
    ? apiUrl(visualizer.renderUrl)
    : apiUrl(`/api/visualizers/render/${visualizer.slug}`);
  const cacheKey = visualizer.updatedAt
    ? new Date(visualizer.updatedAt).getTime()
    : visualizer.fileChecksum || '1';
  const separator = rawRenderUrl.includes('?') ? '&' : '?';
  const withCacheBuster = `${rawRenderUrl}${separator}v=${cacheKey}`;
  const previewSrc =
    isDraft && previewToken
      ? `${withCacheBuster}&previewToken=${encodeURIComponent(previewToken)}`
      : withCacheBuster;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 sm:p-6 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="surface my-auto max-h-[88vh] w-full max-w-5xl overflow-hidden rounded-3xl flex flex-col shadow-2xl border border-[var(--border-strong)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-6 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <PlayCircle size={18} className="text-teal-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Preview: {visualizer.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-hidden flex-1 flex flex-col min-h-0">
          {isDraft && fetchingToken ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-2.5 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
              <span>Preparing secure draft preview...</span>
            </div>
          ) : isDraft && tokenError ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center gap-2 text-center text-sm text-rose-500">
              <span>{tokenError}</span>
            </div>
          ) : (
            <VisualizerFrame
              key={`${visualizer.slug}-${cacheKey}-${previewToken || 'live'}`}
              src={previewSrc}
              title={visualizer.name}
              status={visualizer.status}
              aspectRatio="video"
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
