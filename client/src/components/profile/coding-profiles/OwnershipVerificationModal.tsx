import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildPlatformProfileUrl,
  type PlatformDefinition,
} from '../../../utils/platformProfiles';
import {
  confirmOwnershipVerification,
  startOwnershipVerificationChallenge,
  type StartOwnershipChallengeResponse,
  type VerificationPlatform,
} from '../../../utils/codingProfilesApi';
import { formatChallengeCountdown } from '../../../utils/profileDateFormatting';
import { PlatformLogo } from '../shared/PlatformLogo';

interface OwnershipVerificationModalProps {
  isOpen: boolean;
  platform: PlatformDefinition | null;
  verifiablePlatform: VerificationPlatform | null;
  username: string;
  onClose: () => void;
  onOwnershipChanged: () => void;
}

/**
 * Guided account ownership verification modal reusing existing CQ-VERIFY challenge
 * generation and backend verification APIs without modifying server rules.
 */
export const OwnershipVerificationModal: React.FC<OwnershipVerificationModalProps> = ({
  isOpen,
  platform,
  verifiablePlatform,
  username,
  onClose,
  onOwnershipChanged,
}) => {
  const [challenge, setChallenge] = useState<StartOwnershipChallengeResponse | null>(null);
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [verifiedSuccessMsg, setVerifiedSuccessMsg] = useState<string | null>(null);
  const [manualReviewMsg, setManualReviewMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const loadChallenge = useCallback(async () => {
    if (!verifiablePlatform) return;
    setLoadingChallenge(true);
    setErrorMsg(null);
    setVerifiedSuccessMsg(null);
    setManualReviewMsg(null);
    try {
      const res = await startOwnershipVerificationChallenge(verifiablePlatform, username);
      setChallenge(res);
      setNowMs(Date.now());
      onOwnershipChanged();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate ownership verification challenge.');
    } finally {
      setLoadingChallenge(false);
    }
  }, [verifiablePlatform, username, onOwnershipChanged]);

  useEffect(() => {
    if (!isOpen || !verifiablePlatform) {
      setChallenge(null);
      setErrorMsg(null);
      setVerifiedSuccessMsg(null);
      setManualReviewMsg(null);
      return;
    }
    void loadChallenge();
  }, [isOpen, verifiablePlatform, loadChallenge]);

  // Countdown tick only when real expiresAt timestamp exists
  useEffect(() => {
    if (!isOpen || !challenge?.expiresAt || verifiedSuccessMsg) return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, challenge?.expiresAt, verifiedSuccessMsg]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !verifying) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, verifying, onClose]);

  if (!isOpen || !platform || !verifiablePlatform || typeof document === 'undefined') {
    return null;
  }

  const profileUrl = buildPlatformProfileUrl(platform.key, username);
  const countdown = formatChallengeCountdown(challenge?.expiresAt, nowMs);
  const isExpired = Boolean(countdown?.expired);

  const handleConfirm = async () => {
    if (verifying || loadingChallenge) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await confirmOwnershipVerification(verifiablePlatform);
      onOwnershipChanged();
      if (res.verified) {
        setVerifiedSuccessMsg(res.msg || 'Ownership verified successfully.');
      } else if (res.ownershipStatus === 'MANUAL_REVIEW') {
        setManualReviewMsg(res.msg);
      } else {
        setErrorMsg(res.msg || 'Unable to confirm account ownership.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Ownership verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={() => !verifying && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ownership-verify-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="detail-dropdown-enter w-full max-w-[490px] rounded-[16px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <PlatformLogo platformKey={platform.key} size={26} />
            <div className="min-w-0">
              <h2
                id="ownership-verify-modal-title"
                className="text-[18px] font-bold text-[var(--prof-text-primary)] leading-tight"
              >
                Verify {platform.name} ownership
              </h2>
              <p className="text-[13px] text-[var(--prof-text-muted)] truncate mt-0.5">
                @{username}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={verifying}
            onClick={onClose}
            aria-label="Close ownership verification modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success View */}
        {verifiedSuccessMsg ? (
          <div className="space-y-5">
            <div className="detail-status-pop rounded-[12px] border border-[var(--prof-mint-border)] bg-[var(--prof-mint-bg)] p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[var(--prof-mint)] shrink-0 mt-0.5" />
              <div className="text-[13.5px] leading-relaxed">
                <p className="font-semibold text-[var(--prof-text-primary)]">
                  Ownership verified successfully
                </p>
                <p className="mt-1 text-[var(--prof-text-secondary)]">{verifiedSuccessMsg}</p>
                <p className="mt-1.5 text-[12.5px] text-[var(--prof-text-muted)]">
                  You may now remove the verification code from your {platform.name} profile.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-[38px] px-5 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity"
              >
                Done
              </button>
            </div>
          </div>
        ) : manualReviewMsg ? (
          <div className="space-y-5">
            <div className="rounded-[12px] border border-sky-500/30 bg-sky-500/10 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div className="text-[13.5px] leading-relaxed">
                <p className="font-semibold text-[var(--prof-text-primary)]">
                  Manual review queued
                </p>
                <p className="mt-1 text-[var(--prof-text-secondary)]">{manualReviewMsg}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-[38px] px-5 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-semibold text-[var(--prof-text-primary)]"
              >
                Close
              </button>
            </div>
          </div>
        ) : loadingChallenge && !challenge ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-[var(--prof-text-muted)]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--prof-mint)]" />
            <p className="text-[13px]">Preparing ownership verification challenge...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {challenge && (
              <>
                <p className="text-[13.5px] leading-relaxed text-[var(--prof-text-secondary)]">
                  {challenge.instructions}
                </p>

                {!challenge.providerEnabled && (
                  <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[12.5px] text-[var(--prof-medium)] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Automated verification for {platform.name} is temporarily disabled. Clicking Verify will queue an admin manual review.
                    </span>
                  </div>
                )}

                {/* Token Display & Copy */}
                <div className="rounded-[12px] border border-[var(--prof-border)] bg-[var(--prof-panel-bg)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <code className="font-mono text-[14px] font-bold tracking-wide text-[var(--prof-mint)] select-all">
                    {challenge.verificationToken}
                  </code>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(challenge.verificationToken);
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-[8px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[12.5px] font-medium text-[var(--prof-text-primary)] hover:border-[var(--prof-input-border)] transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[var(--prof-mint)]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>

                    {profileUrl && (
                      <a
                        href={profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 h-[32px] px-3 rounded-[8px] border border-[var(--prof-border)] bg-[var(--prof-input-bg)] text-[12.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors"
                      >
                        <span>Open profile</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Live Expiration Row */}
                {countdown && (
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span
                      className={`inline-flex items-center gap-1.5 tabular-nums ${
                        isExpired ? 'text-[var(--prof-hard)]' : 'text-[var(--prof-text-muted)]'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{countdown.label}</span>
                    </span>
                    {isExpired && (
                      <button
                        type="button"
                        disabled={loadingChallenge}
                        onClick={() => void loadChallenge()}
                        className="inline-flex items-center gap-1 text-[var(--prof-mint)] font-medium hover:underline"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Generate new token</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {errorMsg && (
              <div className="rounded-[10px] border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-[13px] text-[var(--prof-hard)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={verifying}
                onClick={onClose}
                className="h-[38px] px-4 rounded-[10px] border border-[var(--prof-border)] text-[13.5px] font-medium text-[var(--prof-text-secondary)] hover:text-[var(--prof-text-primary)] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifying || loadingChallenge || !challenge || isExpired}
                onClick={() => void handleConfirm()}
                className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-[var(--prof-cta-bg)] text-[var(--prof-cta-text)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{verifying ? 'Verifying...' : 'Verify ownership'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
