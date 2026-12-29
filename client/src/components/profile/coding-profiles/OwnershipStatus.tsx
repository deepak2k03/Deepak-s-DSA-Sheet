import React from 'react';
import { AlertCircle, Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { OwnershipPresentationState } from '../../../utils/profileDisplayStatus';

interface OwnershipStatusProps {
  state: OwnershipPresentationState;
  label: string;
}

/**
 * Renders the authoritative coding profile ownership indicator matching the profile
 * design system (distinguishing Not linked, Linked, Pending, and Verified).
 */
export const OwnershipStatus: React.FC<OwnershipStatusProps> = ({ state, label }) => {
  if (state === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--prof-text-primary)] whitespace-nowrap">
        <ShieldCheck className="w-[17px] h-[17px] text-[var(--prof-mint)] shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (state === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--prof-medium)] whitespace-nowrap">
        <Clock className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (state === 'MANUAL_REVIEW') {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-sky-400 whitespace-nowrap">
        <ShieldAlert className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (state === 'REVOKED') {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--prof-hard)] whitespace-nowrap">
        <AlertCircle className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (state === 'LINKED') {
    return (
      <span className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--prof-text-secondary)] whitespace-nowrap">
        <ShieldCheck
          className="w-[17px] h-[17px] text-[var(--prof-text-secondary)] opacity-85 shrink-0"
          aria-hidden="true"
        />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="text-[14px] font-normal text-[var(--prof-text-muted)] whitespace-nowrap">
      {label}
    </span>
  );
};
