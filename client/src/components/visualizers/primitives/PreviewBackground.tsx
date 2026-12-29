import React from 'react';

interface PreviewBackgroundProps {
  children: React.ReactNode;
  variant?: 'card' | 'compact';
  className?: string;
}

/**
 * Provides the stationary subtle engineering dot-grid canvas behind each miniature SVG diagram.
 */
export const PreviewBackground: React.FC<PreviewBackgroundProps> = ({
  children,
  variant = 'card',
  className = '',
}) => {
  return (
    <div
      className={`vis-preview-grid relative flex items-center justify-center overflow-hidden select-none ${
        variant === 'compact' ? 'h-[62px] w-[132px] rounded-lg border border-[var(--vis-divider)]' : 'h-[134px] w-full border-b border-[var(--vis-divider)]'
      } ${className}`}
    >
      {children}
    </div>
  );
};
