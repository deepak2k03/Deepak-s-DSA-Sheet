import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  copyTextToClipboard,
  SUPPORT_CREATOR_NAME,
  SUPPORT_QR_ALT,
  SUPPORT_QR_ASSET_PATH,
  SUPPORT_UPI_ID,
} from '../../utils/supportConfig';

export interface PaymentCardProps {
  className?: string;
}

const QrCornerBrackets: React.FC = () => (
  <svg
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 h-full w-full"
    fill="none"
  >
    {/* Top-left corner */}
    <path
      d="M2.5 11.5 V6.2 Q2.5 2.5 6.2 2.5 H11.5"
      stroke="var(--support-emerald-bracket)"
      strokeWidth="1.9"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
    {/* Top-right corner */}
    <path
      d="M88.5 2.5 H93.8 Q97.5 2.5 97.5 6.2 V11.5"
      stroke="var(--support-emerald-bracket)"
      strokeWidth="1.9"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
    {/* Bottom-left corner */}
    <path
      d="M2.5 88.5 V93.8 Q2.5 97.5 6.2 97.5 H11.5"
      stroke="var(--support-emerald-bracket)"
      strokeWidth="1.9"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
    {/* Bottom-right corner */}
    <path
      d="M88.5 97.5 H93.8 Q97.5 97.5 97.5 93.8 V88.5"
      stroke="var(--support-emerald-bracket)"
      strokeWidth="1.9"
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

export const PaymentCard: React.FC<PaymentCardProps> = ({ className = '' }) => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopyUpi = async () => {
    const ok = await copyTextToClipboard(SUPPORT_UPI_ID);
    if (!ok) {
      showToast('Could not copy UPI ID. Please copy it manually.', 'error');
      return;
    }

    setCopied(true);
    showToast('UPI ID copied', 'success');

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      resetTimerRef.current = null;
    }, 2000);
  };

  return (
    <div
      style={{ animationDelay: '90ms' }}
      className={`support-fade-up rounded-[18px] border border-[var(--support-card-border)] bg-[var(--support-card-bg)] px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-5 shadow-[var(--support-card-shadow)] flex flex-col items-center ${className}`}
    >
      <div className="text-center">
        <h2 className="text-[22px] sm:text-[25px] xl:text-[27px] font-extrabold tracking-[-0.025em] text-[var(--support-text-primary)] leading-tight">
          Scan to support
        </h2>
        <p className="mt-1.5 mx-auto max-w-[290px] text-[13px] sm:text-[13.5px] leading-snug text-[var(--support-text-secondary)]">
          Scan with any UPI app and enter any amount you like.
        </p>
      </div>

      {/* Prominent Static QR Code inside white container framed by emerald corner brackets */}
      <div className="mt-3.5 sm:mt-4 relative inline-flex items-center justify-center p-2 sm:p-2.5">
        <QrCornerBrackets />
        <div className="rounded-[14px] bg-white p-2 shadow-sm border border-black/5 dark:border-transparent">
          <img
            src={SUPPORT_QR_ASSET_PATH}
            alt={SUPPORT_QR_ALT}
            className="block w-[200px] sm:w-[220px] lg:w-[clamp(155px,20dvh,215px)] h-auto rounded-lg object-contain select-none"
          />
        </div>
      </div>

      <p className="mt-3 sm:mt-3.5 text-center text-[17.5px] sm:text-[19px] font-bold tracking-[-0.015em] text-[var(--support-text-primary)]">
        {SUPPORT_CREATOR_NAME}
      </p>

      <div className="my-3 sm:my-3.5 h-px w-full bg-[var(--support-divider)]" />

      {/* UPI ID Row */}
      <div className="w-full flex items-center justify-between gap-3 sm:gap-4">
        <span className="text-[12.5px] sm:text-[13.5px] font-semibold tracking-wide text-[var(--support-text-muted)] shrink-0">
          UPI ID
        </span>

        <div className="flex min-w-0 flex-1 max-w-[275px] items-center justify-between gap-2 rounded-[10px] border border-[var(--support-upi-border)] bg-[var(--support-upi-bg)] pl-3.5 pr-1.5 py-1 sm:pl-4 sm:py-1.5">
          <code className="truncate font-mono text-[12.5px] sm:text-[13.5px] font-semibold tracking-tight text-[var(--support-text-primary)] select-all">
            {SUPPORT_UPI_ID}
          </code>

          <button
            type="button"
            onClick={handleCopyUpi}
            aria-label={copied ? 'UPI ID copied' : 'Copy UPI ID'}
            title={copied ? 'Copied!' : 'Copy UPI ID'}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--support-text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--support-text-primary)] active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--support-emerald)]"
          >
            {copied ? (
              <Check size={16} className="text-[var(--support-emerald)]" />
            ) : (
              <Copy size={16} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
