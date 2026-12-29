import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Clock, ShieldCheck, X } from 'lucide-react';

interface VerificationPolicyModalProps {
  isOpen: boolean;
  submissionMaxAgeHours: number;
  onClose: () => void;
}

/**
 * Centered modal with blurred backdrop explaining CareerQuant account ownership
 * verification and individual 24-hour problem solve eligibility.
 */
export const VerificationPolicyModal: React.FC<VerificationPolicyModalProps> = ({
  isOpen,
  submissionMaxAgeHours,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-policy-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="detail-dropdown-enter w-full max-w-[460px] rounded-[16px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[10px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] flex items-center justify-center text-[var(--prof-mint)] shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="verification-policy-modal-title"
                className="text-[18px] font-bold text-[var(--prof-text-primary)] leading-tight"
              >
                Verification policy
              </h2>
              <p className="text-[13px] text-[var(--prof-text-muted)] mt-0.5">
                How account linking and solve verification work.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification policy"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Policy Details */}
        <div className="space-y-3">
          <div className="rounded-[12px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-4 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[var(--prof-mint)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[13.5px] leading-relaxed text-[var(--prof-text-secondary)]">
              <p className="font-semibold text-[var(--prof-text-primary)]">
                Account ownership verification
              </p>
              <p className="mt-1">
                Confirm your handle once for LeetCode, GeeksforGeeks, and Codeforces using a temporary profile verification token.
              </p>
            </div>
          </div>

          <div className="rounded-[12px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-4 flex items-start gap-3">
            <Clock className="w-4 h-4 text-[var(--prof-mint)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[13.5px] leading-relaxed text-[var(--prof-text-secondary)]">
              <p className="font-semibold text-[var(--prof-text-primary)]">
                Individual problem verification
              </p>
              <p className="mt-1">
                Individual problem solves are verified on each topic page and must have an accepted submission within the last{' '}
                <strong className="font-semibold text-[var(--prof-text-primary)] tabular-nums">
                  {submissionMaxAgeHours} hours
                </strong>
                .
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-95 transition-opacity"
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
