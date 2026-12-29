import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { ArrayCell, type ArrayCellState } from '../primitives/ArrayCell';
import { Pointer } from '../primitives/Pointer';

export interface PreviewComponentProps {
  isActive: boolean;
  reducedMotion: boolean;
  inView?: boolean;
}

const VALUES = [2, 5, 8, 12, 16, 23, 38] as const;
const CELL_W = 36;
const CELL_H = 34;
const GAP = 6;
const STEP_X = CELL_W + GAP;
const START_X = 16; // (320 - (7 * 36 + 6 * 6)) / 2
const CELL_Y = 48;

const STEP_DURATIONS_MS = [420, 460, 620, 460, 560, 820];

/**
 * Binary Search interactive preview demonstrating searching for `16` in `[2, 5, 8, 12, 16, 23, 38]`.
 * Resting state highlights the midpoint `12` with the pointer centered above it.
 */
export const BinarySearchPreview: React.FC<PreviewComponentProps> = ({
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

  // Pointer target index across phases
  let pointerIdx = 3; // Resting: middle element 12
  if (step === 1 || step === 2) pointerIdx = 3;
  else if (step === 3 || step === 4) pointerIdx = 5; // 23
  else if (step === 5 || step === 6) pointerIdx = 4; // 16

  const pointerTranslateX = (pointerIdx - 3) * STEP_X;
  const basePointerX = START_X + 3 * STEP_X + CELL_W / 2;

  const getCellState = (idx: number): ArrayCellState => {
    if (step === 0 || step === 1) {
      return idx === 3 ? 'mint-fill' : 'default';
    }
    if (step === 2) {
      return idx <= 3 ? 'dimmed' : 'default';
    }
    if (step === 3) {
      if (idx <= 3) return 'dimmed';
      return idx === 5 ? 'mint-fill' : 'default';
    }
    if (step === 4) {
      return idx <= 3 || idx >= 5 ? 'dimmed' : 'default';
    }
    // step 5 or 6: target 16 found
    if (idx === 4) return 'mint-fill';
    return 'dimmed';
  };

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Binary Search visualization preview"
    >
      {/* Target confirmation ring on found step */}
      {step === 6 && (
        <rect
          x={START_X + 4 * STEP_X - 3}
          y={CELL_Y - 3}
          width={CELL_W + 6}
          height={CELL_H + 6}
          rx={7.5}
          fill="none"
          stroke="var(--vis-mint)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          className="vis-anim-fast"
        />
      )}

      <Pointer x={basePointerX} y={37} translateX={pointerTranslateX} size={9.5} />

      {VALUES.map((val, idx) => (
        <ArrayCell
          key={val}
          x={START_X + idx * STEP_X}
          y={CELL_Y}
          width={CELL_W}
          height={CELL_H}
          value={val}
          state={getCellState(idx)}
          fontSize={12.5}
        />
      ))}
    </svg>
  );
};
