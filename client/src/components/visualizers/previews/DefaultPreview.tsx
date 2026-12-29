import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import type { VisualizerAlgorithm } from '../../../data/visualizers';
import { getEffectiveVisualizerType } from '../../../utils/visualizerDisplay';
import { ArrayCell } from '../primitives/ArrayCell';
import { Bar } from '../primitives/Bar';
import { GraphEdge } from '../primitives/GraphEdge';
import { GraphNode } from '../primitives/GraphNode';
import { Pointer } from '../primitives/Pointer';
import { resolveFallbackPreset, type FallbackPresetKey } from '../registry/previewKey';

interface DefaultPreviewProps {
  visualizer: VisualizerAlgorithm;
  isActive: boolean;
  reducedMotion: boolean;
  inView?: boolean;
}

const FALLBACK_DURATIONS = [450, 450, 650];

/**
 * Clean category-, preset-, and pillar-aware SVG diagrams for visualizers
 * using preset overrides or category fallback detection.
 */
export const DefaultPreview: React.FC<DefaultPreviewProps> = ({
  visualizer,
  isActive,
  reducedMotion,
  inView = true,
}) => {
  const { step } = usePreviewAnimation({
    isActive,
    reducedMotion,
    inView,
    stepDurationsMs: FALLBACK_DURATIONS,
  });

  const vtype = getEffectiveVisualizerType(visualizer);
  const preset: FallbackPresetKey = resolveFallbackPreset(
    visualizer.slug,
    visualizer.category,
    visualizer.name,
    vtype,
    visualizer.previewPreset
  );

  if (preset === 'stack') {
    const items = ['10', '24', '37', '52'];
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        <path
          d="M 118 22 L 118 96 L 202 96 L 202 22"
          fill="none"
          stroke="var(--vis-svg-inactive-border)"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {items.map((val, idx) => {
          const isTop = idx === items.length - 1;
          const lift = isTop && step === 2 ? -8 : 0;
          return (
            <g key={val} className="vis-anim-move" style={{ transform: `translateY(${lift}px)` }}>
              <ArrayCell
                x={127}
                y={74 - idx * 17}
                width={66}
                height={15}
                value={val}
                state={isTop ? (step >= 1 ? 'mint-fill' : 'mint-outline') : 'default'}
                fontSize={9.5}
                rx={3.5}
              />
            </g>
          );
        })}
        <text x={228} y={34} fontSize={10} className="vis-mono" fill="var(--vis-mint)" fontWeight={600}>
          TOP
        </text>
      </svg>
    );
  }

  if (preset === 'queue') {
    const items = ['10', '24', '37', '52'];
    const activeFront = step === 1 ? 0 : step === 2 ? 1 : -1;
    const activeRear = step === 0 ? 3 : step === 2 ? 3 : -1;
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        <line x1={60} y1={34} x2={260} y2={34} stroke="var(--vis-svg-inactive-border)" strokeWidth={1.4} />
        <line x1={60} y1={78} x2={260} y2={78} stroke="var(--vis-svg-inactive-border)" strokeWidth={1.4} />
        {items.map((val, idx) => {
          const isFront = idx === 0;
          const isRear = idx === items.length - 1;
          const isFrontDequeue = isFront && step === 2;
          return (
            <g
              key={val}
              className="vis-anim-move"
              style={{ transform: `translateX(${isFrontDequeue ? -12 : 0}px)` }}
            >
              <ArrayCell
                x={72 + idx * 45}
                y={40}
                width={38}
                height={32}
                value={val}
                state={
                  idx === activeFront
                    ? 'mint-fill'
                    : idx === activeRear || (step === 0 && isFront)
                    ? 'mint-outline'
                    : isFrontDequeue
                    ? 'dimmed'
                    : 'default'
                }
                fontSize={11.5}
              />
              {isFront && (
                <text x={75} y={96} fontSize={9.5} className="vis-mono" fill="var(--vis-mint)" fontWeight={600}>
                  FRONT
                </text>
              )}
              {isRear && (
                <text x={213} y={96} fontSize={9.5} className="vis-mono" fill="var(--vis-text-muted)" fontWeight={600}>
                  REAR
                </text>
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  if (preset === 'searching') {
    const ptrIdx = step === 0 ? 2 : step === 1 ? 3 : 4;
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        <Pointer x={68 + 2 * 40 + 17} y={37} translateX={(ptrIdx - 2) * 40} size={9} />
        {[4, 9, 15, 22, 31].map((v, i) => (
          <ArrayCell
            key={v}
            x={68 + i * 40}
            y={48}
            width={34}
            height={32}
            value={v}
            state={i === ptrIdx ? 'mint-fill' : i < ptrIdx ? 'dimmed' : 'default'}
            fontSize={11.5}
          />
        ))}
      </svg>
    );
  }

  if (preset === 'sorting') {
    const bars = [26, 48, 20, 62, 38, 54, 68];
    const active = step === 0 ? 3 : (step + 2) % bars.length;
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        {bars.map((h, i) => (
          <Bar
            key={i}
            x={66}
            y={94 - h}
            width={20}
            height={h}
            translateX={i * 27}
            state={i === active ? 'mint' : 'default'}
          />
        ))}
      </svg>
    );
  }

  if (preset === 'tree') {
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        <GraphEdge x1={160} y1={24} x2={114} y2={58} active={step === 1} visited={step > 1} />
        <GraphEdge x1={160} y1={24} x2={206} y2={58} visited={step >= 1} />
        <GraphEdge x1={114} y1={58} x2={88} y2={92} active={step === 2} />
        <GraphEdge x1={114} y1={58} x2={140} y2={92} />
        <GraphNode cx={160} cy={24} r={12.5} label={8} state={step === 0 ? 'discovered' : 'processed'} fontSize={11} />
        <GraphNode cx={114} cy={58} r={12.5} label={4} state={step === 1 ? 'processing' : 'discovered'} fontSize={11} />
        <GraphNode cx={206} cy={58} r={12.5} label={12} state="discovered" fontSize={11} />
        <GraphNode cx={88} cy={92} r={12.5} label={2} state={step === 2 ? 'processing' : 'unvisited'} fontSize={11} />
        <GraphNode cx={140} cy={92} r={12.5} label={6} state="unvisited" fontSize={11} />
      </svg>
    );
  }

  if (preset === 'graph') {
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        <GraphEdge x1={96} y1={56} x2={156} y2={26} active={step === 1} visited={step > 1} />
        <GraphEdge x1={156} y1={26} x2={224} y2={56} active={step === 2} visited={step > 2} />
        <GraphEdge x1={96} y1={56} x2={156} y2={86} />
        <GraphEdge x1={156} y1={86} x2={224} y2={56} />
        <GraphNode cx={96} cy={56} r={13} label="S" state={step === 0 ? 'discovered' : 'processing'} fontSize={11} />
        <GraphNode cx={156} cy={26} r={13} label="U" state={step >= 1 ? 'discovered' : 'unvisited'} fontSize={11} />
        <GraphNode cx={156} cy={86} r={13} label="V" state="unvisited" fontSize={11} />
        <GraphNode cx={224} cy={56} r={13} label="T" state={step >= 2 ? 'discovered' : 'unvisited'} fontSize={11} />
      </svg>
    );
  }

  if (preset === 'linked-list') {
    const activeNode = step % 3;
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <g key={idx}>
            <ArrayCell
              x={54 + idx * 80}
              y={40}
              width={48}
              height={30}
              value={idx === 0 ? '12' : idx === 1 ? '25' : '40'}
              state={idx === activeNode ? 'mint-outline' : 'default'}
              fontSize={11.5}
            />
            {idx < 2 && (
              <path
                d={`M ${106 + idx * 80} 55 L ${128 + idx * 80} 55 M ${124 + idx * 80} 51 L ${129 + idx * 80} 55 L ${124 + idx * 80} 59`}
                fill="none"
                stroke="var(--vis-svg-connector)"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        ))}
      </svg>
    );
  }

  if (preset === 'dp-grid') {
    const rows = 4;
    const cols = 4;
    return (
      <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
        {Array.from({ length: rows }).map((_, r) =>
          Array.from({ length: cols }).map((__, c) => {
            const isActiveCell =
              step === 0
                ? r === c
                : step === 1
                ? r <= 1 && c <= 2
                : r + c <= 3;
            return (
              <rect
                key={`${r}-${c}`}
                x={124 + c * 19}
                y={21 + r * 18}
                width={14}
                height={14}
                rx={3}
                className="vis-anim-fast"
                fill={isActiveCell ? 'var(--vis-mint)' : 'var(--vis-svg-cell-bg)'}
                fillOpacity={isActiveCell ? 0.85 : 1}
                stroke={isActiveCell ? 'var(--vis-mint)' : 'var(--vis-svg-inactive-border)'}
                strokeWidth={1.2}
              />
            );
          })
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 112" className="vis-svg w-[88%] max-w-[296px] h-auto" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n, i) => (
        <ArrayCell
          key={n}
          x={60 + i * 41}
          y={40}
          width={34}
          height={32}
          value={n * 3}
          state={i === step % 5 ? 'mint-outline' : 'default'}
          fontSize={11.5}
        />
      ))}
    </svg>
  );
};
