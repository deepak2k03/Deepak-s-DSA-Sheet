import React from 'react';

interface PointerProps {
  x: number;
  y?: number;
  translateX?: number;
  size?: number;
}

/**
 * Crisp downward Mint pointer triangle used in array search and pivot partitioning previews.
 */
export const Pointer: React.FC<PointerProps> = ({
  x,
  y = 26,
  translateX = 0,
  size = 9,
}) => {
  const halfW = size / 2;
  const h = size * 0.85;

  return (
    <g
      className="vis-anim-move"
      style={{ transform: `translateX(${translateX}px)` }}
      aria-hidden="true"
    >
      <polygon
        points={`${x - halfW},${y - h} ${x + halfW},${y - h} ${x},${y}`}
        fill="var(--vis-mint)"
      />
    </g>
  );
};
