import React from 'react';

interface OverallProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  ariaLabel?: string;
}

export const OverallProgressRing: React.FC<OverallProgressRingProps> = ({
  percentage,
  size = 64,
  strokeWidth = 5,
  ariaLabel,
}) => {
  const clamped = Number.isFinite(percentage) ? Math.min(100, Math.max(0, Math.round(percentage))) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;
  const center = size / 2;

  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel || `Overall sheet progress: ${clamped}%`}
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--topic-progress-track)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--topic-progress-fill)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${center} ${center})`}
          className="topic-progress-ring-stroke"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[15px] font-semibold tabular-nums text-[var(--topic-text-primary)]">
        {clamped}%
      </span>
    </div>
  );
};
