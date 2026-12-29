import React from 'react';

export type BarVisualState = 'default' | 'mint' | 'outline' | 'sorted' | 'dimmed' | 'dashed';

interface BarProps {
  x: number;
  y: number;
  width: number;
  height: number;
  state?: BarVisualState;
  translateX?: number;
  translateY?: number;
  radius?: number;
}

/**
 * Persistent SVG vertical sorting bar driven via CSS transform so bar identities slide smoothly
 * when swapping or shifting positions.
 */
export const Bar: React.FC<BarProps> = ({
  x,
  y,
  width,
  height,
  state = 'default',
  translateX = 0,
  translateY = 0,
  radius = 2.5,
}) => {
  const isMint = state === 'mint';
  const isOutline = state === 'outline';
  const isSorted = state === 'sorted';
  const isDashed = state === 'dashed';
  const isDimmed = state === 'dimmed';

  const fill = isMint
    ? 'var(--vis-mint)'
    : isSorted
    ? 'var(--vis-mint)'
    : isDashed
    ? 'transparent'
    : 'var(--vis-svg-inactive)';

  const fillOpacity = isSorted ? 0.58 : isDimmed ? 0.35 : 1;
  const stroke = isOutline
    ? 'var(--vis-text-primary)'
    : isDashed
    ? 'var(--vis-svg-connector)'
    : isSorted
    ? 'var(--vis-mint)'
    : 'none';

  return (
    <g
      className="vis-anim-move"
      style={{ transform: `translate(${translateX}px, ${translateY}px)` }}
    >
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={radius}
        className="vis-anim-fast"
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={isDashed || isOutline ? 1.4 : isSorted ? 1 : 0}
        strokeDasharray={isDashed ? '3.5 2.5' : undefined}
      />
    </g>
  );
};
