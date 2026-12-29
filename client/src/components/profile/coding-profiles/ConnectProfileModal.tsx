import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, X } from 'lucide-react';
import {
  stripPlatformUrlPrefix,
  validatePlatformUsername,
  type PlatformDefinition,
} from '../../../utils/platformProfiles';
import { supportsOwnershipVerification } from '../../../utils/profileDisplayStatus';
import { PlatformLogo } from '../shared/PlatformLogo';

interface ConnectProfileModalProps {
  platform: PlatformDefinition | null;
  initialUsername?: string;
  isEditing?: boolean;
  onClose: () => void;
  onSubmitConnect: (
    platform: PlatformDefinition,
    handle: string
  ) => Promise<{ ok: boolean; msg?: string }>;
  onProceedToVerify?: (platform: PlatformDefinition, handle: string) => void;
}

export const ConnectProfileModal: React.FC<ConnectProfileModalProps> = ({
  platform,
  initialUsername = '',
  isEditing = false,
  onClose,
  onSubmitConnect,
  onProceedToVerify,
}) => {
  const [value, setValue] = useState(initialUsername);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connectedHandle, setConnectedHandle] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!platform) return;
    setValue(initialUsername);
    setSaving(false);
    setErrorMsg(null);
    setConnectedHandle(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [platform, initialUsername]);

  useEffect(() => {
    if (!platform) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [platform, saving, onClose]);

  if (!platform || typeof document === 'undefined') return null;

  const displayName = platform.key === 'codestudio' ? 'Code360' : platform.name;
  const isVerifiable = supportsOwnershipVerification(platform.key);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const check = validatePlatformUsername(platform.key, value);
    if (!check.valid) {
      setErrorMsg(check.msg || 'Invalid username format.');
      return;
    }
    if (!check.handle) {
      setErrorMsg(`Please enter your ${displayName} username.`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const result = await onSubmitConnect(platform, check.handle);
    setSaving(false);

    if (!result.ok) {
      setErrorMsg(result.msg || `Unable to connect ${displayName}.`);
      return;
    }

    if (isVerifiable && onProceedToVerify) {
      setConnectedHandle(check.handle);
    } else {
      onClose();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-profile-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="detail-dropdown-enter w-full max-w-[460px] rounded-[16px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <PlatformLogo platformKey={platform.key} size={26} />
            <div>
              <h2
                id="connect-profile-modal-title"
                className="text-[18px] font-bold text-[var(--prof-text-primary)] leading-tight"
              >
                {isEditing ? `Update ${displayName}` : `Connect ${displayName}`}
              </h2>
              <p className="text-[13px] text-[var(--prof-text-muted)] mt-0.5">
                {connectedHandle
                  ? 'Account handle linked.'
                  : `Enter your ${displayName} username or profile URL.`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {connectedHandle ? (
          <div className="space-y-5">
            <div className="rounded-[12px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[var(--prof-mint)] shrink-0 mt-0.5" />
              <div className="text-[13.5px] leading-relaxed text-[var(--prof-text-secondary)]">
                <p className="font-semibold text-[var(--prof-text-primary)]">
                  @{connectedHandle} linked to {displayName}
                </p>
                <p className="mt-1">
                  Verify account ownership next so your problem completions on {displayName} count toward the competitive leaderboard.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors"
              >
                Done for now
              </button>
              {onProceedToVerify && (
                <button
                  type="button"
                  onClick={() => onProceedToVerify(platform, connectedHandle)}
                  className="inline-flex items-center gap-1.5 h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity"
                >
                  <span>Verify ownership</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="connect-platform-username-input"
                className="block text-[13.5px] font-medium text-[var(--prof-text-secondary)] mb-2"
              >
                Username
              </label>
              <div
                className={`flex items-center h-[44px] rounded-[10px] border bg-[var(--prof-input-bg)] px-3 transition-colors ${
                  errorMsg
                    ? 'border-[var(--prof-hard)]'
                    : 'border-[var(--prof-input-border)] focus-within:border-[var(--prof-mint)]'
                }`}
              >
                <span className="text-[13px] text-[var(--prof-text-muted)] select-none whitespace-nowrap max-w-[52%] truncate shrink-0">
                  {platform.prefix}
                </span>
                <input
                  ref={inputRef}
                  id="connect-platform-username-input"
                  type="text"
                  value={value}
                  onChange={(e) => {
                    const cleaned = stripPlatformUrlPrefix(platform.key, e.target.value);
                    setValue(cleaned);
                    setErrorMsg(null);
                  }}
                  placeholder="username"
                  maxLength={128}
                  className="min-w-[80px] flex-1 bg-transparent pl-1 text-[14.5px] font-medium text-[var(--prof-text-primary)] placeholder:text-[var(--prof-text-muted)]/60 border-0 focus:outline-none focus:ring-0"
                />
              </div>
              {errorMsg && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-[var(--prof-hard)]">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {saving
                    ? 'Connecting...'
                    : isEditing
                      ? 'Save username'
                      : 'Connect account'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
