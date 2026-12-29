import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { Bar, type BarVisualState } from '../primitives/Bar';
import { CurvedArrow } from '../primitives/CurvedArrow';
import type { PreviewComponentProps } from './BinarySearchPreview';

// Persistent bar entities for [2, 3, 4, 7, 5, 6, 8, 9, 10]
const BARS = [
  { id: 'b0', val: 2, height: 15 },
  { id: 'b1', val: 3, height: 22 },
  { id: 'b2', val: 4, height: 30 },
  { id: 'b3', val: 7, height: 50 },
  { id: 'b4', val: 5, height: 37 },
  { id: 'b5', val: 6, height: 43 },
  { id: 'b6', val: 8, height: 56 },
  { id: 'b7', val: 9, height: 63 },
  { id: 'b8', val: 10, height: 70 },
] as const;

const BAR_W = 20;
const GAP = 7;
const STEP_X = BAR_W + GAP;
const START_X = 42; // (320 - (9 * 20 + 8 * 7)) / 2 = 42
const BASELINE_Y = 96;

interface BubblePhase {
  order: number[];
  pair: [number, number] | null;
  showArrow: boolean;
  sortedFrom?: number;
}

const PHASES: BubblePhase[] = [
  // Step 0 (Resting): slots 3 & 4 (7 and 5) highlighted mint with curved swap arrow
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], pair: [3, 4], showArrow: true },
  // Step 1: start scan near prefix (slots 2 & 3 -> 4 < 7, no swap)
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], pair: [2, 3], showArrow: false },
  // Step 2: advance to (3, 4) -> 7 > 5, show curved swap arrow
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], pair: [3, 4], showArrow: true },
  // Step 3: swap 7 and 5 physically into slots 4 & 3
  { order: [0, 1, 2, 4, 3, 5, 6, 7, 8], pair: [3, 4], showArrow: false },
  // Step 4: compare slots (4, 5) -> 7 > 6, show curved swap arrow
  { order: [0, 1, 2, 4, 3, 5, 6, 7, 8], pair: [4, 5], showArrow: true },
  // Step 5: swap 7 and 6 physically into slots 5 & 4
  { order: [0, 1, 2, 4, 5, 3, 6, 7, 8], pair: [4, 5], showArrow: false },
  // Step 6: verify (5, 6) -> 7 < 8, highlight sorted pass complete & hold
  { order: [0, 1, 2, 4, 5, 3, 6, 7, 8], pair: null, showArrow: false, sortedFrom: 5 },
];

const STEP_DURATIONS_MS = [340, 380, 460, 400, 460, 760];

/**
 * Bubble Sort preview using persistent bar identities moving smoothly via translateX.
 */
export const BubbleSortPreview: React.FC<PreviewComponentProps> = ({
  isActive,
  reducedMotion,
  inView = true,
}) => {
  const { step } = usePreviewAnimation({
    isActive,
    reducedMotion,
    inView,
    stepDurationsMs: STEP_DURATIONS_MS,
  });

  const phase = PHASES[step] ?? PHASES[0];

  const getArrowCoords = () => {
    const [leftSlot, rightSlot] = phase.pair || [3, 4];
    const leftBar = BARS[phase.order[leftSlot]];
    const rightBar = BARS[phase.order[rightSlot]];
    const topY = BASELINE_Y - Math.max(leftBar.height, rightBar.height) - 7;
    return {
      x1: START_X + leftSlot * STEP_X + BAR_W / 2,
      x2: START_X + rightSlot * STEP_X + BAR_W / 2,
      y: Math.max(16, topY),
    };
  };

  const arrow = getArrowCoords();

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Bubble Sort visualization preview"
    >
      <CurvedArrow
        x1={arrow.x1}
        y1={arrow.y}
        x2={arrow.x2}
        y2={arrow.y}
        arcHeight={12}
        doubleEnded={true}
        visible={phase.showArrow && Boolean(phase.pair)}
      />

      {BARS.map((bar, origIdx) => {
        const slotIdx = phase.order.indexOf(origIdx);
        const isPair = phase.pair !== null && (slotIdx === phase.pair[0] || slotIdx === phase.pair[1]);
        const isSorted = phase.sortedFrom !== undefined && slotIdx >= phase.sortedFrom;
        const state: BarVisualState = isPair ? 'mint' : isSorted ? 'sorted' : 'default';

        return (
          <Bar
            key={bar.id}
            x={START_X}
            y={BASELINE_Y - bar.height}
            width={BAR_W}
            height={bar.height}
            translateX={slotIdx * STEP_X}
            state={state}
          />
        );
      })}
    </svg>
  );
};
