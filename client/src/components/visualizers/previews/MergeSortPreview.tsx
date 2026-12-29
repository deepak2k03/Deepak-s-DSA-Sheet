import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { ArrayCell, type ArrayCellState } from '../primitives/ArrayCell';
import type { PreviewComponentProps } from './BinarySearchPreview';

const LEFT_GROUP = [2, 8, 16] as const;
const RIGHT_GROUP = [5, 12, 23] as const;
const MERGED = [2, 5, 8, 12, 16, 23] as const;

const IN_CELL_W = 30;
const IN_CELL_H = 24;
const IN_GAP = 4;

// Top groups positioned symmetrically around center X = 160
const LEFT_START_X = 48; // 3*30 + 2*4 = 98 -> ends at 146
const RIGHT_START_X = 174; // ends at 272
const TOP_Y = 12;

// Output array centered below (6*31 + 5*4 = 206 -> starts at 57)
const OUT_CELL_W = 31;
const OUT_CELL_H = 26;
const OUT_GAP = 4;
const OUT_START_X = 57;
const OUT_Y = 74;

const STEP_DURATIONS_MS = [340, 380, 380, 380, 380, 380, 380, 820];

// Trace merge indices at each step (leftConsumed, rightConsumed, activeSource)
interface MergePhase {
  placedCount: number;
  leftConsumed: number;
  rightConsumed: number;
  comparingLeft: number;
  comparingRight: number;
  activeBranch: 'none' | 'left' | 'right';
}

const PHASES: MergePhase[] = [
  // Step 0 (Resting): all 6 input & output values visible cleanly
  { placedCount: 6, leftConsumed: 0, rightConsumed: 0, comparingLeft: -1, comparingRight: -1, activeBranch: 'none' },
  // Step 1: output clears to placeholders, compare 2 vs 5
  { placedCount: 0, leftConsumed: 0, rightConsumed: 0, comparingLeft: 0, comparingRight: 0, activeBranch: 'none' },
  // Step 2: move 2 -> output[0], compare 8 vs 5
  { placedCount: 1, leftConsumed: 1, rightConsumed: 0, comparingLeft: 1, comparingRight: 0, activeBranch: 'left' },
  // Step 3: move 5 -> output[1], compare 8 vs 12
  { placedCount: 2, leftConsumed: 1, rightConsumed: 1, comparingLeft: 1, comparingRight: 1, activeBranch: 'right' },
  // Step 4: move 8 -> output[2], compare 16 vs 12
  { placedCount: 3, leftConsumed: 2, rightConsumed: 1, comparingLeft: 2, comparingRight: 1, activeBranch: 'left' },
  // Step 5: move 12 -> output[3], compare 16 vs 23 (matches Image 2!)
  { placedCount: 4, leftConsumed: 2, rightConsumed: 2, comparingLeft: 2, comparingRight: 2, activeBranch: 'right' },
  // Step 6: move 16 -> output[4], only 23 remains
  { placedCount: 5, leftConsumed: 3, rightConsumed: 2, comparingLeft: -1, comparingRight: 2, activeBranch: 'left' },
  // Step 7: move 23 -> output[5], complete
  { placedCount: 6, leftConsumed: 3, rightConsumed: 3, comparingLeft: -1, comparingRight: -1, activeBranch: 'right' },
  // Step 8: hold final merged array
  { placedCount: 6, leftConsumed: 3, rightConsumed: 3, comparingLeft: -1, comparingRight: -1, activeBranch: 'none' },
];

/**
 * Merge Sort preview demonstrating two-way merging from two sorted subarrays into the output array.
 */
export const MergeSortPreview: React.FC<PreviewComponentProps> = ({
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

  const getLeftState = (idx: number): ArrayCellState => {
    if (step === 0) return 'default';
    if (idx < phase.leftConsumed) return 'dimmed';
    if (idx === phase.comparingLeft) return 'mint-outline';
    return 'default';
  };

  const getRightState = (idx: number): ArrayCellState => {
    if (step === 0) return 'default';
    if (idx < phase.rightConsumed) return 'dimmed';
    if (idx === phase.comparingRight) return 'mint-outline';
    return 'default';
  };

  const leftBranchMint = phase.activeBranch === 'left';
  const rightBranchMint = phase.activeBranch === 'right';
  const anyBranchMint = leftBranchMint || rightBranchMint;

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Merge Sort visualization preview"
    >
      {/* Left input array [2, 8, 16] */}
      {LEFT_GROUP.map((val, idx) => (
        <ArrayCell
          key={`l-${val}`}
          x={LEFT_START_X + idx * (IN_CELL_W + IN_GAP)}
          y={TOP_Y}
          width={IN_CELL_W}
          height={IN_CELL_H}
          value={val}
          state={getLeftState(idx)}
          fontSize={11.5}
          rx={4.5}
        />
      ))}

      {/* Right input array [5, 12, 23] */}
      {RIGHT_GROUP.map((val, idx) => (
        <ArrayCell
          key={`r-${val}`}
          x={RIGHT_START_X + idx * (IN_CELL_W + IN_GAP)}
          y={TOP_Y}
          width={IN_CELL_W}
          height={IN_CELL_H}
          value={val}
          state={getRightState(idx)}
          fontSize={11.5}
          rx={4.5}
        />
      ))}

      {/* Branching Merge Connectors */}
      <path
        d="M 97 39 L 97 45 Q 97 50 103 50 L 154 50 Q 160 50 160 56"
        fill="none"
        className="vis-anim-fast"
        stroke={leftBranchMint ? 'var(--vis-mint)' : 'var(--vis-svg-connector)'}
        strokeOpacity={leftBranchMint ? 1 : 0.72}
        strokeWidth={leftBranchMint ? 1.8 : 1.35}
        strokeLinecap="round"
      />
      <path
        d="M 223 39 L 223 45 Q 223 50 217 50 L 166 50 Q 160 50 160 56"
        fill="none"
        className="vis-anim-fast"
        stroke={rightBranchMint ? 'var(--vis-mint)' : 'var(--vis-svg-connector)'}
        strokeOpacity={rightBranchMint ? 1 : 0.72}
        strokeWidth={rightBranchMint ? 1.8 : 1.35}
        strokeLinecap="round"
      />
      <line
        x1={160}
        y1={53}
        x2={160}
        y2={66}
        className="vis-anim-fast"
        stroke={anyBranchMint ? 'var(--vis-mint)' : 'var(--vis-svg-connector)'}
        strokeWidth={anyBranchMint ? 1.8 : 1.4}
        strokeLinecap="round"
      />
      <path
        d="M 155.5 62 L 160 67.5 L 164.5 62"
        fill="none"
        className="vis-anim-fast"
        stroke={anyBranchMint ? 'var(--vis-mint)' : 'var(--vis-svg-connector)'}
        strokeWidth={anyBranchMint ? 1.8 : 1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Merged output array [2, 5, 8, 12, 16, 23] */}
      {MERGED.map((val, idx) => {
        const isFilled = step === 0 || idx < phase.placedCount;
        const justPlaced = step > 0 && idx === phase.placedCount - 1;
        return (
          <ArrayCell
            key={`out-${idx}`}
            x={OUT_START_X + idx * (OUT_CELL_W + OUT_GAP)}
            y={OUT_Y}
            width={OUT_CELL_W}
            height={OUT_CELL_H}
            value={isFilled ? val : undefined}
            state={isFilled ? (justPlaced ? 'mint-outline' : 'mint-outline') : 'dimmed'}
            fontSize={11.5}
            rx={4.5}
          />
        );
      })}
    </svg>
  );
};
