export type SupportImpactIconKey = 'server' | 'code' | 'visualizer';

export interface SupportImpactItem {
  id: string;
  icon: SupportImpactIconKey;
  title: string;
  description: string;
}

export const SUPPORT_CREATOR_NAME = 'Deepak Singh';
export const SUPPORT_CREATOR_ROLE = 'Builder of CareerQuant';
export const SUPPORT_CREATOR_HANDLES: readonly string[] = ['deepak_2k03', 'deepak2k03'];
export const SUPPORT_UPI_ID = '9569467784@slc';
export const SUPPORT_QR_ASSET_PATH = '/assets/deepak-singh-upi-qr.jpeg';
export const SUPPORT_QR_ALT = 'UPI QR code for Deepak Singh';

export const SUPPORT_INTRO_COPY =
  'I built this DSA Sheet to help students decide what to practise next. If it’s helped you, your support helps me keep it free.';

export const SUPPORT_IMPACT_ITEMS: readonly SupportImpactItem[] = [
  {
    id: 'hosting',
    icon: 'server',
    title: 'Cover hosting costs',
    description: 'Servers, storage and databases',
  },
  {
    id: 'solutions',
    icon: 'code',
    title: 'Write more solutions',
    description: 'Step-by-step explanations for practice problems',
  },
  {
    id: 'visualizers',
    icon: 'visualizer',
    title: 'Build interactive visualizers',
    description: 'Animations that show how algorithms work',
  },
];

export interface CreatorAvatarCandidate {
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  profilePicture?: { url?: string | null } | null;
}

/**
 * Resolves the creator's matching account from cached leaderboard results cleanly
 * without relying on fragile hardcoded CDN object keys.
 */
export const findCreatorAvatarProfile = (
  users: CreatorAvatarCandidate[] = []
): CreatorAvatarCandidate | null => {
  if (!Array.isArray(users) || users.length === 0) return null;

  for (const preferred of SUPPORT_CREATOR_HANDLES) {
    const match = users.find(
      (u) => String(u?.username || '').trim().toLowerCase() === preferred
    );
    if (match) return match;
  }
  return null;
};

/**
 * Copies text cleanly via Async Clipboard API with a fallback textarea selection
 * so mobile and restricted browser contexts still work gracefully.
 */
export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};
