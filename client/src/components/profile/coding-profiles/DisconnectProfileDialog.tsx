import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, X } from 'lucide-react';

interface DisconnectProfileDialogProps {
  isOpen: boolean;
  platformName: string;
  username: string;
  isVerifiable: boolean;
  disconnecting: boolean;
  onCancel: () => void;
  onConfirmDisconnect: () => void;
}

export const DisconnectProfileDialog: React.FC<DisconnectProfileDialogProps> = ({
  isOpen,
  platformName,
  username,
  isVerifiable,
  disconnecting,
  onCancel,
  onConfirmDisconnect,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disconnecting) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, disconnecting, onCancel]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={() => !disconnecting && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="disconnect-profile-dialog-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="detail-dropdown-enter w-full max-w-[430px] rounded-[16px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] border border-rose-500/30 bg-rose-500/10 flex items-center justify-center text-[var(--prof-hard)] shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="disconnect-profile-dialog-title"
              className="text-[17px] font-bold text-[var(--prof-text-primary)]"
            >
              Disconnect {platformName}?
            </h2>
          </div>

          <button
            type="button"
            disabled={disconnecting}
            onClick={onCancel}
            aria-label="Cancel disconnect"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3.5 text-[13.5px] leading-relaxed text-[var(--prof-text-secondary)]">
          This will disconnect <span className="font-semibold text-[var(--prof-text-primary)]">{username}</span> from your CareerQuant profile.
          {isVerifiable
            ? ' Verified completions tied only to this connection will lose leaderboard eligibility, and re-verification will be required if reconnected.'
            : ''}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={disconnecting}
            onClick={onCancel}
            className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={disconnecting}
            onClick={onConfirmDisconnect}
            className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-rose-500/15 border border-rose-500/40 text-[13.5px] font-semibold text-rose-400 hover:bg-rose-500/25 transition-colors disabled:opacity-50"
          >
            {disconnecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{disconnecting ? 'Disconnecting...' : 'Disconnect'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
