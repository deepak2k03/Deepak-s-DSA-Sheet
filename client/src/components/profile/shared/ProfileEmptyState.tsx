import React from 'react';
import { AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ProfileEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  variant?: 'card' | 'embedded';
}

export const ProfileEmptyState: React.FC<ProfileEmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  variant = 'card',
}) => {
  const containerClass =
    variant === 'embedded'
      ? 'px-4 py-4 text-center'
      : 'rounded-[15px] border border-dashed border-[var(--prof-border)] bg-[var(--prof-panel-bg)] px-6 py-12 text-center';

  return (
    <div className={containerClass}>
      <div className="mx-auto mb-3.5 w-10 h-10 rounded-[10px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] flex items-center justify-center text-[var(--prof-text-muted)]">
        {icon}
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--prof-text-primary)]">{title}</h3>
      <p className="mt-1 text-[13.5px] text-[var(--prof-text-muted)] max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && actionTo && (
        <div className="mt-5">
          <Link
            to={actionTo}
            className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[9px] bg-[var(--prof-mint-bg)] border border-[var(--prof-mint-border)] text-[13.5px] font-semibold text-[var(--prof-mint)] hover:opacity-90 transition-opacity"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
      {actionLabel && onAction && !actionTo && (
        <div className="mt-5">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-2 h-[38px] px-4 rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[13.5px] font-semibold text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors"
          >
            <span>{actionLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
};

interface ProfileErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export const ProfileErrorState: React.FC<ProfileErrorStateProps> = ({ message, onRetry }) => {
  return (
    <div className="rounded-[15px] border border-rose-500/30 bg-[var(--prof-panel-bg)] px-6 py-10 text-center">
      <AlertCircle className="w-6 h-6 text-[var(--prof-hard)] mx-auto mb-2.5" aria-hidden="true" />
      <p className="text-[14.5px] font-medium text-[var(--prof-text-primary)]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 h-[36px] px-4 rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[13px] font-semibold text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
