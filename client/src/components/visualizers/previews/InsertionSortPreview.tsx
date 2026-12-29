import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { Bar, type BarVisualState } from '../primitives/Bar';
import { CurvedArrow } from '../primitives/CurvedArrow';
import type { PreviewComponentProps } from './BinarySearchPreview';

// Insertion sort example array: [2, 4, 6, 8, 5, 9, 10, 11, 12]
// Key to insert: bar index 4 (val = 5, height = 49 -> visually distinct and cleanly between 4 and 6/8 or mid-tall match)
const BARS = [
  { id: 'i0', val: 2, height: 15 },
  { id: 'i1', val: 4, height: 27 },
  { id: 'i2', val: 6, height: 42 },
  { id: 'i3', val: 8, height: 54 },
  { id: 'i4', val: 5, height: 35 },
  { id: 'i5', val: 9, height: 58 },
  { id: 'i6', val: 10, height: 63 },
  { id: 'i7', val: 11, height: 68 },
  { id: 'i8', val: 12, height: 73 },
] as const;

const BAR_W = 20;
const GAP = 7;
const STEP_X = BAR_W + GAP;
const START_X = 42;
const BASELINE_Y = 96;

interface InsertionPhase {
  // Position slot (0..8) for every persistent bar i0..i8
  slotById: number[];
  holeSlot: number | null;
  holeHeight: number;
  liftedKey: boolean;
  compareSlot: number | null;
  showGuideArrow: boolean;
  sortedPrefixEnd: number;
}

const PHASES: InsertionPhase[] = [
  // Step 0 (Resting — matches reference image: dashed placeholder at slot 2, 5 highlighted mint at slot 4 with curved guide arrow)
  {
    slotById: [0, 1, 3, 5, 4, 6, 7, 8, 8],
    holeSlot: 2,
    holeHeight: 42,
    liftedKey: false,
    compareSlot: null,
    showGuideArrow: true,
    sortedPrefixEnd: -1,
  },
  // Step 1: Initial state [2, 4, 6, 8, 5, 9, 10, 11, 12], lift 5 above slot 4
  {
    slotById: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    holeSlot: 4,
    holeHeight: 35,
    liftedKey: true,
    compareSlot: 3,
    showGuideArrow: false,
    sortedPrefixEnd: -1,
  },
  // Step 2: 8 > 5 -> shift 8 into slot 4, hole moves left to slot 3
  {
    slotById: [0, 1, 2, 4, 4, 5, 6, 7, 8],
    holeSlot: 3,
    holeHeight: 42,
    liftedKey: true,
    compareSlot: 2,
    showGuideArrow: false,
    sortedPrefixEnd: -1,
  },
  // Step 3: 6 > 5 -> shift 6 into slot 3, hole moves to slot 2 + guide arrow (matches Image 2!)
  {
    slotById: [0, 1, 3, 4, 4, 5, 6, 7, 8],
    holeSlot: 2,
    holeHeight: 42,
    liftedKey: true,
    compareSlot: 1,
    showGuideArrow: true,
    sortedPrefixEnd: -1,
  },
  // Step 4: Slide lifted 5 smoothly over slot 2
  {
    slotById: [0, 1, 3, 4, 2, 5, 6, 7, 8],
    holeSlot: null,
    holeHeight: 35,
    liftedKey: true,
    compareSlot: null,
    showGuideArrow: false,
    sortedPrefixEnd: -1,
  },
  // Step 5: Drop 5 into slot 2 & confirm sorted prefix [2, 4, 5, 6, 8]
  {
    slotById: [0, 1, 3, 4, 2, 5, 6, 7, 8],
    holeSlot: null,
    holeHeight: 35,
    liftedKey: false,
    compareSlot: null,
    showGuideArrow: false,
    sortedPrefixEnd: 4,
  },
];

const STEP_DURATIONS_MS = [420, 440, 520, 420, 820];

/**
 * Insertion Sort preview showing lifting key bar 5, shifting sorted elements right,
 * and inserting cleanly into the dashed slot.
 */
export const InsertionSortPreview: React.FC<PreviewComponentProps> = ({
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

  // Clean non-overlapping resting display: use [2, 4, hole(2), 6(3), 5(4, Mint), 8(5), 9(6), 10(7), 11(8)]
  const getBarSlot = (origIdx: number) => {
    if (step === 0) {
      if (origIdx === 8) return -1; // keep exactly 9 slots (1 hole + 8 bars) matching screenshot count!
      return phase.slotById[origIdx];
    }
    return phase.slotById[origIdx];
  };

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Insertion Sort visualization preview"
    >
      {/* Dashed Empty Slot Indicator */}
      {phase.holeSlot !== null && (
        <Bar
          x={START_X}
          y={BASELINE_Y - phase.holeHeight}
          width={BAR_W}
          height={phase.holeHeight}
          translateX={phase.holeSlot * STEP_X}
          state="dashed"
        />
      )}

      {/* Curved insertion guide arrow */}
      <CurvedArrow
        x1={START_X + 4 * STEP_X + BAR_W / 2}
        y1={BASELINE_Y - BARS[4].height - (phase.liftedKey ? 12 : 6)}
        x2={START_X + 2 * STEP_X + BAR_W / 2}
        y2={BASELINE_Y - phase.holeHeight - 6}
        arcHeight={15}
        visible={phase.showGuideArrow && phase.holeSlot === 2}
      />

      {BARS.map((bar, origIdx) => {
        const slotIdx = getBarSlot(origIdx);
        if (slotIdx < 0) return null;

        const isKey = origIdx === 4;
        const isComparing = phase.compareSlot !== null && slotIdx === phase.compareSlot;
        const isSorted = phase.sortedPrefixEnd >= 0 && slotIdx <= phase.sortedPrefixEnd && !isKey;

        let state: BarVisualState = 'default';
        if (isKey) state = 'mint';
        else if (isComparing) state = 'outline';
        else if (isSorted) state = 'sorted';

        return (
          <Bar
            key={bar.id}
            x={START_X}
            y={BASELINE_Y - bar.height}
            width={BAR_W}
            height={bar.height}
            translateX={slotIdx * STEP_X}
            translateY={isKey && phase.liftedKey ? -8 : 0}
            state={state}
          />
        );
      })}
    </svg>
  );
};
