import React, { useEffect, useState } from 'react';
import { Calendar, Check, Pencil, Share2 } from 'lucide-react';
import { UserAvatar } from '../UserAvatar';
import { formatJoinDate } from '../../utils/profileDateFormatting';
import type { ProfilePictureInfo } from '../../utils/auth';

export interface ProfileHeaderUser {
  username: string;
  displayName?: string;
  avatarUrl?: string | null;
  profilePicture?: ProfilePictureInfo | null;
  createdAt: string;
  role?: string;
}

interface ProfileHeaderProps {
  user: ProfileHeaderUser;
  isOwnProfile: boolean;
  avatarBusy: boolean;
  onUploadPhotoClick: () => void;
  onRemovePhotoClick: () => void;
  onEditProfileClick: (triggerEl: HTMLButtonElement | null) => void;
  onCopyShareLink?: () => void;
}

const formatRoleLabel = (role?: string): string | null => {
  if (!role || role === 'user') return null;
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
};

/**
 * Clean, borderless profile identity header displaying avatar with camera action,
 * username, role badge, join date, and a single contextual action button.
 */
export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  user,
  isOwnProfile,
  avatarBusy,
  onUploadPhotoClick,
  onRemovePhotoClick,
  onEditProfileClick,
  onCopyShareLink,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isMobileAvatar, setIsMobileAvatar] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setIsMobileAvatar(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const roleLabel = formatRoleLabel(user.role);
  const joinLabel = formatJoinDate(user.createdAt);

  const handleShare = () => {
    onCopyShareLink?.();
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  return (
    <header className="pt-7 sm:pt-9 pb-6 sm:pb-7">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        {/* Left: Avatar + Identity Metadata */}
        <div className="flex items-center gap-4 sm:gap-6 min-w-0">
          <UserAvatar
            user={user}
            size={isMobileAvatar ? 70 : 88}
            editable={isOwnProfile}
            uploading={avatarBusy}
            onUploadClick={onUploadPhotoClick}
            onRemoveClick={onRemovePhotoClick}
            lazy={false}
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <h1 className="text-[24px] sm:text-[30px] font-bold tracking-[-0.025em] leading-[1.15] text-[var(--prof-text-primary)] break-words">
                {user.username}
              </h1>
              {roleLabel && (
                <span className="inline-flex items-center rounded-[7px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] px-2.5 py-[3px] text-[12px] font-semibold text-[var(--prof-mint)] shrink-0">
                  {roleLabel}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-center gap-2 text-[14px] sm:text-[15px] text-[var(--prof-text-muted)]">
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Joined {joinLabel}</span>
            </div>
          </div>
        </div>

        {/* Right: Single Primary Contextual Action */}
        <div className="shrink-0 self-start sm:self-center">
          {isOwnProfile ? (
            <button
              type="button"
              onClick={(e) => onEditProfileClick(e.currentTarget)}
              className="inline-flex items-center gap-2 h-[40px] sm:h-[42px] px-4 rounded-[10px] border border-[var(--prof-border)] bg-transparent text-[14px] sm:text-[14.5px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] hover:bg-[var(--prof-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--prof-text-secondary)]" aria-hidden="true" />
              <span>Edit profile</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 h-[40px] sm:h-[42px] px-4 rounded-[10px] border border-[var(--prof-border)] bg-transparent text-[14px] sm:text-[14.5px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] hover:bg-[var(--prof-row-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--prof-mint)]"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[var(--prof-mint)]" aria-hidden="true" />
                  <span className="text-[var(--prof-mint)]">Copied link</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[var(--prof-text-secondary)]" aria-hidden="true" />
                  <span>Copy profile link</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
