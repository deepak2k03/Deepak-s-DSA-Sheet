import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Search, ShieldCheck, X } from 'lucide-react';
import type { PlatformDefinition } from '../../../utils/platformProfiles';
import { supportsOwnershipVerification } from '../../../utils/profileDisplayStatus';
import { PlatformLogo } from '../shared/PlatformLogo';

interface PlatformSelectorModalProps {
  isOpen: boolean;
  availablePlatforms: PlatformDefinition[];
  onClose: () => void;
  onSelectPlatform: (platform: PlatformDefinition) => void;
}

export const PlatformSelectorModal: React.FC<PlatformSelectorModalProps> = ({
  isOpen,
  availablePlatforms,
  onClose,
  onSelectPlatform,
}) => {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSearch('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return availablePlatforms;
    return availablePlatforms.filter(
      (p) => p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q)
    );
  }, [availablePlatforms, search]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="select-coding-platform-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="detail-dropdown-enter w-full max-w-[460px] rounded-[16px] border border-[var(--prof-border)] bg-[var(--prof-modal-bg)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2
              id="select-coding-platform-title"
              className="text-[18px] font-bold text-[var(--prof-text-primary)]"
            >
              Add coding profile
            </h2>
            <p className="text-[13px] text-[var(--prof-text-muted)] mt-0.5">
              Choose an unlinked platform to connect to your account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close platform selector"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--prof-text-muted)] hover:text-[var(--prof-text-primary)] hover:bg-[var(--prof-row-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {availablePlatforms.length > 4 && (
          <div className="relative mb-3">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--prof-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter platforms..."
              autoFocus
              className="w-full h-[40px] pl-9 pr-3 rounded-[10px] border border-[var(--prof-input-border)] bg-[var(--prof-input-bg)] text-[14px] text-[var(--prof-text-primary)] placeholder:text-[var(--prof-text-muted)] focus:outline-none focus:border-[var(--prof-mint)]"
            />
          </div>
        )}

        <div className="max-h-[320px] overflow-y-auto divide-y divide-[var(--prof-divider)]">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-[13.5px] text-[var(--prof-text-muted)]">
              No matching available platforms.
            </p>
          ) : (
            filtered.map((platform) => {
              const verifiable = supportsOwnershipVerification(platform.key);
              const displayLabel = platform.key === 'codestudio' ? 'Code360' : platform.name;
              return (
                <button
                  key={platform.key}
                  type="button"
                  onClick={() => onSelectPlatform(platform)}
                  className="w-full py-3 px-2 rounded-[8px] flex items-center justify-between gap-3 text-left hover:bg-[var(--prof-row-hover)] transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformLogo platformKey={platform.key} size={24} />
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-medium text-[var(--prof-text-primary)] group-hover:text-[var(--prof-mint)] transition-colors">
                        {displayLabel}
                      </p>
                      {verifiable && (
                        <p className="text-[11.5px] text-[var(--prof-text-muted)] flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="w-3 h-3 text-[var(--prof-mint)]" />
                          <span>Ownership &amp; solve verification supported</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--prof-text-muted)] group-hover:text-[var(--prof-text-primary)] shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
