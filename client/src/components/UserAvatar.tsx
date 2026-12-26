import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import {
  getAvatarInitial,
  getDeterministicAvatarColor,
  type AvatarUserLike,
} from '../utils/avatar';

export type { AvatarUserLike };

export interface UserAvatarProps {
  user?: AvatarUserLike | null;
  size?: number;
  editable?: boolean;
  uploading?: boolean;
  onUploadClick?: () => void;
  onRemoveClick?: () => void;
  className?: string;
  alt?: string;
  lazy?: boolean;
  tone?: 'default' | 'gold' | 'silver' | 'bronze';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  size = 40,
  editable = false,
  uploading = false,
  onUploadClick,
  onRemoveClick,
  className = '',
  alt,
  lazy = true,
  tone = 'default',
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const customUrl =
    typeof user?.profilePicture?.url === 'string' && user.profilePicture.url.trim()
      ? user.profilePicture.url.trim()
      : null;
  const oauthUrl =
    typeof user?.avatarUrl === 'string' && user.avatarUrl.trim() ? user.avatarUrl.trim() : null;

  // Prefer custom upload; fall back to OAuth if custom failed or isn't set; fall back to initials if image breaks
  const candidateSrc =
    customUrl && failedSrc !== customUrl
      ? customUrl
      : oauthUrl && failedSrc !== oauthUrl
        ? oauthUrl
        : null;

  useEffect(() => {
    setFailedSrc(null);
  }, [customUrl, oauthUrl]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const initial = getAvatarInitial(user);
  const fallbackColorClass = getDeterministicAvatarColor(
    user?.username || user?.displayName,
    tone
  );
  const fontSizePx = Math.max(10, Math.round(size * 0.38));
  const label = alt || `${user?.username || user?.displayName || 'User'} avatar`;
  const hasCustom = Boolean(customUrl);

  const avatarContent = (
    <div
      style={{ width: `${size}px`, height: `${size}px`, fontSize: `${fontSizePx}px` }}
      className={`relative rounded-full overflow-hidden border flex items-center justify-center font-bold select-none shrink-0 ${
        candidateSrc
          ? 'border-[var(--border-default)] bg-[var(--bg-surface-muted)]'
          : fallbackColorClass
      } ${className}`}
    >
      {candidateSrc ? (
        <img
          src={candidateSrc}
          alt={label}
          width={size}
          height={size}
          loading={lazy ? 'lazy' : 'eager'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(candidateSrc)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-label={label}>{initial}</span>
      )}

      {uploading && (
        <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
          <Loader2 size={Math.max(14, Math.round(size * 0.25))} className="animate-spin text-white" />
        </div>
      )}
    </div>
  );

  if (!editable) {
    return avatarContent;
  }

  return (
    <div ref={wrapperRef} className="relative inline-block shrink-0">
      <button
        type="button"
        disabled={uploading}
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label="Manage profile picture"
        className="group relative rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 disabled:opacity-60"
      >
        {avatarContent}
        <span
          className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] group-hover:bg-[var(--bg-surface-hover)] transition-colors"
          title="Edit profile picture"
        >
          <Camera size={13} />
        </span>
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute left-0 mt-2 w-44 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-lg)] z-40 animate-in fade-in zoom-in-95 duration-150"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onUploadClick?.();
            }}
            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
          >
            <Upload size={13} className="text-[var(--text-muted)]" />
            <span>{hasCustom ? 'Change photo' : 'Upload photo'}</span>
          </button>

          {hasCustom && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onRemoveClick?.();
              }}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
            >
              <Trash2 size={13} />
              <span>Remove photo</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
