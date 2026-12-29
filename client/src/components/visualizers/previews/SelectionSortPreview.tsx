import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { Bar, type BarVisualState } from '../primitives/Bar';
import type { PreviewComponentProps } from './BinarySearchPreview';

// Selection sort array: [4, 7, 2, 6, 9, 5, 8, 10, 11]
const BARS = [
  { id: 's0', val: 4, height: 28 },
  { id: 's1', val: 7, height: 46 },
  { id: 's2', val: 2, height: 17 },
  { id: 's3', val: 6, height: 40 },
  { id: 's4', val: 9, height: 57 },
  { id: 's5', val: 5, height: 34 },
  { id: 's6', val: 8, height: 51 },
  { id: 's7', val: 10, height: 63 },
  { id: 's8', val: 11, height: 69 },
] as const;

const BAR_W = 20;
const GAP = 7;
const STEP_X = BAR_W + GAP;
const START_X = 42;
const BASELINE_Y = 96;

interface SelectionPhase {
  order: number[];
  minSlot: number;
  scanSlot: number | null;
  sortedCount: number;
}

const PHASES: SelectionPhase[] = [
  // Step 0 (Resting): minimum candidate (2 at slot 2) highlighted mint
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], minSlot: 2, scanSlot: null, sortedCount: 0 },
  // Step 1: Pass 1 starts, mark first unsorted element (4) as initial min
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], minSlot: 0, scanSlot: null, sortedCount: 0 },
  // Step 2: Scan slot 1 (7 >= 4, min stays 0)
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], minSlot: 0, scanSlot: 1, sortedCount: 0 },
  // Step 3: Scan slot 2 (2 < 4 -> min transfers to slot 2!)
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], minSlot: 2, scanSlot: 3, sortedCount: 0 },
  // Step 4: Finish scanning remaining unsorted elements, min remains 2
  { order: [0, 1, 2, 3, 4, 5, 6, 7, 8], minSlot: 2, scanSlot: 6, sortedCount: 0 },
  // Step 5: Swap min (2) into sorted position 0 -> [2, 7, 4, 6, 9, 5, 8, 10, 11]
  { order: [2, 1, 0, 3, 4, 5, 6, 7, 8], minSlot: -1, scanSlot: null, sortedCount: 1 },
  // Step 6: Pass 2 scan -> min transfers to slot 2 (4)
  { order: [2, 1, 0, 3, 4, 5, 6, 7, 8], minSlot: 2, scanSlot: 4, sortedCount: 1 },
  // Step 7: Swap min (4) into slot 1 -> [2, 4, 7, 6, 9, 5, 8, 10, 11]
  { order: [2, 0, 1, 3, 4, 5, 6, 7, 8], minSlot: -1, scanSlot: null, sortedCount: 2 },
];

const STEP_DURATIONS_MS = [360, 320, 380, 380, 440, 420, 760];

/**
 * Selection Sort preview contrasting the current scan cursor, current minimum, and sorted prefix.
 */
export const SelectionSortPreview: React.FC<PreviewComponentProps> = ({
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

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Selection Sort visualization preview"
    >
      {BARS.map((bar, origIdx) => {
        const slotIdx = phase.order.indexOf(origIdx);
        let state: BarVisualState = 'default';
        if (slotIdx === phase.minSlot) state = 'mint';
        else if (phase.scanSlot !== null && slotIdx === phase.scanSlot) state = 'outline';
        else if (slotIdx < phase.sortedCount) state = 'sorted';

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
