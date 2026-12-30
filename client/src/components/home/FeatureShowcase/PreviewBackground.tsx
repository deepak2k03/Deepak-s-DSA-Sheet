import React from 'react';

export interface PreviewBackgroundProps {
  children: React.ReactNode;
  showGuestBadge?: boolean;
  className?: string;
}

export const PreviewBackground: React.FC<PreviewBackgroundProps> = ({
  children,
  showGuestBadge = false,
  className = '',
}) => {
  return (
    <div className={`feat-preview-surface ${className}`} aria-hidden="true">
      {showGuestBadge && (
        <span className="pointer-events-none absolute top-2.5 right-3 z-20 select-none rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider bg-[var(--feat-preview-pill-bg)] text-[var(--feat-preview-pill-text)] opacity-55 transition-opacity duration-200 group-hover:opacity-90">
          Preview
        </span>
      )}
      <div className="relative z-10 flex w-full items-center justify-center">
        {children}
      </div>
    </div>
  );
};
