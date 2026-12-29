import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { Bar, type BarVisualState } from '../primitives/Bar';
import { Pointer } from '../primitives/Pointer';
import type { PreviewComponentProps } from './BinarySearchPreview';

// Valid Lomuto partition example array: [3, 8, 2, 7, 5, 1, 9, 4, 6], pivot = 5 (original idx 4)
const BARS = [
  { id: 'q0', val: 3, height: 27 },
  { id: 'q1', val: 8, height: 60 },
  { id: 'q2', val: 2, height: 21 },
  { id: 'q3', val: 7, height: 54 },
  { id: 'q4', val: 5, height: 42 },
  { id: 'q5', val: 1, height: 15 },
  { id: 'q6', val: 9, height: 66 },
  { id: 'q7', val: 4, height: 33 },
  { id: 'q8', val: 6, height: 48 },
] as const;

const BAR_W = 20;
const GAP = 7;
const STEP_X = BAR_W + GAP;
const START_X = 42;
const BASELINE_Y = 96;

interface QuickPhase {
  order: number[]; // slot -> original Bar index
  compareSlots: number[];
  partitionDone?: boolean;
}

// Trace authentic Lomuto partition around pivot q4 (value 5):
// Initial: [3, 8, 2, 7, 5(P), 1, 9, 4, 6]
// Swap P to end: [3, 8, 2, 7, 6, 1, 9, 4, 5(P)]
// Compare 3 < 5 (store=1), 8 >= 5, 2 < 5 -> swap(1, 2): [3, 2, 8, 7, 6, 1, 9, 4, 5(P)]
// Compare 7 >= 5, 6 >= 5, 1 < 5 -> swap(2, 5): [3, 2, 1, 7, 6, 8, 9, 4, 5(P)]
// Compare 9 >= 5, 4 < 5 -> swap(3, 7): [3, 2, 1, 4, 6, 8, 9, 7, 5(P)]
// Final pivot swap(4, 8): [3, 2, 1, 4, 5(P), 8, 9, 7, 6]
const PHASES: QuickPhase[] = [
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], compareSlots: [] },
  { order: [0, 1, 2, 3, 8, 5, 6, 7, 4], compareSlots: [0] },
  { order: [0, 1, 2, 3, 8, 5, 6, 7, 4], compareSlots: [1, 2] },
  { order: [0, 2, 1, 3, 8, 5, 6, 7, 4], compareSlots: [5] },
  { order: [0, 2, 5, 3, 8, 1, 6, 7, 4], compareSlots: [7] },
  { order: [0, 2, 5, 7, 8, 1, 6, 3, 4], compareSlots: [4, 8] },
  { order: [0, 2, 5, 7, 4, 1, 6, 3, 8], compareSlots: [], partitionDone: true },
];

const STEP_DURATIONS_MS = [380, 420, 420, 420, 460, 820];

/**
 * Quick Sort preview showing Lomuto partition around pivot 5 with pointer tracking.
 */
export const QuickSortPreview: React.FC<PreviewComponentProps> = ({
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
  const pivotSlot = phase.order.indexOf(4);
  const basePivotX = START_X + 4 * STEP_X + BAR_W / 2;
  const pointerTranslateX = (pivotSlot - 4) * STEP_X;
  const pivotTopY = BASELINE_Y - BARS[4].height - 8;

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Quick Sort visualization preview"
    >
      <Pointer x={basePivotX} y={pivotTopY} translateX={pointerTranslateX} size={9.5} />

      {BARS.map((bar, origIdx) => {
        const slotIdx = phase.order.indexOf(origIdx);
        const isPivot = origIdx === 4;
        const isComparing = phase.compareSlots.includes(slotIdx);

        let state: BarVisualState = 'default';
        if (isPivot) state = 'mint';
        else if (isComparing) state = 'outline';
        else if (phase.partitionDone && slotIdx < pivotSlot) state = 'sorted';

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
