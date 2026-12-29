import React from 'react';

interface GraphEdgeProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active?: boolean;
  visited?: boolean;
}

/**
 * Connecting SVG graph/tree edge with smooth stroke-dashoffset reveal when traversed.
 */
export const GraphEdge: React.FC<GraphEdgeProps> = ({
  x1,
  y1,
  x2,
  y2,
  active = false,
  visited = false,
}) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.ceil(Math.hypot(dx, dy)) + 2;

  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="var(--vis-svg-connector)"
        strokeOpacity={0.55}
        strokeWidth={1.35}
        strokeLinecap="round"
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        className="vis-anim-draw"
        stroke="var(--vis-mint)"
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeDasharray={length}
        strokeDashoffset={active || visited ? 0 : length}
        style={{ opacity: active ? 1 : visited ? 0.65 : 0 }}
      />
    </g>
  );
};
