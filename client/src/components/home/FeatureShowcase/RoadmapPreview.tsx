import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  GUEST_ROADMAP_NODES,
  type GuestRoadmapNodeStatus,
} from '../../../utils/guestPreviewData';
import type { RoadmapPreviewResult } from '../../../utils/getRoadmapPreviewTopics';
import {
  FeaturePreviewFallback,
  FeaturePreviewSkeleton,
} from './FeaturePreviewSkeleton';

export interface RoadmapPreviewProps {
  mode: 'guest' | 'authenticated';
  loading: boolean;
  error: boolean;
  data: RoadmapPreviewResult | null;
  isActive: boolean;
  reducedMotion: boolean;
}

type GuestAnimPhase = 'rest' | 'completing-arrays' | 'connecting' | 'next-active';

interface DisplayRoadmapNode {
  slug: string;
  name: string;
  status: GuestRoadmapNodeStatus;
  progressText?: string;
}

export const RoadmapPreview: React.FC<RoadmapPreviewProps> = ({
  mode,
  loading,
  error,
  data,
  isActive,
  reducedMotion,
}) => {
  const [guestPhase, setGuestPhase] = useState<GuestAnimPhase>('rest');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const clearAll = () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };

    if (mode !== 'guest' || !isActive || reducedMotion) {
      clearAll();
      setGuestPhase('rest');
      return;
    }

    clearAll();
    // Single-run choreographed progression sequence:
    // Arrays checkmark draw -> downward connector draw -> Two Pointers activation -> hold -> restore
    timersRef.current.push(
      window.setTimeout(() => setGuestPhase('completing-arrays'), 80),
      window.setTimeout(() => setGuestPhase('connecting'), 480),
      window.setTimeout(() => setGuestPhase('next-active'), 840),
      window.setTimeout(() => setGuestPhase('rest'), 2350)
    );

    return clearAll;
  }, [isActive, mode, reducedMotion]);

  if (mode === 'authenticated') {
    if (loading) {
      return <FeaturePreviewSkeleton variant="roadmap" />;
    }
    if (error || !data) {
      return <FeaturePreviewFallback message="Roadmap preview unavailable" />;
    }
  }

  const displayNodes: DisplayRoadmapNode[] =
    mode === 'guest'
      ? GUEST_ROADMAP_NODES.map((node, idx) => {
          if (idx === 1 && guestPhase !== 'rest') {
            return { slug: node.slug, name: node.name, status: 'completed' };
          }
          if (idx === 2 && guestPhase === 'next-active') {
            return { slug: node.slug, name: node.name, status: 'current' };
          }
          return { slug: node.slug, name: node.name, status: node.status };
        })
      : (data?.nodes || []).map((node) => ({
          slug: node.slug,
          name: node.name,
          status: node.status,
          progressText: node.total > 0 ? `${node.solved}/${node.total}` : undefined,
        }));

  const isAuthHighlighted = mode === 'authenticated' && isActive && !reducedMotion;

  return (
    <div className="relative w-full max-w-[304px]">
      <div className="flex flex-col gap-[11px]">
        {displayNodes.map((node, idx) => {
          const isCompleted = node.status === 'completed';
          const isCurrent = node.status === 'current';
          const hasNext = idx < displayNodes.length - 1;
          const isConnectorLit =
            hasNext &&
            (isCompleted ||
              (mode === 'guest' &&
                idx === 1 &&
                (guestPhase === 'connecting' || guestPhase === 'next-active')));

          const shouldShowRowFocusGlow =
            isCurrent || (mode === 'authenticated' && data?.isAllCompleted && idx === displayNodes.length - 1);

          return (
            <div
              key={node.slug}
              className="relative grid grid-cols-[24px_minmax(0,1fr)] items-center gap-3.5 h-[40px]"
            >
              {/* Vertical track segment connecting circle i bottom to circle i+1 top */}
              {hasNext && (
                <div
                  className="pointer-events-none absolute left-[11px] top-[31px] z-0 h-[29px] w-[2px] overflow-hidden rounded-full bg-[var(--feat-node-track)]"
                  aria-hidden="true"
                >
                  <div
                    className="feat-connector-fill h-full w-full bg-[var(--feat-mint)]"
                    style={{
                      transform: isConnectorLit ? 'scaleY(1)' : 'scaleY(0)',
                      opacity: isConnectorLit ? 0.65 : 0,
                    }}
                  />
                </div>
              )}

              {/* Left circular status indicator */}
              <div className="relative z-10 flex items-center justify-center">
                <div
                  className="flex h-[22px] w-[22px] items-center justify-center rounded-full transition-all duration-300"
                  style={
                    isCompleted
                      ? {
                          backgroundColor: 'var(--feat-mint)',
                          border: '1.5px solid var(--feat-mint)',
                          color: 'var(--feat-node-done-text)',
                        }
                      : isCurrent
                        ? {
                            backgroundColor: 'var(--feat-active-bg)',
                            border: '2px solid var(--feat-mint)',
                            boxShadow: isAuthHighlighted
                              ? '0 0 0 4px rgba(85, 239, 196, 0.16)'
                              : '0 0 0 2px rgba(85, 239, 196, 0.08)',
                          }
                        : {
                            backgroundColor: 'var(--feat-node-idle-bg)',
                            border: '1.5px solid var(--feat-node-idle-border)',
                          }
                  }
                >
                  <svg
                    viewBox="0 0 14 14"
                    className="h-3 w-3 feat-svg-anim"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3.2 7.2L5.8 9.8L10.8 4.4"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="14"
                      strokeDashoffset={isCompleted ? 0 : 14}
                      style={{ opacity: isCompleted ? 1 : 0 }}
                    />
                  </svg>
                </div>
              </div>

              {/* Right pill row */}
              <div
                className="flex h-[40px] min-w-0 items-center justify-between gap-2 rounded-[10px] border px-4 transition-all duration-200"
                style={
                  shouldShowRowFocusGlow
                    ? {
                        backgroundColor: 'var(--feat-active-bg)',
                        borderColor: 'var(--feat-active-border)',
                      }
                    : {
                        backgroundColor: 'var(--feat-row-bg)',
                        borderColor: 'var(--feat-row-border)',
                      }
                }
              >
                <span
                  className={`truncate text-[13.5px] ${
                    shouldShowRowFocusGlow || isCompleted
                      ? 'font-semibold text-[var(--feat-row-text)]'
                      : 'font-medium text-[var(--feat-row-text)] opacity-85'
                  }`}
                >
                  {node.name}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  {mode === 'authenticated' && node.progressText && (
                    <span
                      className={`text-[11px] font-medium tabular-nums transition-opacity duration-200 ${
                        isActive ? 'opacity-100' : 'opacity-60'
                      } text-[var(--feat-row-muted)]`}
                    >
                      {node.progressText}
                    </span>
                  )}

                  {shouldShowRowFocusGlow && (
                    <ChevronRight
                      size={15}
                      strokeWidth={2.4}
                      className={`shrink-0 text-[var(--feat-mint)] transition-transform duration-200 ${
                        isAuthHighlighted ? 'translate-x-0.5' : ''
                      }`}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
