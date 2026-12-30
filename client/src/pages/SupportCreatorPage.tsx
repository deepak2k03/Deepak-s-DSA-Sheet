import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import Footer from '../components/Footer';
import { PaymentCard } from '../components/support/PaymentCard';
import { SupportImpactCard } from '../components/support/SupportImpactCard';
import { UserAvatar, type AvatarUserLike } from '../components/UserAvatar';
import { apiUrl } from '../config';
import { getStoredUser } from '../utils/auth';
import {
  findCreatorAvatarProfile,
  SUPPORT_CREATOR_HANDLES,
  SUPPORT_CREATOR_NAME,
  SUPPORT_CREATOR_ROLE,
  SUPPORT_INTRO_COPY,
} from '../utils/supportConfig';

const DEFAULT_CREATOR_AVATAR: AvatarUserLike = {
  username: SUPPORT_CREATOR_HANDLES[0],
  displayName: SUPPORT_CREATOR_NAME,
  avatarUrl: null,
  profilePicture: null,
};

const SupportCreatorPage: React.FC = () => {
  const [creatorProfile, setCreatorProfile] = useState<AvatarUserLike>(() => {
    const stored = getStoredUser();
    const storedHandle = String(stored?.username || '').trim().toLowerCase();
    if (stored && SUPPORT_CREATOR_HANDLES.includes(storedHandle)) {
      return {
        username: stored.username,
        displayName: SUPPORT_CREATOR_NAME,
        avatarUrl: stored.avatarUrl ?? null,
        profilePicture: stored.profilePicture ?? null,
      };
    }
    return DEFAULT_CREATOR_AVATAR;
  });

  useEffect(() => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

    fetch(apiUrl('/api/auth/leaderboard?search=deepak&limit=10'), {
      method: 'GET',
      signal: controller?.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!payload || !Array.isArray(payload.users)) return;
        const matched = findCreatorAvatarProfile(payload.users);
        if (!matched) return;

        setCreatorProfile({
          username: matched.username || SUPPORT_CREATOR_HANDLES[0],
          displayName: SUPPORT_CREATOR_NAME,
          avatarUrl: matched.avatarUrl ?? null,
          profilePicture: matched.profilePicture ?? null,
        });
      })
      .catch(() => {
        // Ignore network errors silently; UserAvatar preserves deterministic fallback
      });

    return () => {
      controller?.abort();
    };
  }, []);

  return (
    <div className="support-page-shell flex min-h-[calc(100dvh-4.25rem)] flex-col">
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-3 sm:py-4 lg:py-2">
        <section
          aria-labelledby="support-heading"
          className="relative w-full max-w-[1140px] rounded-[20px] border border-[var(--support-shell-border)] bg-[var(--support-shell-bg)] shadow-[var(--support-shell-shadow)]"
        >
          {/* Ambient bottom-left emerald wash clipped cleanly inside outer container */}
          <div
            aria-hidden="true"
            className="support-ambient-glow pointer-events-none absolute inset-0 rounded-[20px]"
          />

          {/* Centered desktop hairline vertical divider (50% split) */}
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute left-1/2 top-5 bottom-5 w-px -translate-x-1/2 bg-[var(--support-divider)]"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-12 xl:gap-x-14 gap-y-6 lg:gap-y-0 px-5 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-5">
            {/* Block 1: Creator Introduction (Mobile #1, Desktop Left Top) */}
            <div className="order-1 lg:col-start-1 lg:row-start-1 support-fade-up">
              <h1
                id="support-heading"
                className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-[26px] sm:text-[31px] xl:text-[34px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[var(--support-text-primary)]"
              >
                <span className="whitespace-nowrap">
                  Support <span className="text-[var(--support-emerald)]">CareerQuant</span>
                </span>
                <Heart
                  aria-hidden="true"
                  className="h-6 w-6 sm:h-7 sm:w-7 shrink-0 fill-[var(--support-emerald)] text-[var(--support-emerald)]"
                />
              </h1>

              <p className="mt-2.5 max-w-[445px] text-[13.5px] sm:text-[14.5px] leading-[1.55] text-[var(--support-text-secondary)]">
                {SUPPORT_INTRO_COPY}
              </p>

              {/* Creator Profile Row */}
              <div className="mt-5 sm:mt-6 lg:mt-7 xl:mt-9 flex items-center gap-3.5 sm:gap-4">
                <div className="rounded-full p-[2.5px] border-2 border-[var(--support-emerald)] bg-[var(--support-shell-bg)] shrink-0">
                  <UserAvatar
                    user={creatorProfile}
                    size={58}
                    lazy={false}
                    alt={`${SUPPORT_CREATOR_NAME} profile picture`}
                    className="!border-0"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[17.5px] sm:text-[19px] lg:text-[20px] font-bold tracking-[-0.015em] text-[var(--support-text-primary)] truncate">
                    {SUPPORT_CREATOR_NAME}
                  </p>
                  <p className="mt-0.5 text-[13.5px] sm:text-[14.5px] text-[var(--support-text-muted)] truncate">
                    {SUPPORT_CREATOR_ROLE}
                  </p>
                </div>
              </div>
            </div>

            {/* Block 2: Payment Card (Mobile #2 for quick access, Desktop Right Full Height Centered) */}
            <div className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center">
              <PaymentCard />
            </div>

            {/* Block 3: Support Impact Card + Chibi Mascot (Mobile #3 with generous avatar clearance, Desktop Left Bottom) */}
            <div className="order-3 lg:col-start-1 lg:row-start-2 pt-8 sm:pt-9 lg:pt-4 lg:self-end">
              <SupportImpactCard />
            </div>
          </div>
        </section>
      </main>

      <Footer className="mt-0 [&>div]:py-4" />
    </div>
  );
};

export default SupportCreatorPage;
