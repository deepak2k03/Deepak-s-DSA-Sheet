import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Loader2, Lock, Trash2, Upload, X } from 'lucide-react';
import { apiUrl } from '../../config';
import { getStoredToken, updateStoredUser, type ProfilePictureInfo } from '../../utils/auth';
import { validateUsernameHandle } from '../../utils/username';
import { checkUsernameAvailability } from '../../utils/usernameApi';
import { UserAvatar } from '../UserAvatar';

export interface EditProfileUser {
  username: string;
  displayName?: string;
  email?: string;
  avatarUrl?: string | null;
  profilePicture?: ProfilePictureInfo | null;
}

interface EditProfileDrawerProps {
  isOpen: boolean;
  user: EditProfileUser | null;
  avatarBusy: boolean;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
  onUploadPhotoClick: () => void;
  onRemovePhotoClick: () => void;
  onUsernameSaved: (nextUsername: string) => void;
}

const DRAWER_EXIT_MS = 220;

/**
 * Right-side Edit Profile drawer handling username edits (with live uniqueness validation),
 * private account email viewing, and avatar management without cluttering the profile header.
 */
export const EditProfileDrawer: React.FC<EditProfileDrawerProps> = ({
  isOpen,
  user,
  avatarBusy,
  returnFocusTo,
  onClose,
  onUploadPhotoClick,
  onRemovePhotoClick,
  onUsernameSaved,
}) => {
  const [rendered, setRendered] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  const [usernameDraft, setUsernameDraft] = useState(user?.username || '');
  const [availability, setAvailability] = useState<{
    state: 'idle' | 'checking' | 'available' | 'unavailable';
    msg: string;
  }>({ state: 'idle', msg: '' });
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const exitTimerRef = useRef<number | null>(null);
  const focusReturnRef = useRef<HTMLElement | null>(null);

  const currentUsername = user?.username || '';
  const isDirty = usernameDraft.trim() !== currentUsername;

  useEffect(() => {
    if (returnFocusTo) {
      focusReturnRef.current = returnFocusTo;
    }
  }, [returnFocusTo]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      setRendered(true);
      setIsClosing(false);
      setUsernameDraft(user?.username || '');
      setAvailability({ state: 'idle', msg: '' });
      setSubmitError(null);
      setConfirmDiscard(false);

      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
      return;
    }

    if (rendered && !isClosing) {
      setIsClosing(true);
      setConfirmDiscard(false);

      const target = focusReturnRef.current;
      if (target && typeof target.focus === 'function') {
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }

      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      exitTimerRef.current = window.setTimeout(
        () => {
          setRendered(false);
          setIsClosing(false);
          exitTimerRef.current = null;
        },
        prefersReduced ? 0 : DRAWER_EXIT_MS
      );
    }
  }, [isOpen, rendered, isClosing, user?.username]);

  // Live username availability validation while editing
  useEffect(() => {
    if (!isOpen || !user) return;
    const trimmed = usernameDraft.trim();

    if (!trimmed || trimmed.toLowerCase() === user.username.toLowerCase()) {
      const local = validateUsernameHandle(trimmed);
      setAvailability(
        local.valid
          ? { state: 'idle', msg: '' }
          : { state: 'unavailable', msg: local.msg || 'Invalid username.' }
      );
      return;
    }

    const local = validateUsernameHandle(trimmed);
    if (!local.valid) {
      setAvailability({ state: 'unavailable', msg: local.msg || 'Invalid username.' });
      return;
    }

    const controller = new AbortController();
    setAvailability({ state: 'checking', msg: 'Checking availability...' });
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkUsernameAvailability(
          trimmed,
          getStoredToken(),
          controller.signal
        );
        setAvailability({
          state: result.available ? 'available' : 'unavailable',
          msg: result.msg,
        });
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setAvailability({ state: 'idle', msg: '' });
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, usernameDraft, user]);

  const requestClose = useCallback(() => {
    if (saving || isClosing) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [saving, isClosing, isDirty, onClose]);

  useEffect(() => {
    if (!isOpen || isClosing) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmDiscard) setConfirmDiscard(false);
        else requestClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, isClosing, confirmDiscard, requestClose]);

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isDirty || saving) return;

    const check = validateUsernameHandle(usernameDraft);
    if (!check.valid) {
      setSubmitError(check.msg || 'Invalid username.');
      return;
    }

    const token = getStoredToken();
    if (!token) {
      setSubmitError('Please sign in again to save profile changes.');
      return;
    }

    setSaving(true);
    setSubmitError(null);
    try {
      const res = await fetch(apiUrl('/api/auth/username'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token,
        },
        body: JSON.stringify({ username: check.username }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.msg || 'Failed to update username.');
      }

      const nextUsername = data.user?.username || check.username;
      updateStoredUser((curr) => ({ ...curr, username: nextUsername }));
      onUsernameSaved(nextUsername);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  if (!rendered || !user || typeof document === 'undefined') {
    return null;
  }

  const hasCustomAvatar = Boolean(user.profilePicture?.url?.trim());
  const canSave =
    isDirty &&
    !saving &&
    availability.state !== 'unavailable' &&
    availability.state !== 'checking' &&
    validateUsernameHandle(usernameDraft).valid;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex justify-end ${isClosing ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal={!isClosing}
      aria-labelledby="edit-profile-drawer-title"
    >
      <div
        aria-hidden="true"
        onClick={requestClose}
        className={`fixed inset-0 bg-black/55 backdrop-blur-[1px] ${
          isClosing ? 'detail-backdrop-exit' : 'detail-backdrop-enter'
        }`}
      />

      <aside
        className={`relative z-10 w-full sm:w-[440px] max-w-[100vw] h-full flex flex-col bg-[var(--prof-drawer-bg)] border-l border-[var(--prof-border)] shadow-2xl ${
          isClosing ? 'detail-drawer-exit' : 'detail-drawer-enter'
        }`}
      >
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--prof-divider)]">
          <h2
            id="edit-profile-drawer-title"
            className="text-[18px] font-bold text-[var(--prof-text-primary)]"
          >
            Edit profile
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close edit profile drawer"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveChanges} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-6">
            {/* Avatar Section */}
            <div className="space-y-2.5">
              <p className="text-[13.5px] font-medium text-[var(--prof-text-secondary)]">
                Profile picture
              </p>
              <div className="flex items-center gap-4">
                <UserAvatar user={user} size={64} uploading={avatarBusy} lazy={false} />
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={onUploadPhotoClick}
                    className="inline-flex items-center gap-1.5 h-[36px] px-3.5 rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[13px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5 text-[var(--prof-text-secondary)]" />
                    <span>{hasCustomAvatar ? 'Change photo' : 'Upload photo'}</span>
                  </button>
                  {hasCustomAvatar && (
                    <button
                      type="button"
                      disabled={avatarBusy}
                      onClick={onRemovePhotoClick}
                      className="inline-flex items-center gap-1.5 h-[36px] px-3.5 rounded-[9px] border border-rose-500/25 bg-rose-500/10 text-[13px] font-medium text-rose-400 hover:bg-rose-500/15 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Username Field */}
            <div className="space-y-2">
              <label
                htmlFor="edit-profile-username-input"
                className="block text-[13.5px] font-medium text-[var(--prof-text-secondary)]"
              >
                Username
              </label>
              <input
                ref={inputRef}
                id="edit-profile-username-input"
                type="text"
                value={usernameDraft}
                onChange={(e) => {
                  setUsernameDraft(e.target.value);
                  setSubmitError(null);
                  if (confirmDiscard) setConfirmDiscard(false);
                }}
                minLength={3}
                maxLength={24}
                placeholder="your_username"
                className="w-full h-[44px] px-3.5 rounded-[10px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14.5px] text-[var(--prof-text-primary)] placeholder:text-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)] focus:ring-1 focus:ring-[var(--prof-mint)]/25 transition-colors"
              />
              <div className="min-h-[18px] text-[12.5px]">
                {availability.state === 'checking' && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--prof-text-muted)]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{availability.msg}</span>
                  </span>
                )}
                {availability.state === 'available' && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--prof-mint)]">
                    <Check className="w-3.5 h-3.5" />
                    <span>{availability.msg}</span>
                  </span>
                )}
                {availability.state === 'unavailable' && (
                  <span className="text-[var(--prof-hard)]">{availability.msg}</span>
                )}
                {availability.state === 'idle' && (
                  <span className="text-[var(--prof-text-muted)]">
                    3–24 characters using letters, numbers, underscores, or hyphens.
                  </span>
                )}
              </div>
            </div>

            {/* Private Email Read-Only Info */}
            {user.email && (
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--prof-text-secondary)]">
                  <span>Email address</span>
                  <Lock className="w-3 h-3 text-[var(--prof-text-muted)]" aria-hidden="true" />
                </label>
                <input
                  type="email"
                  value={user.email}
                  readOnly
                  aria-readonly="true"
                  className="w-full h-[44px] px-3.5 rounded-[10px] border border-[var(--prof-divider)] bg-[var(--prof-panel-bg)] text-[14px] text-[var(--prof-text-muted)] cursor-default focus:outline-none"
                />
                <p className="text-[12px] text-[var(--prof-text-muted)]">
                  Private to your account and hidden from public profile views.
                </p>
              </div>
            )}

            {submitError && (
              <div className="rounded-[10px] border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-[13px] text-[var(--prof-hard)]">
                {submitError}
              </div>
            )}
          </div>

          {confirmDiscard ? (
            <div className="px-5 sm:px-6 py-4 border-t border-[var(--prof-divider)] bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--prof-medium)]">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Discard unsaved profile changes?</span>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="h-[34px] px-3 rounded-[9px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] text-[13px] font-medium text-[var(--prof-text-primary)]"
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDiscard(false);
                    onClose();
                  }}
                  className="h-[34px] px-3 rounded-[9px] bg-rose-500/15 border border-rose-500/35 text-[13px] font-semibold text-rose-400"
                >
                  Discard
                </button>
              </div>
            </div>
          ) : (
            <div className="px-5 sm:px-6 py-4 border-t border-[var(--prof-divider)] bg-[var(--prof-panel-bg)] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={requestClose}
                className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canSave}
                className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{saving ? 'Saving...' : 'Save changes'}</span>
              </button>
            </div>
          )}
        </form>
      </aside>
    </div>,
    document.body
  );
};
