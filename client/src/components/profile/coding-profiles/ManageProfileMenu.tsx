import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

interface ManageProfileMenuProps {
  platformName: string;
  profileUrl: string | null;
  canStartOrContinueVerify: boolean;
  isPendingChallenge: boolean;
  canEditDirectly: boolean;
  onEdit: () => void;
  onVerify: () => void;
  onDisconnect: () => void;
}

export const ManageProfileMenu: React.FC<ManageProfileMenuProps> = ({
  platformName,
  profileUrl,
  canStartOrContinueVerify,
  isPendingChallenge,
  canEditDirectly,
  onEdit,
  onVerify,
  onDisconnect,
}) => {
  const [open, setOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={menuRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Manage ${platformName} profile`}
        className="inline-flex items-center gap-2 h-[32px] px-2 rounded-[8px] text-[14px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
      >
        <span>Manage</span>
        <MoreHorizontal className="w-4 h-4 text-[var(--prof-text-muted)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="detail-dropdown-enter absolute right-0 top-full mt-1.5 w-52 rounded-[12px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-1.5 shadow-xl z-40"
        >
          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[var(--prof-text-muted)]" />
              <span>Open profile</span>
            </a>
          )}

          {profileUrl && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                navigator.clipboard?.writeText(profileUrl);
                setCopiedUrl(true);
                window.setTimeout(() => {
                  setCopiedUrl(false);
                  setOpen(false);
                }, 800);
              }}
              className="w-full flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors text-left"
            >
              {copiedUrl ? (
                <Check className="w-3.5 h-3.5 text-[var(--prof-mint)]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--prof-text-muted)]" />
              )}
              <span>{copiedUrl ? 'Copied URL' : 'Copy profile URL'}</span>
            </button>
          )}

          {canStartOrContinueVerify && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onVerify();
              }}
              className="w-full flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--prof-mint)] hover:bg-[var(--prof-mint-bg)] transition-colors text-left"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isPendingChallenge ? 'Continue verification' : 'Verify ownership'}</span>
            </button>
          )}

          {canEditDirectly && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
              className="w-full flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors text-left"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--prof-text-muted)]" />
              <span>Edit username</span>
            </button>
          )}

          <div className="my-1 border-t border-[var(--prof-divider)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDisconnect();
            }}
            className="w-full flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--prof-hard)] hover:bg-rose-500/10 transition-colors text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      )}
    </div>
  );
};
