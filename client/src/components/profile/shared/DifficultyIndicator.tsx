import React from 'react';

interface DifficultyIndicatorProps {
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
}

/**
 * Displays a compact colored dot and readable difficulty label without heavy pill clutter.
 */
export const DifficultyIndicator: React.FC<DifficultyIndicatorProps> = ({ difficulty }) => {
  const colorVar =
    difficulty === 'Easy'
      ? 'var(--prof-easy)'
      : difficulty === 'Hard'
        ? 'var(--prof-hard)'
        : 'var(--prof-medium)';

  return (
    <span className="inline-flex items-center gap-2 text-[14px] font-medium whitespace-nowrap text-[var(--prof-text-primary)]">
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: colorVar }}
        aria-hidden="true"
      />
      <span>{difficulty}</span>
    </span>
  );
};
