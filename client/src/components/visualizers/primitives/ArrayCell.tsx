import React from 'react';

export type ArrayCellState = 'default' | 'mint-fill' | 'mint-outline' | 'dimmed' | 'dashed';

interface ArrayCellProps {
  x: number;
  y: number;
  width?: number;
  height?: number;
  value?: string | number;
  state?: ArrayCellState;
  showCheckmark?: boolean;
  checkmarkVisible?: boolean;
  fontSize?: number;
  rx?: number;
}

/**
 * Theme-aware SVG array/matrix cell primitive with animated state transitions.
 */
export const ArrayCell: React.FC<ArrayCellProps> = ({
  x,
  y,
  width = 36,
  height = 33,
  value,
  state = 'default',
  showCheckmark = false,
  checkmarkVisible = false,
  fontSize = 12,
  rx = 5,
}) => {
  const isMintFill = state === 'mint-fill';
  const isMintOutline = state === 'mint-outline';
  const isDimmed = state === 'dimmed';
  const isDashed = state === 'dashed';

  const fill = isMintFill
    ? 'var(--vis-mint)'
    : isDashed
    ? 'transparent'
    : 'var(--vis-svg-cell-bg)';

  const stroke = isMintFill || isMintOutline
    ? 'var(--vis-mint)'
    : 'var(--vis-svg-inactive-border)';

  const strokeWidth = isMintOutline ? 1.8 : 1.25;
  const opacity = isDimmed ? 0.3 : isDashed ? 0.55 : 1;

  const textColor = isMintFill ? 'var(--vis-mint-text-on)' : 'var(--vis-text-primary)';
  const checkColor = isMintFill ? 'var(--vis-mint-text-on)' : 'var(--vis-mint)';

  const cx = x + width / 2;
  const cy = y + height / 2;

  return (
    <g
      className="vis-anim"
      style={{ opacity }}
    >
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={rx}
        className="vis-anim-fast"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={isDashed ? '3.5 2.5' : undefined}
      />

      {value !== undefined && value !== '' && (
        <text
          x={cx}
          y={cy + 0.5}
          textAnchor="middle"
          dominantBaseline="central"
          className="vis-mono vis-anim-fast"
          fontSize={fontSize}
          fontWeight={isMintFill ? 700 : 600}
          fill={textColor}
        >
          {value}
        </text>
      )}

      {showCheckmark && (
        <path
          d={`M ${cx - 5.5} ${cy + 0.5} L ${cx - 1.5} ${cy + 4.5} L ${cx + 6} ${cy - 4.5}`}
          fill="none"
          stroke={checkColor}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="vis-anim-draw"
          strokeDasharray={22}
          strokeDashoffset={checkmarkVisible ? 0 : 22}
          style={{ opacity: checkmarkVisible ? 1 : 0 }}
        />
      )}
    </g>
  );
};
