export const formatJoinDate = (isoDate?: string | null): string => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatSolvedDate = (isoDate?: string | null): string => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatTimestampTooltip = (isoDate?: string | null): string => {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const formatCalendarFullDate = (date: Date): string =>
  date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

export const formatChallengeCountdown = (
  expiresAtIso?: string | null,
  nowMs: number = Date.now()
): { expired: boolean; label: string } | null => {
  if (!expiresAtIso) return null;
  const expiresMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expiresMs)) return null;

  const remainingSec = Math.floor((expiresMs - nowMs) / 1000);
  if (remainingSec <= 0) {
    return { expired: true, label: 'Expired' };
  }

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return {
    expired: false,
    label: `${mins}:${String(secs).padStart(2, '0')} remaining`,
  };
};
