import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { ProfilePictureInfo } from '../utils/auth';
import { UserAvatar } from './UserAvatar';
import { RecentSubmissionsView } from './RecentSubmissionsView';

interface RecentSubmissionsModalProps {
  username: string | null;
  isOpen: boolean;
  onClose: () => void;
  userPreview?: {
    username: string;
    displayName?: string;
    avatarUrl?: string | null;
    profilePicture?: ProfilePictureInfo | null;
  };
}

export const RecentSubmissionsModal: React.FC<RecentSubmissionsModalProps> = ({
  username,
  isOpen,
  onClose,
  userPreview,
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !username || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="recent-submissions-modal-title"
    >
      <div
        className="relative flex w-full max-w-2xl max-h-[86vh] flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xl)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar
              user={userPreview || { username }}
              size={34}
              lazy={false}
            />
            <div className="min-w-0">
              <h2
                id="recent-submissions-modal-title"
                className="text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)] truncate"
              >
                Recent Submissions
              </h2>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {userPreview?.displayName
                  ? `${userPreview.displayName} (@${username})`
                  : `@${username}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close submission history"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Paginated Submissions List & Footer */}
        <RecentSubmissionsView
          username={username}
          active={isOpen}
          onNavigateClose={onClose}
        />
      </div>
    </div>,
    document.body
  );
};

export default RecentSubmissionsModal;
