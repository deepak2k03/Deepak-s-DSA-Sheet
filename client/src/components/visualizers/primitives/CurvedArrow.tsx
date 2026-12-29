import React from 'react';

interface CurvedArrowProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  arcHeight?: number;
  doubleEnded?: boolean;
  visible?: boolean;
  accent?: boolean;
}

/**
 * Subtle curved SVG comparison/insertion arc arrow matching Bubble Sort & Insertion Sort previews.
 */
export const CurvedArrow: React.FC<CurvedArrowProps> = ({
  x1,
  y1,
  x2,
  y2,
  arcHeight = 14,
  doubleEnded = false,
  visible = true,
  accent = false,
}) => {
  const midX = (x1 + x2) / 2;
  const ctrlY = Math.min(y1, y2) - arcHeight;
  const pathD = `M ${x1} ${y1} Q ${midX} ${ctrlY} ${x2} ${y2}`;
  const color = accent ? 'var(--vis-mint)' : 'var(--vis-svg-connector)';

  const dx = x2 - midX;
  const dy = y2 - ctrlY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const endHead = `M ${x2 - ux * 4.5 + px * 2.8} ${y2 - uy * 4.5 + py * 2.8} L ${x2} ${y2} L ${
    x2 - ux * 4.5 - px * 2.8
  } ${y2 - uy * 4.5 - py * 2.8}`;

  const sdx = x1 - midX;
  const sdy = y1 - ctrlY;
  const slen = Math.max(1, Math.hypot(sdx, sdy));
  const sux = sdx / slen;
  const suy = sdy / slen;
  const spx = -suy;
  const spy = sux;

  const startHead = `M ${x1 - sux * 4.5 + spx * 2.8} ${y1 - suy * 4.5 + spy * 2.8} L ${x1} ${y1} L ${
    x1 - sux * 4.5 - spx * 2.8
  } ${y1 - suy * 4.5 - spy * 2.8}`;

  return (
    <g className="vis-anim-fast" style={{ opacity: visible ? 1 : 0 }} aria-hidden="true">
      <path
        d={pathD}
        fill="none"
        stroke={color}
        strokeWidth={1.35}
        strokeLinecap="round"
      />
      <path
        d={endHead}
        fill="none"
        stroke={color}
        strokeWidth={1.35}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {doubleEnded && (
        <path
          d={startHead}
          fill="none"
          stroke={color}
          strokeWidth={1.35}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </g>
  );
};
