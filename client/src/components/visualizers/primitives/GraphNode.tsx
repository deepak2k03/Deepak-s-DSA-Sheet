import React from 'react';

export type GraphNodeState = 'unvisited' | 'discovered' | 'processing' | 'processed';

interface GraphNodeProps {
  cx: number;
  cy: number;
  r?: number;
  label: string | number;
  state?: GraphNodeState;
  fontSize?: number;
}

/**
 * Circular SVG node shared by graph and tree traversal previews.
 */
export const GraphNode: React.FC<GraphNodeProps> = ({
  cx,
  cy,
  r = 13.5,
  label,
  state = 'unvisited',
  fontSize = 11.5,
}) => {
  const isProcessing = state === 'processing';
  const isDiscovered = state === 'discovered';
  const isProcessed = state === 'processed';

  const fill = isProcessing
    ? 'var(--vis-mint)'
    : isProcessed
    ? 'var(--vis-mint-muted)'
    : 'var(--vis-svg-node-bg)';

  const stroke =
    isProcessing || isDiscovered || isProcessed
      ? 'var(--vis-mint)'
      : 'var(--vis-svg-inactive-border)';

  const strokeWidth = isProcessing || isDiscovered ? 1.9 : 1.4;
  const strokeOpacity = isProcessed ? 0.85 : 1;
  const textFill = isProcessing ? 'var(--vis-mint-text-on)' : 'var(--vis-text-primary)';

  return (
    <g className="vis-anim">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        className="vis-anim-fast"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
      />
      <text
        x={cx}
        y={cy + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        className="vis-mono vis-anim-fast"
        fontSize={fontSize}
        fontWeight={isProcessing ? 700 : 600}
        fill={textFill}
      >
        {label}
      </text>
    </g>
  );
};
