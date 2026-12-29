import React from 'react';
import { usePreviewAnimation } from '../../../hooks/usePreviewAnimation';
import { ArrayCell, type ArrayCellState } from '../primitives/ArrayCell';
import type { PreviewComponentProps } from './BinarySearchPreview';

const CELL_COUNT = 7;
const CELL_SIZE = 34;
const GAP = 7;
const STEP_X = CELL_SIZE + GAP;
const START_X = 20; // (320 - (7 * 34 + 6 * 7)) / 2
const CELL_Y = 39;

const STEP_DURATIONS_MS = [250, 270, 270, 270, 270, 290, 320, 780];

/**
 * Linear Search sequential scan preview drawing checkmarks smoothly via stroke-dashoffset
 * until locating target index 5 (6th cell).
 */
export const LinearSearchPreview: React.FC<PreviewComponentProps> = ({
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

  // Resting state (step 0): first 3 cells checked with mint outlines, 4th cell active mint outline
  const checkedCount = step === 0 ? 3 : step === 1 ? 0 : Math.min(step - 1, 5);
  const activeIdx = step === 0 ? 3 : Math.min(step - 1, 5);
  const foundIdx = step >= 7 ? 5 : -1;

  const getCellState = (idx: number): ArrayCellState => {
    if (idx === foundIdx) return 'mint-fill';
    if (idx < checkedCount || idx === activeIdx) return 'mint-outline';
    return 'default';
  };

  return (
    <svg
      viewBox="0 0 320 112"
      className="vis-svg w-[88%] max-w-[296px] h-auto"
      role="img"
      aria-label="Linear Search visualization preview"
    >
      {Array.from({ length: CELL_COUNT }).map((_, idx) => {
        const isChecked = idx < checkedCount || idx === foundIdx;
        return (
          <ArrayCell
            key={idx}
            x={START_X + idx * STEP_X}
            y={CELL_Y}
            width={CELL_SIZE}
            height={CELL_SIZE}
            state={getCellState(idx)}
            showCheckmark={true}
            checkmarkVisible={isChecked}
            rx={5.5}
          />
        );
      })}
    </svg>
  );
};
