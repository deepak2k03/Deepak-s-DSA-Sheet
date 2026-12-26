export interface AvatarUserLike {
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  profilePicture?: { url?: string | null } | null;
}

const DETERMINISTIC_AVATAR_CLASSES = [
  'bg-emerald-600/15 text-emerald-700 border-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30',
  'bg-sky-600/15 text-sky-700 border-sky-500/25 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/30',
  'bg-amber-600/15 text-amber-800 border-amber-500/25 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30',
  'bg-teal-600/15 text-teal-700 border-teal-500/25 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30',
  'bg-indigo-600/15 text-indigo-700 border-indigo-500/25 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30',
  'bg-slate-600/15 text-slate-800 border-slate-500/25 dark:bg-slate-500/20 dark:text-slate-200 dark:border-slate-400/30',
];

const TONE_CLASSES: Record<'gold' | 'silver' | 'bronze', string> = {
  gold: 'bg-[#f6ebd3] text-[#2a1d06] border-amber-300/70 dark:border-amber-200/30',
  silver: 'bg-[#e8ecf2] text-slate-900 border-slate-300/80 dark:border-slate-200/30',
  bronze: 'bg-[#f6ebd3] text-[#2a1d06] border-amber-300/70 dark:border-amber-200/30',
};

export const resolveAvatarSource = (user?: AvatarUserLike | null): string | null => {
  const customUrl = user?.profilePicture?.url;
  if (typeof customUrl === 'string' && customUrl.trim()) {
    return customUrl.trim();
  }
  const oauthUrl = user?.avatarUrl;
  if (typeof oauthUrl === 'string' && oauthUrl.trim()) {
    return oauthUrl.trim();
  }
  return null;
};

export const hasCustomProfilePicture = (user?: AvatarUserLike | null): boolean =>
  Boolean(typeof user?.profilePicture?.url === 'string' && user.profilePicture.url.trim());

export const getAvatarInitial = (user?: AvatarUserLike | null): string => {
  const name = (user?.username || user?.displayName || '').trim();
  return name ? name.charAt(0).toUpperCase() : 'U';
};

export const getDeterministicAvatarColor = (
  identity?: string | null,
  tone: 'default' | 'gold' | 'silver' | 'bronze' = 'default'
): string => {
  if (tone !== 'default') {
    return TONE_CLASSES[tone];
  }
  const raw = String(identity || 'user').toLowerCase();
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % DETERMINISTIC_AVATAR_CLASSES.length;
  return DETERMINISTIC_AVATAR_CLASSES[index];
};
